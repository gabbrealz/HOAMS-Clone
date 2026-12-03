import logging
import secrets

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import APIException

from apps.notifications.events import request_ticket_resolved_email

from .attachments import discard_attachments, store_attachments
from .events import request_triage
from .models import ConcernTicket, ConcernTicketUpdate, Status, TicketAIAnalysis, TicketAttachments, TicketCategory
from .triage_queue import ACTIVE, enqueue_analysis, queue_triage

audit_logger = logging.getLogger("audit")


class AITriageDisabled(APIException):
    status_code = 503
    default_detail = "AI analysis is turned off."
    default_code = "ai_triage_disabled"


# Always 30 characters, which is what ConcernTicket.ticket_code requires:
# "TKT-", the date, "-", then a random suffix. The alphabet leaves out 0/O and 1/I
# so a code read aloud or copied by hand is not misread.
TICKET_CODE_LENGTH = 30
_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def generate_ticket_code() -> str:
    prefix = f"TKT-{timezone.localdate():%Y%m%d}-"
    suffix = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(TICKET_CODE_LENGTH - len(prefix)))
    return prefix + suffix


SLUG_LENGTH = TicketCategory._meta.get_field("slug").max_length


def _unique_slug(name: str) -> str:
    # A name with no Latin letters or digits slugifies to "".
    base = slugify(name)[:SLUG_LENGTH].strip("-") or "category"
    slug, number = base, 2
    while TicketCategory.objects.filter(slug=slug).exists():
        suffix = f"-{number}"
        slug = base[: SLUG_LENGTH - len(suffix)] + suffix
        number += 1
    return slug


def create_category(*, actor, data) -> TicketCategory:
    """`data` is the validated TicketCategoryWriteSerializer output."""
    category = TicketCategory.objects.create(slug=_unique_slug(data["name"]), **data)
    audit_logger.info(
        "ticket_category_created staff_user_id=%s category_id=%s slug=%s", actor.pk, category.pk, category.slug
    )
    return category


def update_category(*, category_id, actor, data) -> TicketCategory:
    """Apply a partial edit. The slug never changes. An edit that changes nothing writes nothing."""
    with transaction.atomic():
        category = get_object_or_404(TicketCategory.objects.select_for_update(), pk=category_id)
        changed = {name: value for name, value in data.items() if getattr(category, name) != value}
        if not changed:
            return category
        for name, value in changed.items():
            setattr(category, name, value)
        category.save(update_fields=[*changed, "updated_at"])

    audit_logger.info(
        "ticket_category_updated staff_user_id=%s category_id=%s fields=%s",
        actor.pk,
        category.pk,
        ",".join(sorted(changed)),
    )
    return category


def create_ticket(*, resident, data) -> ConcernTicket:
    """`data` is the validated TicketSubmitSerializer output.

    The ticket starts as "new", with no category or priority: those come from triage.
    AI analysis is queued, or recorded as skipped, in the same transaction, and can never make the
    submission fail.
    """
    # Upload before touching the database, so no transaction waits on the network.
    keys = store_attachments(data.get("attachments", []))
    try:
        with transaction.atomic():
            # The unique constraint on ticket_code is the backstop; a random 17-character
            # suffix makes a collision practically impossible.
            ticket = ConcernTicket.objects.create(
                ticket_code=generate_ticket_code(),
                resident=resident,
                description=data["description"],
            )
            TicketAttachments.objects.bulk_create(
                [TicketAttachments(ticket=ticket, file_url=key) for key in keys]
            )
            queue_triage(ticket)
    except Exception:
        discard_attachments(keys)
        raise

    audit_logger.info(
        "ticket_submitted resident_id=%s ticket_id=%s ticket_code=%s attachments=%d",
        resident.pk,
        ticket.pk,
        ticket.ticket_code,
        len(keys),
    )
    return ticket


def request_ai_analysis(*, ticket_id, actor) -> tuple[TicketAIAnalysis, bool]:
    """Queue a manual AI re-run for a ticket. Returns the analysis and whether it was newly queued.

    If one is already waiting or running it is returned instead, so a double click, or a re-run
    asked for while the automatic one is still going, queues nothing new. The event that starts a
    new one is sent after the commit.
    """
    if not settings.AI_TRIAGE_ENABLED:
        raise AITriageDisabled()

    with transaction.atomic():
        ticket = get_object_or_404(ConcernTicket, pk=ticket_id)
        active = TicketAIAnalysis.objects.filter(ticket=ticket, status__in=ACTIVE).first()
        analysis = active or enqueue_analysis(ticket, requested_by=actor)
        queued = active is None
        if queued:
            transaction.on_commit(lambda: request_triage(analysis.pk))

    audit_logger.info(
        "ai_analysis_requested staff_user_id=%s ticket_id=%s analysis_id=%s queued=%s",
        actor.pk,
        ticket.pk,
        analysis.pk,
        queued,
    )
    return analysis, queued


def update_ticket(*, ticket_id, editor, data) -> ConcernTicket:
    """Apply a staff update. `data` is the validated TicketUpdateWriteSerializer output.

    Remarks, attached files and status changes are recorded as an entry in the
    ticket's timeline, in the same transaction as the change to the ticket. A change to
    category or priority alone is audit-logged but adds no timeline entry. An update
    that changes nothing writes nothing.
    """
    fields = dict(data)
    uploads = fields.pop("attachments", [])
    remarks = fields.pop("remarks", "")
    requested_status = fields.pop("status", None)

    new_keys = store_attachments(uploads)
    try:
        with transaction.atomic():
            # The row lock makes two simultaneous updates take turns.
            ticket = get_object_or_404(ConcernTicket.objects.select_for_update(), pk=ticket_id)

            # The first staff update picks a new ticket up, unless they set a status.
            if requested_status is None and ticket.status == Status.NEW:
                requested_status = Status.PENDING

            changed = {name: value for name, value in fields.items() if getattr(ticket, name) != value}

            status_changed = requested_status is not None and requested_status != ticket.status
            if status_changed:
                changed["status"] = requested_status
                if requested_status == Status.RESOLVED:
                    changed["resolved_at"] = timezone.now()
                elif requested_status == Status.PENDING:
                    changed["resolved_at"] = None  # reopened
                # "closed" keeps the time it was resolved.

            if not (changed or remarks or new_keys):
                return ticket

            if remarks or new_keys or status_changed:
                entry = ConcernTicketUpdate.objects.create(
                    ticket=ticket,
                    author=editor,
                    remarks=remarks,
                    status=changed.get("status", ticket.status),
                )
                TicketAttachments.objects.bulk_create(
                    [TicketAttachments(ticket=ticket, update=entry, file_url=key) for key in new_keys]
                )

            if changed.get("status") == Status.RESOLVED:
                # After the commit, so the email never describes a resolution that was rolled back.
                transaction.on_commit(lambda: request_ticket_resolved_email(entry.pk))

            for name, value in changed.items():
                setattr(ticket, name, value)
            ticket.save(update_fields=[*changed, "updated_at"])
    except Exception:
        discard_attachments(new_keys)
        raise

    audit_logger.info(
        "ticket_updated staff_user_id=%s ticket_id=%s fields=%s remarks=%s attachments=%d",
        editor.pk,
        ticket.pk,
        ",".join(sorted(changed)),
        bool(remarks),
        len(new_keys),
    )
    return ticket
