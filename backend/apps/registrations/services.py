import logging

from django.contrib.auth.hashers import make_password
from django.db import IntegrityError, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from apps.properties.models import Property
from apps.registrations.exceptions import ApplicationConflict
from apps.registrations.models import (
    ApplicationStatus,
    RegistrationApplication,
    generate_reference_no,
)
from apps.residents.models import Resident
from apps.users.models import User, UserRole
from apps.users.services import register_user

logger = logging.getLogger(__name__)


def _ensure_pending(application: RegistrationApplication) -> None:
    if application.status != ApplicationStatus.PENDING:
        raise ApplicationConflict("This application has already been reviewed.")


PENDING_EMAIL_CONSTRAINT = "uniq_pending_application_per_email"
MAX_SUBMIT_ATTEMPTS = 5


def _delete_stored_file(storage, name: str) -> None:
    """Best-effort delete; a storage failure is logged, never raised."""
    try:
        storage.delete(name)
    except Exception:
        logger.exception("Could not delete stored file %s", name)


def _violated_constraint(exc: IntegrityError) -> str:
    diag = getattr(exc.__cause__, "diag", None)
    return getattr(diag, "constraint_name", None) or ""


def _is_reference_no_violation(exc: IntegrityError) -> bool:
    cause = exc.__cause__
    if getattr(cause, "pgcode", None) != "23505":  # unique_violation
        return False
    diag = getattr(cause, "diag", None)
    constraint = getattr(diag, "constraint_name", None) or ""
    detail = getattr(diag, "message_detail", None) or ""
    return "reference_no" in constraint or "(reference_no)" in detail


def _discard_uploaded_file(application: RegistrationApplication) -> None:
    """Delete the object only if this request actually uploaded it."""
    field_file = application.id_document
    if field_file and field_file._committed:
        _delete_stored_file(field_file.storage, field_file.name)


@transaction.atomic
def submit_application(
    *, first_name, last_name, email, password, unit, id_document, middle_initial="", phone=""
) -> RegistrationApplication:
    application = RegistrationApplication(
        first_name=first_name,
        last_name=last_name,
        middle_initial=middle_initial,
        email=email,
        phone=phone,
        password=make_password(password),
        unit=unit,
        id_document=id_document,
    )
    try:
        for attempt in range(1, MAX_SUBMIT_ATTEMPTS + 1):
            try:
                # Savepoint: a failed INSERT must not abort the outer transaction.
                # The file is uploaded in pre_save on the first attempt only;
                # later attempts see it as already committed and do not re-upload.
                with transaction.atomic():
                    application.save()
                return application
            except IntegrityError as exc:
                if _violated_constraint(exc) == PENDING_EMAIL_CONSTRAINT:
                    raise ApplicationConflict(
                        "An application for this email is already pending review."
                    ) from exc
                if attempt < MAX_SUBMIT_ATTEMPTS and _is_reference_no_violation(exc):
                    application.reference_no = generate_reference_no()
                    continue
                raise
    except Exception:
        _discard_uploaded_file(application)
        raise


@transaction.atomic
def approve_application(*, application_id: int, reviewer: User) -> RegistrationApplication:
    application = get_object_or_404(RegistrationApplication.objects.select_for_update(), pk=application_id)
    _ensure_pending(application)

    if User.objects.filter(email__iexact=application.email).exists():
        raise ApplicationConflict("An account with this email already exists.")

    unit = Property.objects.select_for_update().filter(pk=application.unit_id).first()
    if unit is None:
        raise ApplicationConflict("The property on this application no longer exists.")
    if unit.owner is not None:
        raise ApplicationConflict("This property already has an owner.")

    now = timezone.now()

    # Reuse the one place that creates users. Passing password=None gives an
    # unusable password; we then copy over the hash the applicant chose so it
    # isn't hashed a second time.
    user = register_user(
        email=application.email,
        password=None,
        first_name=application.first_name,
        last_name=application.last_name,
        middle_initial=application.middle_initial,
        phone=application.phone,
    )
    user.password = application.password
    user.save(update_fields=["password", "updated_at"])

    # The hash now lives on the user; don't keep a second copy. The ID file stays: the Resident uses it.
    application.password = make_password(None)

    resident = Resident.objects.create(
        user=user,
        registration_application=application,
        unit=application.unit,
        id_document=application.id_document,
    )

    unit.owner = resident
    unit.save(update_fields=["owner", "updated_at"])

    application.status = ApplicationStatus.APPROVED
    application.reviewed_by = reviewer
    application.reviewed_at = now
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "password"])
    return application


@transaction.atomic
def reject_application(*, application_id: int, reviewer: User, reason: str) -> RegistrationApplication:
    application = get_object_or_404(RegistrationApplication.objects.select_for_update(), pk=application_id)
    _ensure_pending(application)

    application.status = ApplicationStatus.REJECTED
    application.reviewed_by = reviewer
    application.reviewed_at = timezone.now()
    application.rejection_reason = reason
    application.save(update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason"])
    return application
