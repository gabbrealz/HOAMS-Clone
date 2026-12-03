from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("tickets", "0005_ticketaianalysis_categories_offered"),
    ]

    operations = [
        migrations.RemoveField(model_name="ticketaianalysis", name="categories_offered"),
        migrations.RemoveField(model_name="ticketaianalysis", name="image_description"),
        migrations.RemoveField(model_name="ticketaianalysis", name="latency_ms"),
        migrations.RemoveField(model_name="ticketaianalysis", name="prompt_version"),
    ]
