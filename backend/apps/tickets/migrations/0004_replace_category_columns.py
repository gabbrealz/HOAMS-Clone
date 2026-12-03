from django.db import migrations


class Migration(migrations.Migration):
    """Step 3 of 3: drop the old text columns and give the links their final names."""

    dependencies = [
        ("tickets", "0003_seed_and_copy_categories"),
    ]

    operations = [
        migrations.RemoveField(model_name="concernticket", name="category"),
        migrations.RemoveField(model_name="concernticket", name="ai_suggested_category"),
        migrations.RemoveField(model_name="ticketaianalysis", name="suggested_category"),
        migrations.RenameField(model_name="concernticket", old_name="category_link", new_name="category"),
        migrations.RenameField(
            model_name="concernticket", old_name="ai_suggested_category_link", new_name="ai_suggested_category"
        ),
        migrations.RenameField(
            model_name="ticketaianalysis", old_name="suggested_category_link", new_name="suggested_category"
        ),
    ]
