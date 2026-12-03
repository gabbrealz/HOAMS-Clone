import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    """Step 3 of 3: make street required and drop the old address fields."""

    dependencies = [
        ("properties", "0007_backfill_property_street"),
    ]

    operations = [
        migrations.AlterField(
            model_name="property",
            name="street",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="properties",
                to="properties.street",
            ),
        ),
        migrations.RemoveField(
            model_name="property",
            name="block_and_lot",
        ),
        migrations.RemoveField(
            model_name="property",
            name="street_address",
        ),
    ]
