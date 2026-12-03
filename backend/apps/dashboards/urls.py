from django.urls import path

from . import views

app_name = "dashboards"

urlpatterns = [
    path("resident/", views.ResidentDashboardView.as_view(), name="resident-dashboard"),
    path("staff/", views.StaffDashboardView.as_view(), name="staff-dashboard"),
]
