"""Add a PDF to the document repository from the command line and queue it for indexing.

    python manage.py register_document handbook.pdf --title "MVA Handbook" --category handbook --now

This stands in for the Document upload feature, which does not exist yet, and follows the path
that feature will use: the file goes to storage, the document row points at it, and an index
run is queued. With --now the run is processed here; otherwise the worker
(process_index_runs) does it.

If a document with the same title and category already exists, its file is replaced and it is
indexed again, as the replace-file flow will do. Its old passages stay searchable until the
new ones are ready.
"""

from pathlib import Path

from django.core.files.base import ContentFile
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.common.storage import document_upload_to, get_file_storage
from apps.documents.indexing import enqueue_index
from apps.documents.models import Category, Document


class Command(BaseCommand):
    help = "Store a PDF, create or update its document record, and queue it for indexing."

    def add_arguments(self, parser):
        parser.add_argument("pdf", type=Path, help="Path to the PDF.")
        parser.add_argument("--title", required=True, help="Document title, e.g. 'MVA Handbook'.")
        parser.add_argument("--category", default=Category.HANDBOOK.value, choices=Category.values)
        parser.add_argument("--description", default="", help="Document description.")
        parser.add_argument("--now", action="store_true", help="Process the index run immediately instead of leaving it to the worker.")

    def handle(self, *args, **options):
        pdf: Path = options["pdf"]
        if not pdf.is_file():
            raise CommandError(f"File not found: {pdf}")
        data = pdf.read_bytes()
        if not data.startswith(b"%PDF"):
            raise CommandError(f"{pdf} is not a PDF.")

        # Upload before the transaction, as the upload features do: a failed upload then leaves nothing behind.
        storage = get_file_storage()
        key = storage.save(document_upload_to(None, pdf.name), ContentFile(data))

        old_key = ""
        with transaction.atomic():
            document = Document.objects.select_for_update().filter(
                title=options["title"], category=options["category"]
            ).first()
            if document is None:
                document = Document.objects.create(
                    title=options["title"],
                    category=options["category"],
                    description=options["description"] or f"Uploaded from {pdf.name}",
                    file_url=key,
                )
                action = "Created"
            else:
                old_key = document.file_url
                document.file_url = key
                if options["description"]:
                    document.description = options["description"]
                document.save(update_fields=["file_url", "description", "updated_at"])
                action = "Replaced the file of"
            run = enqueue_index(document)

        if old_key:
            try:
                storage.delete(old_key)
            except Exception:
                self.stdout.write(self.style.WARNING(f"Could not delete the previous file {old_key}; remove it by hand."))

        self.stdout.write(f"{action} document {document.pk} ({document.title!r}); index run {run.pk} is {run.status}.")

        if options["now"]:
            call_command("process_index_runs", stdout=self.stdout)
            run.refresh_from_db()
            self.stdout.write(f"Final status: {run.status}" + (f" ({run.error_code})" if run.error_code else ""))
        else:
            self.stdout.write("Run `python manage.py process_index_runs` (or the worker) to index it.")
