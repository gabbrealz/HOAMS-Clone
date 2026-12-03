from types import SimpleNamespace
from unittest import mock

from django.test import TestCase, override_settings

from apps.documents.events import request_index
from apps.documents.models import Category, DocumentChunk, DocumentIndexRun
from apps.documents.services import _queue_indexing, _unindex, update_document

from .helpers import make_document


class QueueIndexingTests(TestCase):
    @override_settings(DOCUMENT_INDEXING_ENABLED=True)
    def test_the_event_is_sent_only_after_the_commit(self):
        document = make_document()
        with mock.patch("apps.documents.services.request_index") as send:
            with self.captureOnCommitCallbacks(execute=True):
                _queue_indexing(document, None)
                run = DocumentIndexRun.objects.get(document=document)
                send.assert_not_called()
        send.assert_called_once_with(run.pk)

    @override_settings(DOCUMENT_INDEXING_ENABLED=True)
    def test_nothing_is_rolled_into_a_second_run(self):
        document = make_document()
        with mock.patch("apps.documents.services.request_index"):
            with self.captureOnCommitCallbacks(execute=True):
                _queue_indexing(document, None)
                _queue_indexing(document, None)
        self.assertEqual(DocumentIndexRun.objects.filter(document=document).count(), 1)

    @override_settings(DOCUMENT_INDEXING_ENABLED=False)
    def test_nothing_happens_when_indexing_is_switched_off(self):
        document = make_document()
        with mock.patch("apps.documents.services.request_index") as send:
            with self.captureOnCommitCallbacks(execute=True):
                _queue_indexing(document, None)
        self.assertEqual(DocumentIndexRun.objects.count(), 0)
        send.assert_not_called()


class CategoryTests(TestCase):
    @override_settings(DOCUMENT_INDEXING_ENABLED=True)
    def test_only_searched_categories_are_indexed(self):
        searched = (Category.HANDBOOK, Category.RULES_AND_REGULATIONS)
        with mock.patch("apps.documents.services.request_index"):
            with self.captureOnCommitCallbacks(execute=True):
                for category in Category.values:
                    document = make_document(category)
                    document.category = category
                    document.save()
                    _queue_indexing(document, None)
        indexed = set(DocumentIndexRun.objects.values_list("document__category", flat=True))
        self.assertEqual(indexed, {str(category) for category in searched})

    def test_unindexing_drops_passages_and_waiting_runs(self):
        document = make_document()
        DocumentIndexRun.objects.create(document=document)
        _unindex(document)
        self.assertEqual(DocumentIndexRun.objects.count(), 0)
        self.assertEqual(DocumentChunk.objects.filter(source_document=document).count(), 0)


class CategoryChangeTests(TestCase):
    def change(self, before, after):
        document = make_document()
        document.category = before
        document.save()
        with mock.patch("apps.documents.services._queue_indexing") as queue, mock.patch(
            "apps.documents.services._unindex"
        ) as unindex:
            update_document(document_id=document.pk, editor=SimpleNamespace(pk=1), data={"category": after})
        return queue, unindex

    def test_between_two_searched_categories_nothing_is_redone(self):
        queue, unindex = self.change(Category.HANDBOOK, Category.RULES_AND_REGULATIONS)
        queue.assert_not_called()
        unindex.assert_not_called()

    def test_into_a_searched_category_queues_indexing(self):
        queue, unindex = self.change(Category.PROCESS, Category.HANDBOOK)
        queue.assert_called_once()
        unindex.assert_not_called()

    def test_out_of_a_searched_category_drops_the_passages(self):
        queue, unindex = self.change(Category.HANDBOOK, Category.PROCESS)
        unindex.assert_called_once()
        queue.assert_not_called()

    def test_an_edit_that_changes_nothing_does_nothing(self):
        queue, unindex = self.change(Category.PROCESS, Category.PROCESS)
        queue.assert_not_called()
        unindex.assert_not_called()


class RequestIndexTests(TestCase):
    @override_settings(DOCUMENT_INDEXING_ENABLED=False)
    def test_sends_nothing_when_switched_off(self):
        self.assertFalse(request_index(1))
