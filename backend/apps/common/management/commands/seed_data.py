"""
Seed the database with realistic mock data.

Usage:
    python manage.py seed_data
    python manage.py seed_data --id-image /path/to/sample_id.jpg
    python manage.py seed_data --seed 42            # reproducible output
    python manage.py seed_data --share-image        # upload the ID image once, reuse the key
    python manage.py seed_data --alias-emails you@gmail.com   # every address is a +alias of you@gmail.com
    python manage.py seed_data --clear              # wipe the seeded tables first (asks to confirm)
    python manage.py seed_data --clear --no-input   # ...without the prompt

What it creates
---------------
* 25 streets and 200 properties ("<house number> <street>"), vacant to begin with
* 20 staff accounts           (@staff.mva.com, administrative_staff role)
* 80 resident accounts        (@resident.com), each with an APPROVED application
      - 20 board members      (resident + board_member roles)
      - 60 plain residents    (resident role)
* 20 PENDING applications     (@pending.com)
* announcements from the ANNOUNCEMENTS list below, each with its
  images uploaded from seed_assets/announcements/.
* concern tickets from the TICKETS list below (index 0 = most recent), the same list for
  every resident, each with its staff updates.

Resident units are picked from the vacant properties. Like the real approval
flow, the unit's `owner` is set to the new Resident; because somebody now lives
there, the unit is also flipped to "occupied" (see MARK_OWNED_UNITS_OCCUPIED).
Pending applicants get distinct, still-unowned units.

All seeded accounts share one password (printed at the end; --password to change
it). It is hashed once, so seeding 100 users doesn't spend minutes in PBKDF2.

--alias-emails (for testing real email delivery, e.g. announcement notifications)
----------------------------------------------------------------------------------
Instead of the fake domains above, every seeded address becomes a plus-address of
the email you pass, so all mail lands in that one inbox:

    <local>+<first>.<last>_<role>@<domain>
    e.g. --alias-emails you@gmail.com  ->  you+juan.delacruz_staff@gmail.com

where <role> is staff, board, resident or pending. Any +tag already on the
given email is dropped first. The mail provider must support plus
addressing (Gmail, Outlook and most others do).

--clear
-------
Before seeding, deletes every row in the tables this command fills.
User Administrators and superusers are kept so you can still log in. The clear and
the new seed run in one transaction, so a failed seed leaves the old data in place.
Old ID image files are removed from storage only after the whole run succeeds.
"""

import re
import random
import unicodedata
import uuid
from datetime import timedelta
from pathlib import Path

from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone
from faker import Faker

from apps.announcements.images import MAX_IMAGES as MAX_ANNOUNCEMENT_IMAGES
from apps.announcements.models import AccessLevel, Announcement, AnnouncementVersion, Category, Priority
from apps.common.storage import announcement_image_upload_to, get_file_storage, id_document_upload_to
from apps.common.validators import validate_email_address, validate_person_name
from apps.properties.models import OccupancyStatus, Property, Street
from apps.registrations.models import ApplicationStatus, RegistrationApplication
from apps.residents.models import Resident
from apps.tickets.models import (
    AnalysisStatus,
    ConcernTicket,
    ConcernTicketUpdate,
    Confidence,
    TicketAIAnalysis,
    TicketAttachments,
    TicketCategory,
)
from apps.tickets.models import Priority as TicketPriority
from apps.tickets.models import Status as TicketStatus
from apps.tickets.services import _CODE_ALPHABET as TICKET_CODE_ALPHABET
from apps.tickets.services import TICKET_CODE_LENGTH
from apps.users.models import User, UserRole, UserRoleAssignment

# --- Configuration -----------------------------------------------------------

# >>> Path to the ID image used for every registration application. <<<
# Must be .jpg / .jpeg / .png and at most 5 MB. Override with --id-image.
DEFAULT_ID_IMAGE_PATH = Path(__file__).resolve().parent / "seed_assets" / "id_document" / "sample_id.jpg"

DEFAULT_PASSWORD = "Password123!"

PROPERTY_COUNT = 200

STAFF_COUNT = 20
BOARD_MEMBER_COUNT = 20
RESIDENT_COUNT = 60
PENDING_COUNT = 20

REDUCED_STAFF_COUNT = 5
REDUCED_BOARD_MEMBER_COUNT = 5
REDUCED_RESIDENT_COUNT = 10

STAFF_DOMAIN = "staff.mva.com"
RESIDENT_DOMAIN = "resident.com"
PENDING_DOMAIN = "pending.com"

# Role tags used in --alias-emails addresses: <local>+<name>_<role>@<domain>
ROLE_TAG_STAFF = "staff"
ROLE_TAG_BOARD = "board"
ROLE_TAG_RESIDENT = "resident"
ROLE_TAG_PENDING = "pending"

# Chance that an optional field is filled in (a clear majority).
PROB_MIDDLE_INITIAL = 0.90
PROB_PHONE = 0.90

# Flip to False to leave owned units "vacant", exactly as approve_application does.
MARK_OWNED_UNITS_OCCUPIED = True

HOUSE_NUMBER_RANGE = range(1, 41)  # House numbers 1-40 on each street

STREETS = [
    "Begonia St.", "Encarnacion St.", "Homonhon St.", "Humabon St.",
    "Lapu-Lapu St.", "Limasawa St.", "Mactan St.", "Magdalena St.",
    "Margarita St.", "Rosario St.", "San Antonio St.", "San Carlos St.",
    "San Felipe St.", "San Geronimo St.", "San Gregorio St.", "San Martin St.",
    "San Pablo St.", "Sta. Ana St.", "Sta. Rosa St.", "Trinidad St.",
    "Victoria St."
]

# Globe / Smart / DITO style mobile prefixes, all of the form 09XX.
PHONE_PREFIXES = [
    "0905", "0906", "0915", "0916", "0917", "0926", "0927", "0935",
    "0936", "0945", "0953", "0956", "0961", "0965", "0966", "0975",
    "0977", "0995", "0997",
]

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024

# --- Announcements -----------------------------------------------------------

