from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient

from apps.announcements.models import AccessLevel, Announcement, AnnouncementView
from apps.properties.models import OccupancyStatus, Property, Street
from apps.tickets.models import ConcernTicketUpdate, Status
from apps.tickets.tests.helpers import make_resident, make_staff, make_ticket


def make_announcement(title="Notice", **fields) -> Announcement:
    return Announcement.objects.create(title=title, content=f"Content of {title}", **fields)


class ResidentDashboardTests(TestCase):
    def setUp(self):
        self.resident = make_resident("rita@example.com")
        self.other = make_resident("omar@example.com")
        self.staff = make_staff()
        self.client = APIClient()
        self.client.force_authenticate(self.resident.user)
        self.url = reverse("dashboards:resident-dashboard")

    def get(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def update(self, ticket, status=Status.PENDING, remarks="On it."):
        return ConcernTicketUpdate.objects.create(ticket=ticket, author=self.staff, remarks=remarks, status=status)

    # ------------------------------------------------------------ access

    def test_staff_are_refused(self):
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_signed_out_visitors_are_refused(self):
        self.client.force_authenticate(None)
        self.assertIn(self.client.get(self.url).status_code, (401, 403))

    def test_an_empty_dashboard_has_no_unit_and_three_empty_lists(self):
        self.assertEqual(
            self.get(),
            {"assigned_unit": None, "recent_announcements": [], "recent_activity": [], "concerns": []},
        )

    # ------------------------------------------------------ assigned unit

    def assign_unit(self, resident, *, owner=None, house_number="12-A", street="Acacia St") -> Property:
        unit = Property.objects.create(
            house_number=house_number,
            street=Street.objects.get_or_create(name=street)[0],
            owner=owner,
            occupancy_status=OccupancyStatus.OCCUPIED,
        )
        resident.unit = unit
        resident.save()
        return unit

    def test_assigned_unit_is_null_when_the_resident_has_no_unit(self):
        self.assertIsNone(self.get()["assigned_unit"])

    def test_returns_the_residents_assigned_unit(self):
        unit = self.assign_unit(self.resident, owner=self.resident)

        assigned = self.get()["assigned_unit"]

        self.assertEqual(assigned["id"], unit.pk)
        self.assertEqual(assigned["address"], "12-A Acacia St")
        self.assertEqual(assigned["occupancy_status"], "occupied")
        self.assertEqual(assigned["occupancy_status_display"], "Occupied")

    def test_a_unit_without_an_owner_serialises_with_empty_owner_fields(self):
        self.assign_unit(self.resident, owner=None)

        assigned = self.get()["assigned_unit"]

        self.assertIsNone(assigned["owner"])
        self.assertIsNone(assigned["owner_name"])
        self.assertIsNone(assigned["owner_email"])

    def test_another_residents_unit_is_not_returned(self):
        self.assign_unit(self.other, owner=self.other)

        self.assertIsNone(self.get()["assigned_unit"])

    def test_assigned_unit_does_not_leak_write_only_fields(self):
        self.assign_unit(self.resident, owner=self.resident)

        assigned = self.get()["assigned_unit"]

        self.assertNotIn("house_number", assigned)
        self.assertNotIn("street", assigned)

    # ------------------------------------------------------ announcements

    def test_returns_the_three_newest_announcements(self):
        made = [make_announcement(f"A{n}") for n in range(5)]

        titles = [item["title"] for item in self.get()["recent_announcements"]]

        self.assertEqual(titles, [made[4].title, made[3].title, made[2].title])

    def test_an_announcement_the_resident_opened_is_left_out(self):
        made = [make_announcement(f"A{n}") for n in range(4)]
        AnnouncementView.objects.create(announcement=made[3], user=self.resident.user)

        titles = [item["title"] for item in self.get()["recent_announcements"]]

        # The next unviewed one takes its place, so the card stays full.
        self.assertEqual(titles, [made[2].title, made[1].title, made[0].title])

    def test_another_residents_view_does_not_hide_an_announcement(self):
        announcement = make_announcement()
        AnnouncementView.objects.create(announcement=announcement, user=self.other.user)

        self.assertEqual(len(self.get()["recent_announcements"]), 1)

    def test_staff_only_announcements_are_left_out(self):
        make_announcement("Board only", access_level=AccessLevel.INTERNAL)
        make_announcement("For everyone", access_level=AccessLevel.PUBLIC)

        titles = [item["title"] for item in self.get()["recent_announcements"]]

        self.assertEqual(titles, ["For everyone"])

    def test_an_announcement_card_has_what_the_dashboard_shows(self):
        make_announcement()

        card = self.get()["recent_announcements"][0]

        self.assertEqual(
            set(card),
            {"id", "title", "category_display", "content_summary", "image_urls", "created_at"},
        )
        self.assertEqual(card["image_urls"], [])

    def test_a_long_announcement_is_summarised(self):
        Announcement.objects.create(title="Long", content="x" * 500)

        summary = self.get()["recent_announcements"][0]["content_summary"]

        self.assertEqual(summary, "x" * 300 + "...")

    # ----------------------------------------------------------- activity

    def test_returns_the_ten_newest_updates_on_the_residents_own_tickets(self):
        ticket = make_ticket(resident=self.resident)
        updates = [self.update(ticket, remarks=f"Note {n}") for n in range(12)]

        activity = self.get()["recent_activity"]

        self.assertEqual([item["id"] for item in activity], [u.pk for u in reversed(updates[2:])])

    def test_updates_on_other_residents_tickets_are_left_out(self):
        self.update(make_ticket(resident=self.other))
        mine = self.update(make_ticket(resident=self.resident))

        self.assertEqual([item["id"] for item in self.get()["recent_activity"]], [mine.pk])

    def test_an_activity_item_says_which_ticket_and_what_happened(self):
        ticket = make_ticket("Leaking pipe by the gate", resident=self.resident)
        self.update(ticket, status=Status.RESOLVED)

        item = self.get()["recent_activity"][0]

        self.assertEqual(item["ticket_id"], ticket.pk)
        self.assertEqual(item["ticket_code"], ticket.ticket_code)
        self.assertEqual(item["ticket_description_preview"], "Leaking pipe by the gate")
        self.assertEqual(item["status"], "resolved")
        self.assertEqual(item["status_display"], "Resolved")

    # ----------------------------------------------------------- concerns

    def test_returns_every_new_or_pending_concern_newest_first(self):
        tickets = [
            make_ticket(f"Concern {n}", resident=self.resident, status=Status.NEW if n % 2 else Status.PENDING)
            for n in range(12)
        ]

        concerns = self.get()["concerns"]

        # More than the activity cap: concerns are not limited.
        self.assertEqual([item["id"] for item in concerns], [t.pk for t in reversed(tickets)])

    def test_finished_and_other_residents_concerns_are_left_out(self):
        make_ticket(resident=self.resident, status=Status.RESOLVED)
        make_ticket(resident=self.resident, status=Status.CLOSED)
        make_ticket(resident=self.other, status=Status.PENDING)
        open_ticket = make_ticket(resident=self.resident, status=Status.PENDING)

        self.assertEqual([item["id"] for item in self.get()["concerns"]], [open_ticket.pk])

    def test_a_concern_row_has_what_the_table_shows_and_no_staff_only_fields(self):
        ticket = make_ticket(resident=self.resident, priority="high", ai_suggested_priority="low")

        row = self.get()["concerns"][0]

        self.assertEqual(
            row,
            {
                "id": ticket.pk,
                "ticket_code": ticket.ticket_code,
                "description_preview": ticket.description,
                "priority": "high",
                "priority_display": "High",
                "status": "new",
                "status_display": "New",
                "created_at": row["created_at"],
            },
        )

    def test_priority_is_empty_until_triage_sets_it(self):
        make_ticket(resident=self.resident)

        row = self.get()["concerns"][0]

        self.assertEqual((row["priority"], row["priority_display"]), ("", ""))
