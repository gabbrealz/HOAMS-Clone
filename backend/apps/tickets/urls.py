from django.urls import path

from . import views

app_name = "tickets"

urlpatterns = [
    path("", views.TicketListCreateView.as_view(), name="ticket-list"),
    path("categories/", views.CategoryListCreateView.as_view(), name="category-list"),
    path("categories/<int:pk>/", views.CategoryDetailView.as_view(), name="category-detail"),
    path("<int:pk>/", views.TicketDetailView.as_view(), name="ticket-detail"),
    path("<int:pk>/ai-analysis/", views.TicketAIAnalysisView.as_view(), name="ticket-ai-analysis"),
]
