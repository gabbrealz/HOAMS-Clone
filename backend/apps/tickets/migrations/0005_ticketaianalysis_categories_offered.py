from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("tickets", "0004_replace_category_columns"),
    ]

    operations = [
        migrations.AddField(
            model_name="ticketaianalysis",
            name="categories_offered",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
