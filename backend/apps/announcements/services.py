import logging

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.notifications.events import request_announcement_email

from .images import MAX_IMAGES, discard_images, store_images
from .models import EMAIL_PRIORITIES, Announcement, AnnouncementVersion, AnnouncementView

audit_logger = logging.getLogger("audit")

# The fields AnnouncementVersion can hold. access_level is not one of them, so
# changing only the access level leaves no version row (it is audit-logged).
VERSIONED_FIELDS = ("title", "content", "category", "priority", "image_urls")


def create_announcement(*, author, data) -> Announcement:
    """`data` is the validated AnnouncementWriteSerializer output."""
    fields = dict(data)
    uploads = fields.pop("images", [])
    fields.pop("clear_images", None)

    # Upload before touching the database, so no transaction waits on the network.
    keys = store_images(uploads)
    try:
        announcement = Announcement.objects.create(created_by=author, image_urls=keys, **fields)
    except Exception:
        discard_images(keys)
        raise

    audit_logger.info(
        "announcement_created staff_user_id=%s announcement_id=%s access_level=%s",
        author.pk,
        announcement.pk,
        announcement.access_level,
    )

    # Medium and high priority announcements are also emailed. This only sends the one
    # trigger event; Inngest does the rest in the background.
    if announcement.priority in EMAIL_PRIORITIES:
        announcement_id = announcement.pk
        transaction.on_commit(lambda: request_announcement_email(announcement_id))

    return announcement


def update_announcement(*, announcement_id, editor, data) -> Announcement:
    """Apply a partial edit.

    When a versioned field changes, a version row holding the *old* values is
    written in the same transaction as the new values. The announcement row
    always has the new data. An edit that changes nothing writes nothing.
    `edited_by` is the person making this edit.
    """
    fields = dict(data)
    uploads = fields.pop("images", [])
    clear_images = fields.pop("clear_images", False)

    new_keys = store_images(uploads)
    try:
        with transaction.atomic():
            # The row lock makes two simultaneous edits take turns, so every
            # version row is the true predecessor of the data that replaced it.
            announcement = get_object_or_404(Announcement.objects.select_for_update(), pk=announcement_id)

            if clear_images or new_keys:
                kept = [] if clear_images else list(announcement.image_urls)
                if len(kept) + len(new_keys) > MAX_IMAGES:
                    raise ValidationError({"images": f"An announcement can have at most {MAX_IMAGES} images."})
                fields["image_urls"] = kept + new_keys

            changed = {name: value for name, value in fields.items() if getattr(announcement, name) != value}
            if not changed:
                return announcement

            if any(name in VERSIONED_FIELDS for name in changed):
                AnnouncementVersion.objects.create(
                    announcement=announcement,
                    title=announcement.title,
                    content=announcement.content,
                    category=announcement.category,
                    priority=announcement.priority,
                    image_urls=list(announcement.image_urls),
                    edited_by=editor,
                )

            for name, value in changed.items():
                setattr(announcement, name, value)
            announcement.save(update_fields=[*changed, "updated_at"])
    except Exception:
        discard_images(new_keys)
        raise

    audit_logger.info(
        "announcement_updated staff_user_id=%s announcement_id=%s fields=%s",
        editor.pk,
        announcement.pk,
        ",".join(sorted(changed)),
    )
    return announcement


def record_view(*, announcement, user) -> bool:
    """Log that `user` opened `announcement`. Returns True if this was their first view.

    A user is logged once per announcement (reopening it changes nothing), which is
    what makes view_count a count of distinct viewers. Signed-out visitors are not logged.
    """
    if not (user and user.is_authenticated):
        return False

    # Safe against two simultaneous first views: the unique (announcement, user)
    # constraint lets one create and the other fetch.
    _, created = AnnouncementView.objects.get_or_create(announcement=announcement, user=user)
    return created


def toggle_react(*, announcement, user, react) -> dict:
    """Toggle `user`'s reaction on `announcement` and return the new state.

    Sending the reaction the user already has removes it; sending a different one
    switches to it. Reacting counts as having viewed, so the user's view record is
    created if it does not exist yet.

    Returns {"react": ReactType value or None, "view_count": int}.
    """
    with transaction.atomic():
        # The row lock makes a double-click's two requests take turns, and the
        # unique (announcement, user) constraint settles two first-time requests.
        view, _ = AnnouncementView.objects.select_for_update().get_or_create(
            announcement=announcement, user=user
        )

        if view.react_type == react:
            view.react_type = None
            view.reacted_at = None
        else:
            view.react_type = react
            view.reacted_at = timezone.now()
        view.save(update_fields=["react_type", "reacted_at"])

        view_count = AnnouncementView.objects.filter(announcement=announcement).count()

    return {"react": view.react_type, "view_count": view_count}


def delete_announcement(*, announcement_id, actor) -> None:
    """Delete the announcement, its version history and every image file they used."""
    with transaction.atomic():
        announcement = get_object_or_404(Announcement.objects.select_for_update(), pk=announcement_id)

        keys = set(announcement.image_urls)
        for version_keys in AnnouncementVersion.objects.filter(announcement=announcement).values_list(
            "image_urls", flat=True
        ):
            keys.update(version_keys)

        title = announcement.title
        announcement_pk = announcement.pk
        announcement.delete()  # versions and view records cascade

        # Only after the delete is committed, and outside the transaction.
        transaction.on_commit(lambda: discard_images(keys))

    audit_logger.info(
        "announcement_deleted staff_user_id=%s announcement_id=%s title=%r",
        actor.pk,
        announcement_pk,
        title,
    )