ANNOUNCEMENT_ASSETS_DIR = Path(__file__).resolve().parent / "seed_assets" / "announcements"

AUTHOR_STAFF = "staff"   # posted by a random administrative staff account
AUTHOR_BOARD = "board"   # posted by a random board member

# Timestamps: the first announcement is posted this many days ago (random in range)...
ANNOUNCEMENT_FIRST_DAYS_AGO = (0.2, 2)
# ...and each next one is this many days older than the one above it (random in range).
ANNOUNCEMENT_GAP_DAYS = (3, 10)

# INDEX 0 IS THE MOST RECENT announcement; the last entry is the oldest.
ANNOUNCEMENTS = [
    {
        "title": "Reminder: Please Review the Village Entry and Gate Guidelines",
        "content": (
            "A friendly reminder to all residents, tenants, visitors and service providers to review "
            "the village guidelines for entering and leaving through our gates.\n\n"
            "The guidelines cover visitor registration, deliveries and service providers, vehicle "
            "passes, and contractor access. Following them helps our guards keep the village safe and "
            "keeps traffic at the gates moving.\n\n"
            "Copies are available at the administration office, and residents can also find them on the "
            "HOA Documents page. Thank you for your cooperation."
        ),
        "category": Category.REMINDER,
        "priority": Priority.MEDIUM,
        "access_level": AccessLevel.PUBLIC,
        "author": AUTHOR_STAFF,
        "images": ["reminder_to_view_guidelines/gate-2.jpg"],
    },
    {
        "title": "President's Report for the 61st Annual Membership Meeting Now Available",
        "content": (
            "Thank you to everyone who joined us at the 61st Annual Membership Meeting.\n\n"
            "For those who could not attend, the President's Report is now available on the HOA "
            "Documents page. It summarizes the Association's activities, finances and projects over "
            "the past year, along with what is planned ahead.\n\n"
            "Please take a moment to read it. If you have questions or feedback, you may raise them "
            "with the Board through a concern ticket or at the administration office."
        ),
        "category": Category.INFO,
        "priority": Priority.MEDIUM,
        "access_level": AccessLevel.COMMUNITY,
        "author": AUTHOR_BOARD,
        "images": ["61_annual_membership_meeting/Presidents Report 2025.jpg"],
    },
    {
        "title": "Christmas Party: \"An Affair to Remember\"",
        "content": (
            "Join us for a night of music, dancing, great food and raffle prizes at our annual "
            "Christmas party!\n\n"
            "Date: Saturday, December 6\n"
            "Time: 6:00 PM (registration starts at 5:30 PM)\n"
            "Venue: Magallanes Village Gymnasium\n"
            "Theme: Christmas Colors\n\n"
            "This event is for residents only. Please come during registration so we can start the "
            "program on time.\n\n"
            "Special thanks to Mr. Wopsy and Agile Zamora for sponsoring the sound system every "
            "year, and to all of our sponsors and partners for making this evening possible."
        ),
        "category": Category.INFO,
        "priority": Priority.MEDIUM,
        "access_level": AccessLevel.COMMUNITY,
        "author": AUTHOR_BOARD,
        "images": ["christmas_party/christmas-party.jpg"],
    },
    {
        "title": "Staff & Board: Volunteers Needed for the Christmas Party",
        "content": (
            "Staff and Board members, we are looking for volunteers for the Christmas party at the "
            "Village Gymnasium.\n\n"
            "Help is needed with registration, ushering and guest assistance, program flow, and "
            "clean-up afterwards. The registration table opens at 5:30 PM, so setup volunteers should "
            "be at the gymnasium by 4:30 PM.\n\n"
            "Please let the administration office know which role you can take."
        ),
        "category": Category.REMINDER,
        "priority": Priority.LOW,
        "access_level": AccessLevel.INTERNAL,
        "author": AUTHOR_BOARD,
        "images": ["christmas_party/christmas-party.jpg"],
    },
    {
        "title": "Service Advisory: Manila Water Emergency Works",
        "content": (
            "Manila Water will be carrying out emergency works to repair its lines, restore normal "
            "water supply faster and minimize water losses.\n\n"
            "While the repairs are ongoing, residents may experience low water pressure or a "
            "temporary interruption in supply.\n\n"
            "We advise residents to:\n"
            "- Store enough water for drinking, cooking and sanitation.\n"
            "- Use water sparingly until supply returns to normal.\n"
            "- File a concern ticket if your supply has not returned after the works are done, so we "
            "can coordinate with Manila Water."
        ),
        "category": Category.INFO,
        "priority": Priority.HIGH,
        "access_level": AccessLevel.COMMUNITY,
        "author": AUTHOR_STAFF,
        "images": ["water_advisory/manila-water-advisory.jpg"],
    },
    {
        "title": "Road Work Ahead: Asphalt Restoration After Manila Water Repairs",
        "content": (
            "Road restoration is under way in parts of the village following the recent Manila Water "
            "repairs. Crews are laying fresh asphalt on the affected stretches.\n\n"
            "While work is ongoing, please expect partial road closures and slower traffic. For "
            "everyone's safety:\n"
            "- Follow the posted speed limit and the instructions of the crew and guards.\n"
            "- Do not drive or park on freshly paved sections until they are cleared.\n"
            "- Use alternate streets where possible and allow extra travel time.\n\n"
            "We apologize for the inconvenience and thank you for your patience."
        ),
        "category": Category.INFO,
        "priority": Priority.MEDIUM,
        "access_level": AccessLevel.COMMUNITY,
        "author": AUTHOR_STAFF,
        "images": ["road_work/Manila water road work 2025.jpg"],
    },
    {
        "title": "60th Annual Membership Meeting & Elections - April 26, 2025, 4:00 PM",
        "content": (
            "You are invited to the 60th Annual Membership Meeting and Elections of the Magallanes "
            "Village Association, Inc.\n\n"
            "Date: Saturday, April 26, 2025\n"
            "Time: 4:00 PM\n"
            "Venue: Centennial Hall\n\n"
            "The meeting will include the President's report, the financial report, the election of "
            "the Board of Directors, and an open forum. Your attendance and vote help shape the "
            "direction of our community, so we encourage every member to come."
        ),
        "category": Category.INFO,
        "priority": Priority.HIGH,
        "access_level": AccessLevel.COMMUNITY,
        "author": AUTHOR_BOARD,
        "images": [
            "60_annual_membership_meeting/annual-membership-meeting.jpg",
            "60_annual_membership_meeting/Annual Membership Meeting 2025.jpg",
        ],
    },
]

