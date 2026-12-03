from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .permissions import CanViewDocuments, IsDocumentManager
from .selectors import list_documents
from .serializers import (
    DocumentDetailSerializer,
    DocumentFilterSerializer,
    DocumentListSerializer,
    DocumentWriteSerializer,
)
from .services import create_document, delete_document, update_document


class DocumentPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200


class DocumentAccessMixin:
    """Residents, administrative staff and board members read; staff and board members write."""

    # Multipart when a file is attached, JSON for text-only edits.
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [CanViewDocuments()]
        return [IsDocumentManager()]

    def detail_response(self, document, *, status_code=status.HTTP_200_OK):
        data = DocumentDetailSerializer(document, context=self.get_serializer_context()).data
        return Response(data, status=status_code)


class DocumentListCreateView(DocumentAccessMixin, generics.ListCreateAPIView):
    """
    GET  /api/documents/  Documents, newest first. Optional ?category=<value>&search=<text>.
    POST /api/documents/  Upload one: title, category, optional description and a PDF `file`
                          (multipart). Administrative staff and board members only.
    """

    pagination_class = DocumentPagination

    def get_serializer_class(self):
        if self.request.method == "POST":
            return DocumentWriteSerializer
        return DocumentListSerializer

    def get_queryset(self):
        filters = DocumentFilterSerializer(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        return list_documents(**filters.validated_data)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        document = create_document(author=request.user, data=serializer.validated_data)
        return self.detail_response(document, status_code=status.HTTP_201_CREATED)


class DocumentDetailView(DocumentAccessMixin, generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/documents/<id>/  The document, with a short-lived signed link to its file.
    PATCH  /api/documents/<id>/  Edit title, description or category, and optionally replace
                                 the file (multipart `file`). Administrative staff and board members.
    DELETE /api/documents/<id>/  Delete it and its file (administrative staff and board members).
    """

    serializer_class = DocumentDetailSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return list_documents()

    def partial_update(self, request, *args, **kwargs):
        document = self.get_object()  # 404 before any file is uploaded
        serializer = DocumentWriteSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        document = update_document(
            document_id=document.pk, editor=request.user, data=serializer.validated_data
        )
        return self.detail_response(document)

    def destroy(self, request, *args, **kwargs):
        document = self.get_object()
        delete_document(document_id=document.pk, actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
