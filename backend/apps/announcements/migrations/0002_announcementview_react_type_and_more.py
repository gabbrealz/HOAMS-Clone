from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('announcements', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='announcementview',
            name='react_type',
            field=models.CharField(blank=True, choices=[('like', 'Like'), ('love', 'Love')], default=None, max_length=16, null=True),
        ),
        migrations.AddConstraint(
            model_name='announcementview',
            constraint=models.UniqueConstraint(fields=('announcement', 'user'), name='unique_announcement_view_per_user'),
        ),
    ]