ANNOUNCEMENT_DEFAULTS = {
    "category": Category.INFO,
    "priority": Priority.MEDIUM,
    "access_level": AccessLevel.COMMUNITY,
    "author": AUTHOR_STAFF,
    "images": [],
    "days_ago": None,
}
ANNOUNCEMENT_FIELDS = {"title", "content", *ANNOUNCEMENT_DEFAULTS}

# --- Concern tickets ---------------------------------------------------------

# the first ticket is filed this many days ago (random in range)...
TICKET_FIRST_DAYS_AGO = (0.3, 2)
# ...and each next one is this many days older than the one above it (random in range).
TICKET_GAP_DAYS = (2, 5)

TICKETS = [
    {
        "description": (
            "The streetlight in front of our house has been out for three nights now. The street is "
            "very dark after 7 PM and it's hard to see people walking by. Please have it fixed."
        ),
        "category": "maintenance",
        "priority": TicketPriority.MEDIUM,
        "ai": {
            "category": "maintenance",
            "priority": TicketPriority.MEDIUM,
            "confidence": Confidence.HIGH,
            "summary": "A streetlight on the resident's street has been out for several nights, leaving "
                       "the area dark. Repair of shared village lighting falls under maintenance.",
        },
        "updates": [],
    },
    {
        "description": (
            "Our neighbor has been using their videoke past midnight almost every weekend. Last "
            "Saturday it went on until 2 AM. We have small children who can't sleep."
        ),
        "category": "noise",
        "priority": TicketPriority.MEDIUM,
        "ai": {
            "category": "noise",
            "priority": TicketPriority.MEDIUM,
            "confidence": Confidence.HIGH,
            "summary": "Repeated late-night videoke from a neighboring house, lasting until early morning "
                       "on weekends and disturbing a household with young children.",
        },
        "updates": [
            {
                "hours_after": 1.5,
                "status": TicketStatus.PENDING,
                "remarks": "The guard on duty visited the house and asked the household to lower the volume. "
                           "They complied.",
            }
        ],
    },
    {
        "description": (
            "Garbage on our street hasn't been collected for over a week. The bags are piling up by "
            "the curb, they smell, and stray cats are tearing them open."
        ),
        "category": "sanitation",
        "priority": TicketPriority.HIGH,
        "ai": {
            "category": "sanitation",
            "priority": TicketPriority.MEDIUM,
            "confidence": Confidence.MEDIUM,
            "summary": "Missed garbage collection for over a week, with waste accumulating at the curb and "
                       "attracting animals.",
        },
        "updates": [
            {
                "hours_after": 5,
                "status": TicketStatus.PENDING,
                "remarks": "We've reported the missed collection to the garbage contractor and asked them to "
                           "send a truck as soon as possible.",
            }
        ],
    },
    {
        "description": (
            "A car I don't recognize keeps parking across our driveway, and we can't get our own car "
            "out in the morning. This has happened four times this week."
        ),
        "category": "parking",
        "priority": TicketPriority.MEDIUM,
        "ai": {
            "category": "security",
            "priority": TicketPriority.LOW,
            "confidence": Confidence.LOW,
            "summary": "An unfamiliar vehicle is repeatedly parked across the resident's driveway, possibly "
                       "a visitor who entered without the proper gate pass.",
        },
        "updates": [
            {
                "hours_after": 2,
                "status": TicketStatus.PENDING,
                "remarks": "Our guards logged the plate number. The car belongs to a visitor of a neighboring "
                           "household.",
            },
            {
                "hours_after": 26,
                "status": TicketStatus.RESOLVED,
                "remarks": "We reminded the household that their visitors must park inside the property or in "
                           "the visitor parking area near the clubhouse.",
            },
            {
                "hours_after": 72,
                "status": TicketStatus.CLOSED,
                "remarks": "No further reports in the past few days, so we're closing this ticket.",
            },
        ],
    },
    {
        "description": (
            "Since the Manila Water repairs, the water pressure in our house has been very weak. "
            "Our second floor gets almost nothing in the morning."
        ),
        "category": "maintenance",
        "priority": TicketPriority.HIGH,
        "ai": {
            "category": "maintenance",
            "priority": TicketPriority.HIGH,
            "confidence": Confidence.HIGH,
            "summary": "Persistently low water pressure at the resident's house since recent water utility "
                       "works, worst on the upper floor in the morning.",
        },
        "updates": [
            {
                "hours_after": 4,
                "status": TicketStatus.PENDING,
                "remarks": "We've raised this with Manila Water and asked them to check the line serving your "
                           "street.",
            },
            {
                "hours_after": 48,
                "status": TicketStatus.RESOLVED,
                "remarks": "Manila Water flushed the line, and pressure readings at your street are back to "
                           "normal.",
            }
        ],
    },
]

TICKET_DEFAULTS = {"category": None, "priority": "", "ai": None}
TICKET_FIELDS = {"description", "updates", *TICKET_DEFAULTS}
TICKET_AI_FIELDS = {"category", "priority", "confidence", "summary"}
TICKET_UPDATE_FIELDS = {"hours_after", "status", "remarks"}


