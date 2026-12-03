from types import SimpleNamespace

from django.http import Http404
from django.test import TestCase

from apps.tickets.models import ConcernTicket, Status, TicketCategory
from apps.tickets.selectors import list_categories, list_tickets
from apps.tickets.serializers import (
    TicketCategoryWriteSerializer,
    TicketListSerializer,
    TicketUpdateWriteSerializer,
)
from apps.tickets.services import _unique_slug, create_category, generate_ticket_code, update_category, update_ticket

STARTER_SLUGS = {
    "noise", "parking", "sanitation", "maintenance", "security", "pets", "property_violation", "other",
}
STAFF = SimpleNamespace(pk=1)


def make_ticket(category=None, status=Status.NEW) -> ConcernTicket:
    return ConcernTicket.objects.create(
        ticket_code=generate_ticket_code(), description="Test", category=category, status=status
    )


class SeedTests(TestCase):
    def test_the_starter_categories_exist_and_are_described(self):
        starters = TicketCategory.objects.filter(slug__in=STARTER_SLUGS)
        self.assertEqual(starters.count(), len(STARTER_SLUGS))
        self.assertTrue(all(category.is_active and category.description for category in starters))


class SlugTests(TestCase):
    def test_a_taken_slug_gets_a_number(self):
        self.assertEqual(_unique_slug("Noise"), "noise-2")

    def test_symbols_and_spaces_become_hyphens(self):
        self.assertEqual(_unique_slug("Lawn Care & Gardens"), "lawn-care-gardens")

    def test_a_name_with_no_latin_letters_still_gets_a_slug(self):
        self.assertEqual(_unique_slug("騒音"), "category")

    def test_a_long_name_fits_the_column(self):
        self.assertLessEqual(len(_unique_slug("Very long name " * 10)), 40)

    def test_names_that_differ_only_in_punctuation_get_different_slugs(self):
        first = create_category(actor=STAFF, data={"name": "Pool Rules"})
        second = create_category(actor=STAFF, data={"name": "Pool-Rules"})
        self.assertEqual((first.slug, second.slug), ("pool-rules", "pool-rules-2"))


class CategoryServiceTests(TestCase):
    def test_a_new_category_is_active_by_default(self):
        category = create_category(actor=STAFF, data={"name": "Pools", "description": "Pool use."})
        self.assertTrue(category.is_active)

    def test_renaming_keeps_the_slug(self):
        category = create_category(actor=STAFF, data={"name": "Pools"})
        renamed = update_category(category_id=category.pk, actor=STAFF, data={"name": "Swimming Pool"})
        self.assertEqual((renamed.name, renamed.slug), ("Swimming Pool", "pools"))

    def test_a_category_can_be_deactivated_and_listed_that_way(self):
        category = create_category(actor=STAFF, data={"name": "Pools"})
        update_category(category_id=category.pk, actor=STAFF, data={"is_active": False})
        self.assertIn(category, list_categories(active=False))
        self.assertNotIn(category, list_categories(active=True))

    def test_editing_an_unknown_category_is_a_404(self):
        with self.assertRaises(Http404):
            update_category(category_id=999999, actor=STAFF, data={"name": "x"})


class CategoryWriteSerializerTests(TestCase):
    def test_a_name_is_required_to_create(self):
        self.assertFalse(TicketCategoryWriteSerializer(data={"description": "x"}).is_valid())

    def test_a_name_may_not_repeat_ignoring_case(self):
        serializer = TicketCategoryWriteSerializer(data={"name": "NOISE"})
        self.assertFalse(serializer.is_valid())
        self.assertIn("name", serializer.errors)

    def test_a_category_may_keep_its_own_name_when_edited(self):
        noise = TicketCategory.objects.get(slug="noise")
        serializer = TicketCategoryWriteSerializer(
            data={"name": "noise", "description": "New"}, partial=True, context={"category_id": noise.pk}
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)

    def test_an_edit_must_change_something(self):
        self.assertFalse(TicketCategoryWriteSerializer(data={}, partial=True).is_valid())


class TicketCategoryTests(TestCase):
    def test_a_ticket_without_a_category_shows_empty_strings(self):
        data = TicketListSerializer(make_ticket()).data
        self.assertEqual((data["category"], data["category_display"]), ("", ""))

    def test_a_ticket_shows_the_slug_and_name(self):
        data = TicketListSerializer(make_ticket(TicketCategory.objects.get(slug="noise"))).data
        self.assertEqual((data["category"], data["category_display"]), ("noise", "Noise"))

    def test_the_list_filters_by_slug(self):
        noisy = make_ticket(TicketCategory.objects.get(slug="noise"))
        make_ticket(TicketCategory.objects.get(slug="parking"))
        self.assertEqual(list(list_tickets(category="noise")), [noisy])

    def test_staff_can_set_a_category(self):
        # Already pending: a status change would add a timeline entry, which needs a real user.
        ticket = make_ticket(status=Status.PENDING)
        noise = TicketCategory.objects.get(slug="noise")
        update_ticket(ticket_id=ticket.pk, editor=STAFF, data={"category": noise})
        ticket.refresh_from_db()
        self.assertEqual((ticket.category, ticket.status), (noise, Status.PENDING))
        self.assertEqual(ticket.updates.count(), 0)

    def test_only_active_categories_can_be_chosen(self):
        TicketCategory.objects.filter(slug="pets").update(is_active=False)
        self.assertTrue(TicketUpdateWriteSerializer(data={"category": "noise"}).is_valid())
        for slug in ("pets", "no-such-category"):
            serializer = TicketUpdateWriteSerializer(data={"category": slug})
            self.assertFalse(serializer.is_valid())
            self.assertIn("category", serializer.errors)
