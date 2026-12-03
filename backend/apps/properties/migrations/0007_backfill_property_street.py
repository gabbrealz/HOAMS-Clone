from django.db import migrations

PLACEHOLDER_STREET = "Unassigned"


def assign_placeholder_street(apps, schema_editor):
    """Give every existing property a street so 0008 can make the column required.

    The old block_and_lot / street_address values cannot be turned into a house
    number and a street, so existing rows get the street "Unassigned" and an empty
    house number. Fix them afterwards (Django admin for streets, PATCH for the
    properties). On a database with no properties this does nothing.
    """
    Property = apps.get_model("properties", "Property")
    Street = apps.get_model("properties", "Street")

    if not Property.objects.filter(street__isnull=True).exists():
        return
    street, _ = Street.objects.get_or_create(name=PLACEHOLDER_STREET)
    Property.objects.filter(street__isnull=True).update(street=street)


class Migration(migrations.Migration):
    """Step 2 of 3: data only."""

    dependencies = [
        ("properties", "0006_street_property_house_number_street"),
    ]

    operations = [
        migrations.RunPython(assign_placeholder_street, migrations.RunPython.noop),
    ]
