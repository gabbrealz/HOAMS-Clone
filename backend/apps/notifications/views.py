from django.conf import settings
from django.http import FileResponse, Http404
from django.views.decorators.http import require_safe

LOGO_PATH = settings.BASE_DIR / "static" / "images" / "email_header.png"


@require_safe
def email_logo(request):
    """The seal and "HOAMS" wordmark in the header of announcement emails.

    Public on purpose: the person's email client (or Gmail's image proxy) downloads it with no
    login. It serves this one fixed file, never a path taken from the request.
    """
    try:
        logo = open(LOGO_PATH, "rb")
    except FileNotFoundError:
        raise Http404("Logo not found.")

    return FileResponse(
        logo,
        content_type="image/png",
        headers={"Cache-Control": "public, max-age=86400"},
    )
