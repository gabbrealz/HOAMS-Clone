import django.db.models.deletion
import django.db.models.functions.text
from django.db import migrations, models


def category_link():
    return models.ForeignKey(
        blank=True,
        null=True,
        on_delete=django.db.models.deletion.PROTECT,
        related_name="+",
        to="tickets.ticketcategory",
    )


class Migration(migrations.Migration):
    """Step 1 of 3: the category table, and nullable links beside the old text columns.

    The text columns are copied into the links in 0003 and dropped in 0004. Schema changes and
    data changes are separate migrations because PostgreSQL cannot alter a table that has pending
    trigger events from rows changed in the same transaction.
    """

    dependencies = [
        ("tickets", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="TicketCategory",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("slug", models.SlugField(editable=False, max_length=40, unique=True)),
                ("name", models.CharField(max_length=60)),
                ("description", models.TextField(blank=True, default="")),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "ticket_categories",
                "ordering": ["name"],
            },
        ),
        migrations.AddConstraint(
            model_name="ticketcategory",
            constraint=models.UniqueConstraint(
                django.db.models.functions.text.Lower("name"), name="ticket_category_unique_name"
            ),
        ),
        migrations.AddField(model_name="concernticket", name="category_link", field=category_link()),
        migrations.AddField(model_name="concernticket", name="ai_suggested_category_link", field=category_link()),
        migrations.AddField(model_name="ticketaianalysis", name="suggested_category_link", field=category_link()),
    ]
