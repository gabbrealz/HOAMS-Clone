from django.db import transaction
from django.shortcuts import get_object_or_404

from apps.properties.exceptions import PropertyConflict
from apps.properties.models import Property
from apps.registrations.models import ApplicationStatus


@transaction.atomic
def delete_property(*, property_id: int) -> None:
    """Delete a property that nobody is attached to.

    Every foreign key to Property is SET_NULL, so the database would happily
    delete an owned property and quietly orphan its owner, residents and
    pending applicants. Refuse instead.

    The row lock is the same one approve_application takes, so an approval can't
    hand the unit to a resident between the checks below and the delete.
    """
    prop = get_object_or_404(Property.objects.select_for_update(), pk=property_id)

    if prop.owner_id is not None:
        raise PropertyConflict("This property has an owner. Remove the owner before deleting it.")
    if prop.residents.exists():
        raise PropertyConflict("Residents are still assigned to this property.")
    if prop.registration_applications.filter(status=ApplicationStatus.PENDING).exists():
        raise PropertyConflict("This property has a pending registration application.")

    prop.delete()
