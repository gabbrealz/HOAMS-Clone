from django.test import SimpleTestCase, TestCase

from apps.ai.fake import FakeAIClient
from apps.documents.models import Category, Document, DocumentChunk
from apps.documents.retrieval import Passage, apply_cutoffs, nearest_passages, retrieve

from .helpers import make_document

DIMENSIONS = 768
MODEL = "fake-embedding"


def unit(*components: float) -> list[float]:
    """A vector with the given leading components and zeros after. Pass a unit-length set."""
    vector = [0.0] * DIMENSIONS
    vector[: len(components)] = components
    return vector


def make_chunk(document, index, vector, *, model=MODEL, ref="Section") -> DocumentChunk:
    return DocumentChunk.objects.create(
        source_document=document,
        chunk_index=index,
        section_ref=f"{ref} {index}",
        section_title=ref,
        content=f"Content {index}",
        content_hash="0" * 64,
        embedding_model=model,
        embedding=vector,
    )


def passage(similarity: float, chunk_id: int = 1) -> Passage:
    return Passage(chunk_id, 1, "Doc", "Ref", "Title", "Text", similarity)


class ApplyCutoffsTests(SimpleTestCase):
    def test_nothing_clearing_the_floor_returns_nothing(self):
        self.assertEqual(apply_cutoffs([passage(0.4), passage(0.3)], min_similarity=0.5, margin=0.1), [])

    def test_passages_far_below_the_best_are_dropped(self):
        passages = [passage(0.9, 1), passage(0.85, 2), passage(0.6, 3)]
        kept = apply_cutoffs(passages, min_similarity=0.5, margin=0.1)
        self.assertEqual([p.chunk_id for p in kept], [1, 2])

    def test_the_margin_is_measured_from_the_best_passage_above_the_floor(self):
        passages = [passage(0.55, 1), passage(0.52, 2)]
        kept = apply_cutoffs(passages, min_similarity=0.5, margin=0.1)
        self.assertEqual([p.chunk_id for p in kept], [1, 2])

    def test_a_passage_exactly_on_a_cutoff_is_kept(self):
        # Powers of two, so the comparisons are exact in floating point.
        kept = apply_cutoffs([passage(0.75, 1), passage(0.5, 2)], min_similarity=0.5, margin=0.25)
        self.assertEqual(len(kept), 2)

    def test_no_passages(self):
        self.assertEqual(apply_cutoffs([], min_similarity=0.5, margin=0.1), [])


class NearestPassagesTests(TestCase):
    def setUp(self):
        self.document = make_document("Handbook")
        self.query = unit(1.0)

    def nearest(self, **kwargs):
        return nearest_passages(self.query, limit=kwargs.pop("limit", 10), embedding_model=kwargs.pop("model", MODEL))

    def test_best_first_with_cosine_similarity(self):
        far = make_chunk(self.document, 0, unit(0.0, 1.0))
        near = make_chunk(self.document, 1, unit(1.0))
        middle = make_chunk(self.document, 2, unit(0.6, 0.8))
        found = self.nearest()
        self.assertEqual([p.chunk_id for p in found], [near.pk, middle.pk, far.pk])
        self.assertAlmostEqual(found[0].similarity, 1.0, places=5)
        self.assertAlmostEqual(found[1].similarity, 0.6, places=5)
        self.assertAlmostEqual(found[2].similarity, 0.0, places=5)

    def test_a_passage_carries_what_is_needed_to_cite_it(self):
        make_chunk(self.document, 0, unit(1.0), ref="Article IV")
        found = self.nearest()[0]
        self.assertEqual((found.document_title, found.section_ref, found.section_title), ("Handbook", "Article IV 0", "Article IV"))

    def test_the_limit_is_respected(self):
        for index in range(4):
            make_chunk(self.document, index, unit(1.0))
        self.assertEqual(len(self.nearest(limit=2)), 2)

    def test_passages_from_another_embedding_model_are_ignored(self):
        make_chunk(self.document, 0, unit(1.0), model="some-other-model")
        self.assertEqual(self.nearest(), [])

    def test_documents_of_a_category_that_is_not_indexed_are_ignored(self):
        process = Document.objects.create(
            title="How to apply", description="", category=Category.PROCESS, file_url="documents/p.pdf"
        )
        make_chunk(process, 0, unit(1.0))
        self.assertEqual(self.nearest(), [])


class RetrieveTests(TestCase):
    def test_finds_the_passage_closest_to_the_query(self):
        client = FakeAIClient(embedding_model=MODEL)
        document = make_document()
        match = make_chunk(document, 0, client.embed_query("noise after midnight"))
        make_chunk(document, 1, client.embed_query("something else entirely"))

        result = retrieve("noise after midnight", client=client, top_k=5, min_similarity=0.5, margin=0.1)

        self.assertEqual([p.chunk_id for p in result.passages], [match.pk])
        self.assertAlmostEqual(result.passages[0].similarity, 1.0, places=5)
        self.assertEqual(result.embedding_model, MODEL)

    def test_blank_text_finds_nothing_and_makes_no_request(self):
        client = FakeAIClient(embedding_model=MODEL)
        self.assertEqual(retrieve("   ", client=client).passages, [])
        self.assertEqual(client.calls, [])

    def test_a_question_the_documents_do_not_cover_finds_nothing(self):
        client = FakeAIClient(embedding_model=MODEL)
        make_chunk(make_document(), 0, unit(0.0, 1.0))
        result = retrieve("noise after midnight", client=client, top_k=5, min_similarity=0.9, margin=0.1)
        self.assertEqual(result.passages, [])
