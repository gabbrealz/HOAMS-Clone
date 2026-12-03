from django.db import models
from django.contrib.postgres.fields import ArrayField

from apps.common.storage import get_file_storage, announcement_image_upload_to


class Category(models.TextChoices):
    INFO = "info", "Info"
    REMINDER = "reminder", "Reminder"


class Priority(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"

# Announcements at these priorities are also emailed to everyone who can read them.
EMAIL_PRIORITIES = frozenset({Priority.MEDIUM.value, Priority.HIGH.value})

class AccessLevel(models.TextChoices):
    INTERNAL = "internal", "Staff & Board"
    COMMUNITY = "community", "Community"
    PUBLIC = "public", "Public"


class ReactType(models.TextChoices):
    LIKE = "like", "Like"
    LOVE = "love", "Love"


class Announcement(models.Model):
    title = models.CharField(max_length=100)
    content = models.TextField()
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.INFO)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    image_urls = ArrayField(
        models.ImageField(storage=get_file_storage, upload_to=announcement_image_upload_to, max_length=500),
        blank=True,
        default=list
    )
    access_level = models.CharField(max_length=10, choices=AccessLevel.choices, default=AccessLevel.COMMUNITY)
    created_by = models.ForeignKey(
        "users.User",
        null=True,
        blank=False,
        on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "announcements"

    def __str__(self):
        return self.title


class AnnouncementVersion(models.Model):
    announcement = models.ForeignKey(
        "announcements.Announcement",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
    )
    title = models.CharField(max_length=100)
    content = models.TextField()
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.INFO)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    image_urls = ArrayField(
        models.ImageField(storage=get_file_storage, upload_to=announcement_image_upload_to, max_length=500),
        blank=True,
        default=list
    )
    edited_by = models.ForeignKey(
        "users.User",
        null=True,
        blank=False,
        on_delete=models.SET_NULL
    )
    edited_at = models.DateTimeField(auto_now_add=True)


class AnnouncementView(models.Model):
    announcement = models.ForeignKey(
        "announcements.Announcement",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        "users.User",
        null=False,
        blank=False,
        on_delete=models.CASCADE
    )
    react_type = models.CharField(max_length=16, choices=ReactType.choices, null=True, blank=True, default=None)
    viewed_at = models.DateTimeField(auto_now_add=True)
    reacted_at = models.DateTimeField(null=True, blank=True, default=None)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["announcement", "user"],
                name="unique_announcement_view_per_user",
            ),
        ]
