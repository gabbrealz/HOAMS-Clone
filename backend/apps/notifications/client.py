"""The Inngest client: the one object used both to send events and to register functions."""

import logging

import inngest
from django.conf import settings


def build_client() -> inngest.Inngest:
    # Logs go through the "apps" logger configured in settings, so they show up with the rest.
    logger = logging.getLogger("apps.notifications.inngest")

    if settings.INNGEST_DEV:
        # Local Inngest Dev Server: no keys, and requests are not signature-checked.
        return inngest.Inngest(
            app_id=settings.INNGEST_APP_ID,
            is_production=False,
            api_base_url=settings.INNGEST_DEV_SERVER_URL,
            event_api_base_url=settings.INNGEST_DEV_SERVER_URL,
            logger=logger,
        )

    return inngest.Inngest(
        app_id=settings.INNGEST_APP_ID,
        is_production=True,
        event_key=settings.INNGEST_EVENT_KEY or None,
        signing_key=settings.INNGEST_SIGNING_KEY or None,
        logger=logger,
    )


inngest_client = build_client()
