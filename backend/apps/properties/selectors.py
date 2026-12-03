from django.db.models import QuerySet

from .models import Property, Street


def list_properties() -> QuerySet[Property]:
    """Every property, with the street, the owner and the owner's user loaded for the serializer.

    Ordered by street name, then house number (a plain text sort, so "100" comes
    before "12"). House numbers can repeat on a street, so id breaks ties and keeps
    pagination stable.
    """
    return Property.objects.select_related("street", "owner__user").order_by(
        "street__name", "house_number", "id"
    )


def list_streets() -> QuerySet[Street]:
    """Every street, by name."""
    return Street.objects.order_by("name")


def list_properties_owned_by(*, user_id: int) -> QuerySet[Property]:
    """Only the properties whose owner is the given user."""
    return list_properties().filter(owner__user_id=user_id)
