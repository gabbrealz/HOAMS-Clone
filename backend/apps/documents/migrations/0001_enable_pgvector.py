from django.db import migrations
from pgvector.django import VectorExtension


class Migration(migrations.Migration):
    """Enable the pgvector extension. Must run before the Bylaw table (a vector column) is created.

    Written by hand on purpose: `makemigrations` does not add this, and the migration it
    generates for the documents models is chained after this one.
    """

    dependencies = []

    operations = [
        VectorExtension(),
    ]