class Command(BaseCommand):
    help = "Seed properties, staff, residents and registration applications with Faker data."

    def add_arguments(self, parser):
        parser.add_argument(
            "--id-image",
            default=str(DEFAULT_ID_IMAGE_PATH),
            help=f"ID image used for every application (default: {DEFAULT_ID_IMAGE_PATH}).",
        )
        parser.add_argument(
            "--password",
            default=DEFAULT_PASSWORD,
            help="Password shared by all seeded accounts (must satisfy the password policy).",
        )
        parser.add_argument("--seed", type=int, default=None, help="RNG seed for reproducible data.")
        parser.add_argument("--locale", default="en_PH", help="Faker locale (default: en_PH).")
        parser.add_argument(
            "--share-image",
            action="store_true",
            help="Upload the ID image once and point every row at that one object "
                 "(faster, less storage) instead of uploading one copy per application.",
        )
        parser.add_argument(
            "--alias-emails",
            metavar="EMAIL",
            default=None,
            help="Use plus-aliases of EMAIL for every seeded address "
                 "(<local>+<first>.<last>_<role>@<domain>) so real emails "
                 "all reach that one inbox.",
        )
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete all rows in the seeded tables (applications, residents, properties, "
                 "streets, users except User Administrators/superusers) before seeding.",
        )
        parser.add_argument(
            "--no-input", "--noinput",
            action="store_false",
            dest="interactive",
            help="Don't ask for confirmation before --clear.",
        )

    # ------------------------------------------------------------------ entry

    def handle(self, *args, **options):
        global STAFF_COUNT, BOARD_MEMBER_COUNT, RESIDENT_COUNT

        if options["alias_emails"]:
            STAFF_COUNT = REDUCED_STAFF_COUNT
            BOARD_MEMBER_COUNT = REDUCED_BOARD_MEMBER_COUNT
            RESIDENT_COUNT = REDUCED_RESIDENT_COUNT

        seed = options["seed"]
        self.rng = random.Random(seed)
        if seed is not None:
            Faker.seed(seed)
        self.fake = Faker(options["locale"])
        self.now = timezone.now()
        self.used_emails = set()
        self.uploaded = []              # storage keys written by this run (for cleanup)
        self.shared_image_key = None
        self.share_image = options["share_image"]

        # (local, domain) of the --alias-emails address, or None when not aliasing.
        self.alias_base = (
            self._alias_parts(options["alias_emails"])
            if options["alias_emails"] is not None
            else None
        )

        self.image_filename, self.image_bytes = self._load_image(Path(options["id_image"]).expanduser())
        self.announcement_drafts = self._load_announcements()  # validated before any DB/storage work
        self.ticket_drafts = self._load_tickets()
        self.used_ticket_codes = set()

        password = options["password"]
        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError("--password does not satisfy the password policy: " + " ".join(exc.messages))
        self.password_hash = make_password(password)  # hashed once, reused everywhere

        clear = options["clear"]
        if clear:
            if options["interactive"] and not self._confirm_clear():
                raise CommandError("Cancelled; nothing was changed.")
        else:
            self._refuse_if_already_seeded()
        self.storage = get_file_storage()

        cleared, old_image_keys = {}, set()
        try:
            with transaction.atomic():
                if clear:
                    cleared, old_image_keys = self._clear()
                summary = self._seed()
        except Exception:
            self._discard_uploads()
            raise

        if cleared:
            self.stdout.write(self.style.WARNING("Cleared existing data:"))
            for label, count in cleared.items():
                self.stdout.write(f"  {label}: {count}")
            # Only now that the new data is committed: drop the old rows' ID images.
            self._delete_files(old_image_keys - set(self.uploaded))

        self.stdout.write(self.style.SUCCESS("Seeding complete."))
        for label, count in summary.items():
            self.stdout.write(f"  {label}: {count}")
        self.stdout.write(f"  Image objects uploaded (IDs + announcements): {len(self.uploaded)}")
        if self.alias_base:
            local, domain = self.alias_base
            self.stdout.write(
                f"Emails are aliases of {local}@{domain}: "
                f"{local}+<first>.<last>_<role>@{domain}"
            )
        self.stdout.write(f"All seeded accounts use the password: {password}")

    # --------------------------------------------------------------- guards

    def _load_image(self, path: Path):
        if not path.is_file():
            raise CommandError(
                f"ID image not found: {path}\n"
                "Set DEFAULT_ID_IMAGE_PATH in this file or pass --id-image /path/to/image.jpg"
            )
        if path.suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
            raise CommandError("The ID image must be a .jpg, .jpeg or .png file.")
        data = path.read_bytes()
        if len(data) > MAX_IMAGE_BYTES:
            raise CommandError("The ID image must be 5 MB or smaller.")
        return path.name, data

    @staticmethod
    def _alias_parts(email):
        """Split the --alias-emails address into (local, domain), dropping any existing +tag."""
        email = (email or "").strip()
        try:
            validate_email_address(email)
        except ValidationError:
            raise CommandError(f"--alias-emails needs a valid email address, got {email!r}.")
        local, domain = email.rsplit("@", 1)
        return local.split("+", 1)[0], domain.lower()

    def _confirm_clear(self):
        db = connection.settings_dict
        self.stdout.write(self.style.WARNING(
            f"--clear will DELETE all registration applications, residents, properties, streets, announcements, "
            f"concern tickets and users (except User Administrators/superusers) in database "
            f"'{db.get('NAME')}' on {db.get('HOST') or 'localhost'}."
        ))
        return input("Type 'yes' to continue: ").strip().lower() == "yes"

    def _refuse_if_already_seeded(self):
        # Always checks the fake domains; when aliasing, also checks +aliases of the
        # given email. (Aliases of a *different* email from an earlier run aren't
        # detected; use --clear to start fresh.)
        q = Q()
        for domain in (STAFF_DOMAIN, RESIDENT_DOMAIN, PENDING_DOMAIN):
            q |= Q(email__iendswith=f"@{domain}")
        if self.alias_base:
            local, domain = self.alias_base
            q |= Q(email__istartswith=f"{local}+", email__iendswith=f"@{domain}")
        if User.objects.filter(q).exists() or RegistrationApplication.objects.filter(q).exists():
            raise CommandError(
                "Seed data already exists (accounts or applications on the seed email domains, "
                "or +aliases of the --alias-emails address). "
                "Remove it first so the run doesn't create duplicates."
            )

    # ---------------------------------------------------------------- clear

    def _clear(self):
        """Delete the seeded tables' rows (keeping admins). Returns (counts, image keys to delete later)."""
        image_keys = set()
        for model in (RegistrationApplication, Resident):
            image_keys.update(k for k in model.objects.values_list("id_document", flat=True) if k)
        # Announcement.created_by is SET_NULL, so deleting users would leave these behind.
        for model in (Announcement, AnnouncementVersion):
            for keys in model.objects.values_list("image_urls", flat=True):
                image_keys.update(str(k) for k in keys if k)
        image_keys.update(k for k in TicketAttachments.objects.values_list("file_url", flat=True) if k)

        kept_users = Q(role_assignments__role=UserRole.USER_ADMINISTRATOR) | Q(is_superuser=True)
        users = User.objects.exclude(pk__in=User.objects.filter(kept_users).values("pk"))

        # Order matters: Property -> Street is PROTECT, so properties go before streets.
        counts = {
            # Before residents: ConcernTicket.resident is SET_NULL, so they would outlive them.
            "Concern tickets (incl. updates, attachments & AI analyses)": ConcernTicket.objects.all().delete()[0],
            "Announcements (incl. versions & views)": Announcement.objects.all().delete()[0],
            "Registration applications": RegistrationApplication.objects.all().delete()[0],
            "Residents": Resident.objects.all().delete()[0],
            "Properties": Property.objects.all().delete()[0],
            "Streets": Street.objects.all().delete()[0],
        }
        user_count = users.count()
        users.delete()  # cascades to role assignments, auth tokens, announcement views
        counts["Users (admins kept)"] = user_count

        # Admins' unique emails are still taken; make sure the new seed can't collide with them.
        self.used_emails.update(e.lower() for e in User.objects.values_list("email", flat=True))
        return counts, image_keys

    # ----------------------------------------------------------------- main

    def _seed(self):
        properties = self._create_properties()
        staff = self._create_staff()

        # Distinct vacant units: first 80 go to residents, last 20 to pending applicants.
        total_residents = BOARD_MEMBER_COUNT + RESIDENT_COUNT
        units = self.rng.sample(properties, total_residents + PENDING_COUNT)
        resident_units, pending_units = units[:total_residents], units[total_residents:]

        residents = self._create_residents(staff, resident_units)
        self._create_pending_applications(pending_units)
        announcements = self._create_announcements(staff)
        tickets, ticket_update_count = self._create_tickets(staff, residents)

        return {
            "Properties": len(properties),
            "Staff accounts": len(staff),
            "Resident accounts": len(residents),
            "  of which board members": BOARD_MEMBER_COUNT,
            "Approved applications": len(residents),
            "Pending applications": PENDING_COUNT,
            "Announcements": len(announcements),
            "Concern tickets": len(tickets),
            "Ticket updates": ticket_update_count,
        }

    # ------------------------------------------------------------ properties

    def _create_properties(self):
        streets = [Street.objects.get_or_create(name=name)[0] for name in STREETS]

        # Spread the properties evenly over the streets; the first few streets take the remainder.
        per_street = [PROPERTY_COUNT // len(streets)] * len(streets)
        for i in range(PROPERTY_COUNT % len(streets)):
            per_street[i] += 1

        objs, stamps = [], []
        for street, count in zip(streets, per_street):
            for number in sorted(self.rng.sample(HOUSE_NUMBER_RANGE, count)):
                objs.append(Property(
                    house_number=str(number),
                    street=street,
                    owner=None,
                    occupancy_status=OccupancyStatus.VACANT
                ))
                stamps.append(self._days_ago(540, 1000))

        Property.objects.bulk_create(objs)
        self._backdate(Property, objs, stamps)
        return objs

    # ----------------------------------------------------------------- staff

    def _create_staff(self):
        users, stamps = [], []
        for _ in range(STAFF_COUNT):
            person = self._person()
            users.append(User(
                email=self._email(STAFF_DOMAIN, person, ROLE_TAG_STAFF),
                password=self.password_hash,
                **person,
            ))
            stamps.append(self._days_ago(400, 900))  # before any application was reviewed

        User.objects.bulk_create(users)
        self._backdate(User, users, stamps)
        UserRoleAssignment.objects.bulk_create(
            [UserRoleAssignment(user=u, role=UserRole.ADMINISTRATIVE_STAFF) for u in users]
        )
        return users

    # ------------------------------------------------------------- residents

    def _create_residents(self, staff, units):
        total = len(units)
        board_indexes = set(self.rng.sample(range(total), BOARD_MEMBER_COUNT))

        persons, applications, submitted, reviewed, image_keys = [], [], [], [], []
        for index, unit in enumerate(units):
            person = self._person()
            role_tag = ROLE_TAG_BOARD if index in board_indexes else ROLE_TAG_RESIDENT
            submitted_at = self._days_ago(30, 360)
            reviewed_at = submitted_at + timedelta(hours=self.rng.uniform(2, 96))
            image_key = self._store_id_image()

            persons.append(person)
            submitted.append(submitted_at)
            reviewed.append(reviewed_at)
            image_keys.append(image_key)
            applications.append(RegistrationApplication(
                reference_no=self._reference_no(submitted_at),
                email=self._email(RESIDENT_DOMAIN, person, role_tag),
                # Same as approve_application: the hash moves to the user, the
                # application keeps an unusable password.
                password=make_password(None),
                unit=unit,
                id_document=image_key,
                status=ApplicationStatus.APPROVED,
                reviewed_by=self.rng.choice(staff),
                reviewed_at=reviewed_at,
                rejection_reason="",
                **person,
            ))

        RegistrationApplication.objects.bulk_create(applications)
        for app, ts in zip(applications, submitted):
            app.submitted_at = ts
        RegistrationApplication.objects.bulk_update(applications, ["submitted_at"])

        users = [
            User(email=app.email, password=self.password_hash, **person)
            for app, person in zip(applications, persons)
        ]
        User.objects.bulk_create(users)
        self._backdate(User, users, reviewed)  # account exists from approval time

        roles = []
        for index, user in enumerate(users):
            roles.append(UserRoleAssignment(user=user, role=UserRole.RESIDENT))
            if index in board_indexes:
                roles.append(UserRoleAssignment(user=user, role=UserRole.BOARD_MEMBER))
        UserRoleAssignment.objects.bulk_create(roles)
        self.board_users = [user for index, user in enumerate(users) if index in board_indexes]

        residents = [
            Resident(
                user=user,
                unit=unit,
                id_document=image_key,
                registration_application=app,
            )
            for user, unit, image_key, app in zip(users, units, image_keys, applications)
        ]
        Resident.objects.bulk_create(residents)
        self._backdate(Resident, residents, reviewed)

        # Hand the units over to their new owners.
        for unit, resident, reviewed_at in zip(units, residents, reviewed):
            unit.owner = resident
            if MARK_OWNED_UNITS_OCCUPIED:
                unit.occupancy_status = OccupancyStatus.OCCUPIED
            unit.updated_at = reviewed_at
        Property.objects.bulk_update(units, ["owner", "occupancy_status", "updated_at"])
        return residents

    # --------------------------------------------------- pending applications

    def _create_pending_applications(self, units):
        applications, submitted = [], []
        for unit in units:
            person = self._person()
            submitted_at = self._days_ago(0.05, 14)  # recent: they are still waiting
            submitted.append(submitted_at)
            applications.append(RegistrationApplication(
                reference_no=self._reference_no(submitted_at),
                email=self._email(PENDING_DOMAIN, person, ROLE_TAG_PENDING),
                password=self.password_hash,  # the password the applicant chose
                unit=unit,
                id_document=self._store_id_image(),
                status=ApplicationStatus.PENDING,
                **person,
            ))

        RegistrationApplication.objects.bulk_create(applications)
        for app, ts in zip(applications, submitted):
            app.submitted_at = ts
        RegistrationApplication.objects.bulk_update(applications, ["submitted_at"])

    # ---------------------------------------------------------- announcements

    def _load_announcements(self):
        """Validate ANNOUNCEMENTS and read its image files, so a typo fails before anything is written."""
        title_max = Announcement._meta.get_field("title").max_length
        self.announcement_files = {}  # relative path -> (filename, bytes)
        drafts = []

        for index, raw in enumerate(ANNOUNCEMENTS):
            where = f"ANNOUNCEMENTS[{index}]"
            unknown = set(raw) - ANNOUNCEMENT_FIELDS
            if unknown:
                raise CommandError(f"{where}: unknown field(s): {', '.join(sorted(unknown))}.")
            draft = {**ANNOUNCEMENT_DEFAULTS, **raw}

            draft["title"] = str(draft.get("title", "")).strip()
            draft["content"] = str(draft.get("content", "")).strip()
            if not draft["title"] or not draft["content"]:
                raise CommandError(f"{where}: title and content are required.")
            if len(draft["title"]) > title_max:
                raise CommandError(f"{where}: title is {len(draft['title'])} characters (max {title_max}).")

            for field, choices in (("category", Category), ("priority", Priority), ("access_level", AccessLevel)):
                if draft[field] not in choices.values:
                    raise CommandError(f"{where}: {field}={draft[field]!r} must be one of {list(choices.values)}.")
            if draft["author"] not in (AUTHOR_STAFF, AUTHOR_BOARD):
                raise CommandError(f"{where}: author must be AUTHOR_STAFF or AUTHOR_BOARD.")

            days_ago = draft["days_ago"]
            if days_ago is not None and (isinstance(days_ago, bool) or not isinstance(days_ago, (int, float)) or days_ago < 0):
                raise CommandError(f"{where}: days_ago must be a number >= 0 (or omitted).")

            images = draft["images"]
            if len(images) > MAX_ANNOUNCEMENT_IMAGES:
                raise CommandError(f"{where}: at most {MAX_ANNOUNCEMENT_IMAGES} images (got {len(images)}).")
            for rel_path in images:
                self._read_announcement_image(rel_path, where)

            drafts.append(draft)
        return drafts

    def _read_announcement_image(self, rel_path, where):
        if rel_path in self.announcement_files:
            return
        path = ANNOUNCEMENT_ASSETS_DIR / rel_path
        if not path.is_file():
            raise CommandError(f"{where}: image not found: {path}")
        if path.suffix.lower() not in ALLOWED_IMAGE_EXTENSIONS:
            raise CommandError(f"{where}: {path.name} must be a .jpg, .jpeg or .png file.")
        data = path.read_bytes()
        if len(data) > MAX_IMAGE_BYTES:
            raise CommandError(f"{where}: {path.name} must be 5 MB or smaller.")
        self.announcement_files[rel_path] = (path.name, data)

    def _announcement_days_ago(self):
        """How many days ago each announcement was posted, in list order (never decreasing)."""
        result, days = [], None
        for index, draft in enumerate(self.announcement_drafts):
            explicit = draft["days_ago"]
            if explicit is not None:
                if days is not None and explicit < days:
                    raise CommandError(
                        f"ANNOUNCEMENTS[{index}]: days_ago={explicit} is more recent than the entry above "
                        f"it ({days:.1f}). Index 0 must be the most recent."
                    )
                days = float(explicit)
            elif days is None:
                days = self.rng.uniform(*ANNOUNCEMENT_FIRST_DAYS_AGO)
            else:
                days += self.rng.uniform(*ANNOUNCEMENT_GAP_DAYS)
            result.append(days)
        return result

    def _create_announcements(self, staff):
        if not self.announcement_drafts:
            return []

        stamps = [self.now - timedelta(days=days) for days in self._announcement_days_ago()]
        objs = []
        for draft in self.announcement_drafts:
            authors = self.board_users if draft["author"] == AUTHOR_BOARD else staff
            objs.append(Announcement(
                title=draft["title"],
                content=draft["content"],
                category=draft["category"],
                priority=draft["priority"],
                access_level=draft["access_level"],
                image_urls=[self._store_announcement_image(path) for path in draft["images"]],
                created_by=self.rng.choice(authors),
            ))

        # The list is newest-first; insert oldest-first so the newest also gets the highest id.
        # bulk_create skips create_announcement(), so no notification emails are triggered.
        objs.reverse()
        stamps.reverse()
        Announcement.objects.bulk_create(objs)
        self._backdate(Announcement, objs, stamps)
        return objs

    def _store_announcement_image(self, rel_path):
        """Upload one announcement image and return its storage key (the column holds keys, not files)."""
        filename, data = self.announcement_files[rel_path]
        key = self.storage.save(announcement_image_upload_to(None, filename), ContentFile(data))
        self.uploaded.append(key)
        return key

    # -------------------------------------------------------------- tickets

    def _load_tickets(self):
        """Validate TICKETS, so a typo fails before anything is written. Category slugs are
        checked against the database later, inside the transaction."""
        drafts = []
        for index, raw in enumerate(TICKETS):
            where = f"TICKETS[{index}]"
            unknown = set(raw) - TICKET_FIELDS
            if unknown:
                raise CommandError(f"{where}: unknown field(s): {', '.join(sorted(unknown))}.")
            draft = {**TICKET_DEFAULTS, **raw}

            draft["description"] = str(draft.get("description", "")).strip()
            if not draft["description"]:
                raise CommandError(f"{where}: description is required.")
            if draft["priority"] not in ("", *TicketPriority.values):
                raise CommandError(f"{where}: priority must be one of {list(TicketPriority.values)} or \"\".")

            ai = draft["ai"]
            if ai is not None:
                if set(ai) != TICKET_AI_FIELDS:
                    raise CommandError(f"{where}: ai needs exactly these fields: {', '.join(sorted(TICKET_AI_FIELDS))}.")
                if ai["priority"] not in TicketPriority.values:
                    raise CommandError(f"{where}: ai.priority must be one of {list(TicketPriority.values)}.")
                if ai["confidence"] not in Confidence.values:
                    raise CommandError(f"{where}: ai.confidence must be one of {list(Confidence.values)}.")

            updates = draft.get("updates") or []
            if updates:
                for u_index, update in enumerate(updates):
                    u_where = f"{where}.updates[{u_index}]"
                    if set(update) != TICKET_UPDATE_FIELDS:
                        raise CommandError(f"{u_where}: needs exactly these fields: {', '.join(sorted(TICKET_UPDATE_FIELDS))}.")
                    if update["status"] not in TicketStatus.values or update["status"] == TicketStatus.NEW:
                        raise CommandError(f"{u_where}: status must be pending, resolved or closed.")
                    hours = update["hours_after"]
                    if isinstance(hours, bool) or not isinstance(hours, (int, float)) or hours <= 0:
                        raise CommandError(f"{u_where}: hours_after must be a number > 0.")

            drafts.append(draft)
        return drafts

    def _ticket_categories(self):
        slugs = set()
        for draft in self.ticket_drafts:
            slugs.add(draft["category"])
            if draft["ai"]:
                slugs.add(draft["ai"]["category"])
        slugs.discard(None)
        categories = TicketCategory.objects.in_bulk(slugs, field_name="slug")
        missing = slugs - set(categories)
        if missing:
            raise CommandError(
                f"TICKETS: unknown ticket category slug(s): {', '.join(sorted(missing))}. "
                f"Existing: {', '.join(TicketCategory.objects.values_list('slug', flat=True))}."
            )
        return categories

    def _ticket_days_ago(self):
        days = self.rng.uniform(*TICKET_FIRST_DAYS_AGO)
        result = [days]
        for _ in self.ticket_drafts[1:]:
            days += self.rng.uniform(*TICKET_GAP_DAYS)
            result.append(days)
        return result

    def _update_stamps(self, created_at, updates):
        latest = self.now - timedelta(minutes=1)
        stamps, previous = [], created_at
        for update in updates:
            stamp = previous + timedelta(hours=update["hours_after"] * self.rng.uniform(0.8, 1.2))
            if stamp > latest:
                # A recent ticket can't fit the listed delays; squeeze the rest of its
                # timeline in between, so it stays in order and in the past.
                stamp = previous + (latest - previous) / 2
            stamps.append(stamp)
            previous = stamp
        return stamps

    @staticmethod
    def _replay_status(updates, stamps):
        """The ticket's final status and resolved_at, with the same rules as update_ticket()."""
        status, resolved_at = TicketStatus.NEW, None
        for update, stamp in zip(updates, stamps):
            if update["status"] == TicketStatus.RESOLVED and status != TicketStatus.RESOLVED:
                resolved_at = stamp
            elif update["status"] == TicketStatus.PENDING:
                resolved_at = None
            status = update["status"]
        return status, resolved_at

    def _ticket_code(self, created_at):
        """Same shape as generate_ticket_code(), but dated on the day the ticket was filed."""
        prefix = f"TKT-{timezone.localtime(created_at):%Y%m%d}-"
        while True:
            suffix = "".join(self.rng.choice(TICKET_CODE_ALPHABET) for _ in range(TICKET_CODE_LENGTH - len(prefix)))
            if prefix + suffix not in self.used_ticket_codes:
                self.used_ticket_codes.add(prefix + suffix)
                return prefix + suffix

    def _create_tickets(self, staff, residents):
        if not self.ticket_drafts or not residents:
            return [], 0
        categories = self._ticket_categories()

        rows = []  # (ticket, draft, created_at, update stamps, assigned staff)
        for resident in residents:
            for draft, days in zip(self.ticket_drafts, self._ticket_days_ago()):
                created_at = self.now - timedelta(days=days)
                if created_at <= resident.created_at:
                    break  # the rest of the list is older still
                stamps = self._update_stamps(created_at, draft["updates"])
                status, resolved_at = self._replay_status(draft["updates"], stamps)
                ai = draft["ai"] or {}
                assigned = self.rng.choice(staff)
                ticket = ConcernTicket(
                    ticket_code=self._ticket_code(created_at),
                    resident=resident,
                    description=draft["description"],
                    category=categories.get(draft["category"]),
                    priority=draft["priority"],
                    ai_analysis_summary=ai.get("summary", ""),
                    ai_suggested_category=categories.get(ai.get("category")),
                    ai_suggested_priority=ai.get("priority", ""),
                    status=status,
                    assigned_staff=assigned,
                    resolved_at=resolved_at,
                )
                rows.append((ticket, draft, created_at, stamps, assigned))

        # Oldest first, so ids increase with filing time like real submissions.
        rows.sort(key=lambda row: row[2])
        tickets = [row[0] for row in rows]
        ConcernTicket.objects.bulk_create(tickets)
        for ticket, _, created_at, stamps, _ in rows:
            ticket.created_at = created_at
            ticket.updated_at = stamps[-1] if stamps else created_at
        ConcernTicket.objects.bulk_update(tickets, ["created_at", "updated_at"])

        updates, update_stamps, analyses = [], [], []
        for ticket, draft, created_at, stamps, assigned in rows:
            for update, stamp in zip(draft["updates"], stamps):
                updates.append(ConcernTicketUpdate(
                    ticket=ticket, author=assigned, remarks=update["remarks"], status=update["status"],
                ))
                update_stamps.append(stamp)
            if draft["ai"]:
                started_at = created_at + timedelta(seconds=self.rng.uniform(2, 30))
                analyses.append(TicketAIAnalysis(
                    ticket=ticket,
                    status=AnalysisStatus.SUCCEEDED,
                    attempts=1,
                    run_after=created_at,
                    suggested_category=categories[draft["ai"]["category"]],
                    suggested_priority=draft["ai"]["priority"],
                    summary=draft["ai"]["summary"],
                    confidence=draft["ai"]["confidence"],
                    started_at=started_at,
                    finished_at=started_at + timedelta(seconds=self.rng.uniform(3, 12)),
                ))

        ConcernTicketUpdate.objects.bulk_create(updates)
        for update, stamp in zip(updates, update_stamps):
            update.created_at = stamp
        ConcernTicketUpdate.objects.bulk_update(updates, ["created_at"])

        TicketAIAnalysis.objects.bulk_create(analyses)
        for analysis in analyses:
            analysis.created_at = analysis.run_after
            analysis.updated_at = analysis.finished_at
        TicketAIAnalysis.objects.bulk_update(analyses, ["created_at", "updated_at"])

        return tickets, len(updates)

    # --------------------------------------------------------------- helpers

    def _days_ago(self, min_days, max_days):
        return self.now - timedelta(days=self.rng.uniform(min_days, max_days))

    @staticmethod
    def _backdate(model, objs, stamps):
        """auto_now(_add) ignores supplied values on insert, so rewrite them afterwards."""
        for obj, ts in zip(objs, stamps):
            obj.created_at = ts
            obj.updated_at = ts
        model.objects.bulk_update(objs, ["created_at", "updated_at"])

    def _clean_name(self, producer):
        """Faker occasionally returns suffixes/titles; keep only what the DB constraint accepts."""
        for _ in range(25):
            value = producer().strip()
            try:
                validate_person_name(value)
                return value
            except ValidationError:
                continue
        raise CommandError("Faker could not produce a valid name; try another --locale.")

    def _person(self):
        first = self._clean_name(self.fake.first_name)
        last = self._clean_name(self.fake.last_name)

        middle_initial = ""
        if self.rng.random() < PROB_MIDDLE_INITIAL:
            letter = self.rng.choice("ABCDEFGHIJKLMNOPRSTUVY")
            middle_initial = f"{letter}." if self.rng.random() < 0.7 else letter

        phone = ""
        if self.rng.random() < PROB_PHONE:
            phone = f"{self.rng.choice(PHONE_PREFIXES)}{self.rng.randint(0, 9999999):07d}"

        return {
            "first_name": first,
            "last_name": last,
            "middle_initial": middle_initial,
            "phone": phone,
        }

    @staticmethod
    def _slug(text):
        ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
        return re.sub(r"[^a-z0-9]", "", ascii_text.lower())

    def _email(self, domain, person, role_tag):
        first, last = self._slug(person["first_name"]), self._slug(person["last_name"])
        if self.alias_base:
            return self._alias_email(first, last, role_tag)
        patterns = [
            lambda: f"{first}.{last}",
            lambda: f"{first}{last}",
            lambda: f"{first[:1]}{last}",
            lambda: f"{last}.{first}",
            lambda: f"{first}_{last}",
        ]
        local = self.rng.choice(patterns)()
        if self.rng.random() < 0.35:
            local += str(self.rng.randint(1, 99))
        email = f"{local}@{domain}"
        while email in self.used_emails:
            email = f"{local}{self.rng.randint(1, 9999)}@{domain}"
        self.used_emails.add(email)
        return email

    def _alias_email(self, first, last, role_tag):
        """<admin local>+<first>.<last>_<role>@<admin domain>; a number is added to the name on a clash."""
        local, domain = self.alias_base
        name = ".".join(part for part in (first, last) if part) or "user"
        email = f"{local}+{name}_{role_tag}@{domain}"
        n = 2
        while email.lower() in self.used_emails:
            email = f"{local}+{name}{n}_{role_tag}@{domain}"
            n += 1
        self.used_emails.add(email.lower())
        return email

    def _reference_no(self, submitted_at):
        """Same shape as generate_reference_no (MVA-{year}-{8 chars}) but using the submission year."""
        return f"MVA-{submitted_at.year}-{uuid.uuid4().hex[:8].upper()}"

    # --------------------------------------------------------------- storage

    def _store_id_image(self):
        """Upload the ID image and return its storage key (a fresh key per call unless --share-image)."""
        if self.share_image and self.shared_image_key:
            return self.shared_image_key
        key = self.storage.save(
            id_document_upload_to(None, self.image_filename),
            ContentFile(self.image_bytes),
        )
        self.uploaded.append(key)
        if self.share_image:
            self.shared_image_key = key
        return key

    def _discard_uploads(self):
        """The DB transaction rolled back, so don't leave orphaned files in the bucket."""
        self._delete_files(self.uploaded)

    def _delete_files(self, keys):
        for key in keys:
            try:
                self.storage.delete(key)
            except Exception as exc:  # best effort
                self.stderr.write(f"Could not delete stored file {key}: {exc}")
