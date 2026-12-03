from django.urls import path

from . import views

urlpatterns = [
    path("logo.png", views.email_logo, name="notification-logo"),
]
