from django.urls import path

from apps.properties import views

app_name = "properties"

urlpatterns = [
    path("", views.PropertyListCreateView.as_view(), name="property-list"),
    path("streets/", views.StreetListView.as_view(), name="street-list"),
    path("<int:pk>/", views.PropertyDetailView.as_view(), name="property-detail"),
]
