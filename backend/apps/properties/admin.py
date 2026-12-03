from django.contrib import admin

from apps.properties.models import Street


@admin.register(Street)
class StreetAdmin(admin.ModelAdmin):
    """The community's streets are a fixed list; staff maintain it here, not through the API."""

    list_display = ["name"]
    search_fields = ["name"]
