"""Process queued document index runs: the document-indexing worker.

    python manage.py process_index_runs           # handle everything that is due, then exit
    python manage.py process_index_runs --loop    # keep running and poll for new work

In production, run the --loop form as its own process next to the web server. It is safe to
run more than one: each run is claimed by exactly one worker, and a document is never indexed
by two workers at once.
"""

import time

from django.core.management.base import BaseCommand
from django.db import close_old_connections

from apps.documents.indexing import claim_next_run, process_run, reclaim_stuck_runs
from apps.documents.models import IndexStatus


class Command(BaseCommand):
    help = "Process queued document index runs (use --loop for the long-running worker)."

    def add_arguments(self, parser):
        parser.add_argument("--loop", action="store_true", help="Keep running and poll for new runs.")
        parser.add_argument("--poll-seconds", type=int, default=5, help="Wait between polls with --loop.")

    def handle(self, *args, **options):
        try:
            while True:
                close_old_connections()  # a long-lived worker must not hold a dead database connection
                recovered = reclaim_stuck_runs()
                if recovered:
                    self.stdout.write(f"Recovered {recovered} stuck run(s).")
                while (run := claim_next_run()) is not None:
                    self._process(run)
                if not options["loop"]:
                    return
                time.sleep(options["poll_seconds"])
        except KeyboardInterrupt:
            self.stdout.write("Stopped.")

    def _process(self, run):
        self.stdout.write(f"Indexing document {run.document_id} ({run.document.title!r}), attempt {run.attempts}...")
        run = process_run(run)
        if run.status == IndexStatus.SUCCEEDED:
            self.stdout.write(self.style.SUCCESS(
                f"  done: {run.chunk_count} passages, structure from {run.structure_method}."
            ))
            for note in run.warnings:
                self.stdout.write(self.style.WARNING(f"  note: {note}"))
        elif run.status == IndexStatus.PENDING:
            self.stdout.write(self.style.WARNING(f"  failed ({run.error_code}); will retry at {run.run_after:%H:%M:%S}."))
        else:
            self.stdout.write(self.style.ERROR(f"  failed: {run.error_code}"))
