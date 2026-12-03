from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional

from django.db.models import Exists, OuterRef, Subquery, TextChoices
from django.core.exceptions import ObjectDoesNotExist
from django.utils import timezone

from apps.residents.models import Resident
from apps.properties.models import Property
from apps.announcements.models import Announcement, AnnouncementVersion, AnnouncementView
from apps.announcements.permissions import visible_access_levels
from apps.announcements.selectors import list_announcements
from apps.tickets.models import ConcernTicket, ConcernTicketUpdate, Status
from apps.tickets.selectors import list_tickets
from apps.registrations.models import ApplicationStatus, RegistrationApplication
from apps.registrations.selectors import list_applications

RECENT_ANNOUNCEMENT_LIMIT = 3
RECENT_ACTIVITY_LIMIT = 10

# "Pending" on the dashboard means "not finished yet": a ticket is "new" until staff pick it up and
# "pending" while they work on it. Leaving "new" out would make a concern vanish from the
# dashboard right after it is submitted. Same rule as ONGOING_STATUSES in the frontend.
PENDING_CONCERN_STATUSES = (Status.NEW, Status.PENDING)


@dataclass(frozen=True)
class ResidentDashboard:
    assigned_unit: Optional[Property]  # None until the resident has been assigned a unit
    recent_announcements: list[Announcement]
    recent_activity: list[ConcernTicketUpdate]
    concerns: list[ConcernTicket]


def get_resident_unit(user) -> Optional[Property]:
    """The unit assigned to the user's resident record, or None if there is no record or no unit."""
    if user is None or not getattr(user, "pk", None):
        return None
    try:
        resident = Resident.objects.select_related("unit__street", "unit__owner__user").get(user=user)
    except ObjectDoesNotExist:
        return None
    return resident.unit


def list_unviewed_announcements(*, user, limit: int = RECENT_ANNOUNCEMENT_LIMIT) -> list[Announcement]:
    """The newest announcements the user is allowed to read and has not opened yet.

    Opening an announcement logs an AnnouncementView for the user (once), so "not viewed" is the
    absence of that row. Visibility follows the same access-level rule as the announcement board.
    """
    viewed = AnnouncementView.objects.filter(announcement=OuterRef("pk"), user=user)
    queryset = list_announcements(access_levels=visible_access_levels(user)).exclude(Exists(viewed))
    return list(queryset[:limit])


def list_recent_ticket_updates(*, user, limit: int = RECENT_ACTIVITY_LIMIT) -> list[ConcernTicketUpdate]:
    """The newest timeline entries (staff remarks and status changes) on the user's own tickets."""
    queryset = (
        ConcernTicketUpdate.objects.filter(ticket__resident__user=user)
        .select_related("ticket")
        .order_by("-created_at", "-id")  # `id` breaks ties between updates in the same instant
    )
    return list(queryset[:limit])


def list_pending_concerns(*, user) -> list[ConcernTicket]:
    """Every unfinished ticket the user submitted, newest first. Not capped."""
    # list_tickets is where "a resident sees only their own tickets" is written down.
    return list(list_tickets(resident_user=user).filter(status__in=PENDING_CONCERN_STATUSES))


def get_resident_dashboard(*, user) -> ResidentDashboard:
    return ResidentDashboard(
        assigned_unit=get_resident_unit(user=user),
        recent_announcements=list_unviewed_announcements(user=user),
        recent_activity=list_recent_ticket_updates(user=user),
        concerns=list_pending_concerns(user=user),
    )


# ------------------------------------------------------------------ staff dashboard

STAFF_LIST_LIMIT = 5
STAFF_ACTIVITY_WINDOW = timedelta(days=14)


class ActivityKind(TextChoices):
    TICKET_UPDATED = "ticket_updated", "Ticket updated"
    TICKET_RESOLVED = "ticket_resolved", "Ticket resolved"
    ANNOUNCEMENT_CREATED = "announcement_created", "Announcement created"
    ANNOUNCEMENT_EDITED = "announcement_edited", "Announcement edited"


