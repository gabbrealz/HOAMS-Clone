from django.db.models import Q, QuerySet

from .models import Document


def list_documents(*, category: str | None = None, search: str | None = None) -> QuerySet[Document]:
    queryset = Document.objects.select_related("uploaded_by")

    if category:
        queryset = queryset.filter(category=category)

    search = (search or "").strip()
    if search:
        queryset = queryset.filter(Q(title__icontains=search) | Q(description__icontains=search))

    # Newest first. `id` breaks ties so pages never repeat or skip a document.
    return queryset.order_by("-created_at", "-id")
