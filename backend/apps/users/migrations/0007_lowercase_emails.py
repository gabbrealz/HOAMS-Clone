from collections import defaultdict

from django.db import migrations


def lowercase_emails(apps, schema_editor):
    User = apps.get_model("users", "User")
    manager = User._default_manager.using(schema_editor.connection.alias)

    groups = defaultdict(list)
    for pk, email in manager.values_list("pk", "email"):
        groups[email.strip().lower()].append((pk, email))

    collisions = {key: rows for key, rows in groups.items() if len(rows) > 1}
    if collisions:
        listing = "; ".join(
            ", ".join(email for _, email in rows) for rows in collisions.values()
        )
        raise RuntimeError(
            "Cannot lower-case emails; these would collide: " + listing
        )

    for normalized, rows in groups.items():
        pk, email = rows[0]
        if email != normalized:
            manager.filter(pk=pk).update(email=normalized)


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0006_authtoken"),  # keep the generated value
    ]

    operations = [
        migrations.RunPython(lowercase_emails, migrations.RunPython.noop),
    ]