@dataclass(frozen=True)
class StaffActivity:
    """One thing a staff member did. `ticket` is set for the ticket kinds, `announcement` for the others."""

    kind: str
    occurred_at: datetime
    ticket: Optional[ConcernTicket] = None
    status: str = ""  # the ticket's status once the update was applied; "" for announcements
    announcement: Optional[Announcement] = None


@dataclass(frozen=True)
class StaffDashboard:
    total_residents: int
    total_properties: int
    total_ongoing_concerns: int
    total_new_concerns: int
    total_pending_registrations: int
    ongoing_concerns: list[ConcernTicket]
    new_concerns: list[ConcernTicket]
    pending_registrations: list[RegistrationApplication]
    recent_activity: list[StaffActivity]


def list_ongoing_concerns(*, limit: int = STAFF_LIST_LIMIT) -> list[ConcernTicket]:
    """Tickets staff have picked up and not finished ("pending"), newest first.

    "new" tickets are left out: they are the dashboard's separate New Concerns list.
    """
    return list(list_tickets(status=Status.PENDING)[:limit])


def list_new_concerns(*, limit: int = STAFF_LIST_LIMIT) -> list[ConcernTicket]:
    """Tickets nobody has picked up yet, newest first."""
    return list(list_tickets(status=Status.NEW)[:limit])


def list_pending_registrations(*, limit: int = STAFF_LIST_LIMIT) -> list[RegistrationApplication]:
    """Applications waiting for a decision, newest first."""
    return list(list_applications(status=ApplicationStatus.PENDING)[:limit])


def list_staff_activity(*, user, now: Optional[datetime] = None) -> list[StaffActivity]:
    """What `user` did in the last 14 days, newest first: ticket updates and resolutions, and
    announcements they created or edited.
    """
    since = (now or timezone.now()) - STAFF_ACTIVITY_WINDOW

    # The status of the entry just before each update on the same ticket. An update is a resolution
    # only when it moves the ticket to resolved: a later remark on an already resolved ticket also
    # carries the status "resolved" but is an ordinary update.
    previous = ConcernTicketUpdate.objects.filter(
        ticket=OuterRef("ticket"), pk__lt=OuterRef("pk")
    ).order_by("-pk")
    updates = (
        ConcernTicketUpdate.objects.filter(author=user, created_at__gte=since)
        .select_related("ticket")
        .annotate(previous_status=Subquery(previous.values("status")[:1]))
    )
    created = Announcement.objects.filter(created_by=user, created_at__gte=since)
    edited = AnnouncementVersion.objects.filter(edited_by=user, edited_at__gte=since).select_related(
        "announcement"
    )

    items: list[StaffActivity] = []
    for update in updates:
        resolved = update.status == Status.RESOLVED and update.previous_status != Status.RESOLVED
        kind = ActivityKind.TICKET_RESOLVED if resolved else ActivityKind.TICKET_UPDATED
        items.append(
            StaffActivity(kind=kind.value, occurred_at=update.created_at, ticket=update.ticket, status=update.status)
        )
    for announcement in created:
        items.append(
            StaffActivity(
                kind=ActivityKind.ANNOUNCEMENT_CREATED.value,
                occurred_at=announcement.created_at,
                announcement=announcement,
            )
        )
    for version in edited:
        items.append(
            StaffActivity(
                kind=ActivityKind.ANNOUNCEMENT_EDITED.value,
                occurred_at=version.edited_at,
                announcement=version.announcement,  # the current title, not the replaced one
            )
        )

    items.sort(key=lambda item: item.occurred_at, reverse=True)
    return items


def get_staff_dashboard(*, user) -> StaffDashboard:
    return StaffDashboard(
        total_residents=Resident.objects.count(),
        total_properties=Property.objects.count(),
        total_ongoing_concerns=ConcernTicket.objects.filter(status=Status.PENDING).count(),
        total_new_concerns=ConcernTicket.objects.filter(status=Status.NEW).count(),
        total_pending_registrations=RegistrationApplication.objects.filter(status=ApplicationStatus.PENDING).count(),
        ongoing_concerns=list_ongoing_concerns(),
        new_concerns=list_new_concerns(),
        pending_registrations=list_pending_registrations(),
        recent_activity=list_staff_activity(user=user),
    )
