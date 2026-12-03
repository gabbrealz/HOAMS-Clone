from django.urls import path

from . import views

app_name = "announcements"

urlpatterns = [
    path("", views.AnnouncementListCreateView.as_view(), name="announcement-list"),
    path("<int:pk>/", views.AnnouncementDetailView.as_view(), name="announcement-detail"),
    path("<int:pk>/react/", views.AnnouncementReactView.as_view(), name="announcement-react"),
    path("<int:pk>/versions/", views.AnnouncementVersionListView.as_view(), name="announcement-versions"),
]
