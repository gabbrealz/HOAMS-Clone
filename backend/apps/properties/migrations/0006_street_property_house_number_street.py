import django.db.models.deletion
from django.db import migrations, models
from django.db.models.functions import Lower


class Migration(migrations.Migration):
    """Step 1 of 3: add the Street table and the new Property columns.

    `street` is nullable for now so existing rows survive until 0007 fills it in;
    0008 makes it required and drops block_and_lot / street_address. Kept as
    separate migrations because PostgreSQL cannot update rows and alter the same
    table inside one transaction.
    """

    dependencies = [
        ("properties", "0005_remove_property_is_for_rent_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="Street",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100)),
            ],
            options={
                "db_table": "streets",
                "ordering": ["name"],
            },
        ),
        migrations.AddConstraint(
            model_name="street",
            constraint=models.UniqueConstraint(Lower("name"), name="uniq_street_name"),
        ),
        migrations.AddField(
            model_name="property",
            name="house_number",
            field=models.CharField(default="", max_length=20),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="property",
            name="street",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="properties",
                to="properties.street",
            ),
        ),
    ]
