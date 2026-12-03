from datetime import timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.announcements.models import Announcement, AnnouncementVersion
from apps.properties.models import Property, Street
from apps.registrations.models import ApplicationStatus, RegistrationApplication
from apps.tickets.models import ConcernTicketUpdate, Status
from apps.tickets.tests.helpers import make_resident, make_staff, make_ticket, make_user
from apps.users.models import UserRole


def days_ago(days):
    return timezone.now() - timedelta(days=days)


def make_application(email, status=ApplicationStatus.PENDING):
    return RegistrationApplication.objects.create(
        first_name="Ana",
        last_name="Cruz",
        email=email,
        password="not-a-real-hash",
        id_document="id_documents/placeholder.jpg",
        status=status,
    )


class StaffDashboardTestCase(TestCase):
    def setUp(self):
        self.staff = make_staff("sam@example.com")
        self.other_staff = make_staff("pat@example.com")
        self.resident = make_resident("rita@example.com")
        self.client = APIClient()
        self.client.force_authenticate(self.staff)
        self.url = reverse("dashboards:staff-dashboard")

    def get(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def update(self, ticket, *, author=None, status=Status.PENDING, when=None):
        entry = ConcernTicketUpdate.objects.create(
            ticket=ticket, author=author or self.staff, remarks="Noted.", status=status
        )
        if when is not None:  # created_at is auto_now_add, so it can only be moved afterwards
            ConcernTicketUpdate.objects.filter(pk=entry.pk).update(created_at=when)
        return entry

    def announce(self, title="Notice", *, author=None, when=None):
        announcement = Announcement.objects.create(
            title=title, content=f"Content of {title}", created_by=author or self.staff
        )
        if when is not None:
            Announcement.objects.filter(pk=announcement.pk).update(created_at=when)
        return announcement

    def edit(self, announcement, *, author=None, when=None):
        version = AnnouncementVersion.objects.create(
            announcement=announcement,
            title=announcement.title,
            content=announcement.content,
            edited_by=author or self.staff,
        )
        if when is not None:
            AnnouncementVersion.objects.filter(pk=version.pk).update(edited_at=when)
        return version


class StaffDashboardAccessTests(StaffDashboardTestCase):
    def test_administrative_staff_and_board_members_can_open_it(self):
        self.assertEqual(self.client.get(self.url).status_code, 200)

        self.client.force_authenticate(make_user("bea@example.com", UserRole.BOARD_MEMBER))
        self.assertEqual(self.client.get(self.url).status_code, 200)

    def test_residents_are_refused(self):
        self.client.force_authenticate(self.resident.user)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_user_administrators_are_refused(self):
        self.client.force_authenticate(make_user("uma@example.com", UserRole.USER_ADMINISTRATOR))
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_signed_out_visitors_are_refused(self):
        self.client.force_authenticate(None)
        self.assertIn(self.client.get(self.url).status_code, (401, 403))

    def test_an_empty_dashboard_has_zero_totals_and_empty_lists(self):
        body = self.get()

        self.assertEqual(body["total_residents"], 1)  # the one made in setUp
        self.assertEqual(body["total_properties"], 0)
        for name in ("ongoing_concerns", "new_concerns", "pending_registrations", "recent_activity"):
            self.assertEqual(body[name], [], name)


class StaffDashboardTotalsTests(StaffDashboardTestCase):
    def test_counts_every_resident_and_property(self):
        make_resident("omar@example.com")
        street = Street.objects.create(name="Sampaguita St.")
        for number in range(3):
            Property.objects.create(house_number=str(number), street=street)

        body = self.get()

        self.assertEqual(body["total_residents"], 2)
        self.assertEqual(body["total_properties"], 3)


class StaffDashboardConcernsTests(StaffDashboardTestCase):
    def test_new_and_ongoing_concerns_are_split_by_status(self):
        new = make_ticket(resident=self.resident)  # a ticket starts as "new"
        ongoing = make_ticket(resident=self.resident, status=Status.PENDING)
        make_ticket(resident=self.resident, status=Status.RESOLVED)
        make_ticket(resident=self.resident, status=Status.CLOSED)

        body = self.get()

        self.assertEqual([item["id"] for item in body["new_concerns"]], [new.pk])
        self.assertEqual([item["id"] for item in body["ongoing_concerns"]], [ongoing.pk])

    def test_each_list_has_the_ten_newest_tickets(self):
        new = [make_ticket(f"New {n}", resident=self.resident) for n in range(12)]
        ongoing = [make_ticket(f"Ongoing {n}", resident=self.resident, status=Status.PENDING) for n in range(12)]

        body = self.get()

        self.assertEqual([item["id"] for item in body["new_concerns"]], [t.pk for t in reversed(new)][:10])
        self.assertEqual([item["id"] for item in body["ongoing_concerns"]], [t.pk for t in reversed(ongoing)][:10])

    def test_a_concern_names_its_resident(self):
        make_ticket(resident=self.resident)

        concern = self.get()["new_concerns"][0]

        self.assertEqual(concern["resident"]["name"], "Rita Resident")
        self.assertEqual(concern["resident"]["email"], "rita@example.com")
        self.assertEqual(concern["status"], "new")
        self.assertIn("ticket_code", concern)
        self.assertIn("description_preview", concern)

    def test_a_concern_whose_resident_is_gone_still_shows(self):
        make_ticket(resident=None)

        self.assertIsNone(self.get()["new_concerns"][0]["resident"])


class StaffDashboardRegistrationsTests(StaffDashboardTestCase):
    def test_returns_the_ten_newest_pending_applications(self):
        applications = [make_application(f"applicant{n}@example.com") for n in range(12)]
        make_application("approved@example.com", ApplicationStatus.APPROVED)
        make_application("rejected@example.com", ApplicationStatus.REJECTED)

        listed = self.get()["pending_registrations"]

        self.assertEqual([item["id"] for item in listed], [a.pk for a in reversed(applications)][:10])
        self.assertEqual({item["status"] for item in listed}, {"pending"})

    def test_an_application_never_carries_the_password(self):
        make_application("applicant@example.com")

        application = self.get()["pending_registrations"][0]

        self.assertNotIn("password", application)
        self.assertEqual(application["email"], "applicant@example.com")
        self.assertIn("reference_no", application)


class StaffDashboardActivityTests(StaffDashboardTestCase):
    def kinds(self):
        return [item["kind"] for item in self.get()["recent_activity"]]

    def test_only_the_signed_in_staff_members_own_work_is_listed(self):
        ticket = make_ticket(resident=self.resident)
        self.update(ticket, author=self.other_staff)
        self.announce("Theirs", author=self.other_staff)
        self.edit(self.announce("Also theirs", author=self.other_staff), author=self.other_staff)
        self.update(ticket)

        self.assertEqual(self.kinds(), ["ticket_updated"])

    def test_covers_ticket_updates_resolutions_and_announcements_newest_first(self):
        ticket = make_ticket(resident=self.resident)
        announcement = self.announce("Notice", when=days_ago(5))
        self.edit(announcement, when=days_ago(4))
        self.update(ticket, status=Status.PENDING, when=days_ago(3))
        self.update(ticket, status=Status.RESOLVED, when=days_ago(1))

        self.assertEqual(
            self.kinds(),
            ["ticket_resolved", "ticket_updated", "announcement_edited", "announcement_created"],
        )

    def test_a_remark_on_an_already_resolved_ticket_is_not_a_second_resolution(self):
        ticket = make_ticket(resident=self.resident)
        self.update(ticket, status=Status.RESOLVED, when=days_ago(2))
        self.update(ticket, status=Status.RESOLVED, when=days_ago(1))

        self.assertEqual(self.kinds(), ["ticket_updated", "ticket_resolved"])

    def test_resolving_a_reopened_ticket_counts_again(self):
        ticket = make_ticket(resident=self.resident)
        self.update(ticket, status=Status.RESOLVED, when=days_ago(3))
        self.update(ticket, status=Status.PENDING, when=days_ago(2))
        self.update(ticket, status=Status.RESOLVED, when=days_ago(1))

        self.assertEqual(self.kinds(), ["ticket_resolved", "ticket_updated", "ticket_resolved"])

    def test_the_window_is_fourteen_days(self):
        ticket = make_ticket(resident=self.resident)
        inside = self.update(ticket, when=days_ago(13))
        self.update(ticket, when=days_ago(15))
        self.announce("Old notice", when=days_ago(15))
        self.edit(self.announce("Older notice", when=days_ago(20)), when=days_ago(15))

        items = self.get()["recent_activity"]

        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["ticket"]["id"], inside.ticket_id)

    def test_a_ticket_item_says_which_ticket_and_where_it_stood(self):
        ticket = make_ticket(resident=self.resident)
        self.update(ticket, status=Status.RESOLVED)

        item = self.get()["recent_activity"][0]

        self.assertEqual(item["ticket"]["id"], ticket.pk)
        self.assertEqual(item["ticket"]["ticket_code"], ticket.ticket_code)
        self.assertEqual(item["ticket"]["status"], "resolved")
        self.assertEqual(item["ticket"]["status_display"], "Resolved")
        self.assertIsNone(item["announcement"])
        self.assertIn("occurred_at", item)

    def test_an_edited_announcement_shows_its_current_title(self):
        announcement = self.announce("Old title", when=days_ago(3))
        self.edit(announcement, when=days_ago(2))  # the version holds the text it replaced
        Announcement.objects.filter(pk=announcement.pk).update(title="New title")

        edited = self.get()["recent_activity"][0]

        self.assertEqual(edited["kind"], "announcement_edited")
        self.assertEqual(edited["announcement"], {"id": announcement.pk, "title": "New title"})
        self.assertIsNone(edited["ticket"])

    def test_creating_and_editing_the_same_announcement_gives_two_items(self):
        announcement = self.announce("Notice", when=days_ago(2))
        self.edit(announcement, when=days_ago(1))

        self.assertEqual(self.kinds(), ["announcement_edited", "announcement_created"])
