from decouple import config
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from apps.common.validators import (
    validate_email_address,
    validate_middle_initial,
    validate_person_name,
)


class Command(BaseCommand):
    """Ensures at least one User Administrator exists; creates one from USER_ADMIN_* env vars if none does."""

    def handle(self, *args, **options):
        User = get_user_model()

        # 1. Already bootstrapped? Exit before touching USER_ADMIN_*.
        existing_admin = (
            User.objects.filter(role_assignments__role=User.Role.USER_ADMINISTRATOR)
            .distinct()
            .first()
        )
        if existing_admin:
            self.stdout.write(
                self.style.SUCCESS(
                    f"User Administrator already exists: {existing_admin.email}"
                )
            )
            return

        # 2. Read and validate env values, collecting every problem.
        admin_email = config("USER_ADMIN_EMAIL", default=None)
        admin_password = config("USER_ADMIN_PASSWORD", default=None)
        admin_first_name = config("USER_ADMIN_FNAME", default="")
        admin_last_name = config("USER_ADMIN_LNAME", default="")
        admin_middle_initial = config("USER_ADMIN_MI", default="")

        problems = []
        checks = []
        if admin_email:
            checks.append(("USER_ADMIN_EMAIL", admin_email, validate_email_address))
        else:
            problems.append("  USER_ADMIN_EMAIL: must be set.")
        if admin_password:
            checks.append(("USER_ADMIN_PASSWORD", admin_password, validate_password))
        else:
            problems.append("  USER_ADMIN_PASSWORD: must be set.")
        checks.append(("USER_ADMIN_FNAME", admin_first_name, validate_person_name))
        checks.append(("USER_ADMIN_LNAME", admin_last_name, validate_person_name))
        if admin_middle_initial:  # optional
            checks.append(("USER_ADMIN_MI", admin_middle_initial, validate_middle_initial))

        for env_name, value, validator in checks:
            try:
                validator(value)
            except ValidationError as exc:
                problems.extend(f"  {env_name}: {message}" for message in exc.messages)

        if problems:
            raise CommandError(
                "Cannot create the User Administrator:\n" + "\n".join(problems)
            )

        # 3. Refuse to touch an existing (non-admin) account with this email.
        normalized_email = User.objects.normalize_email(admin_email)
        if User.objects.filter(email__iexact=normalized_email).exists():
            raise CommandError(
                f"Cannot create the User Administrator: a user with email "
                f"{normalized_email} already exists and is not a User Administrator. "
                f"It was not modified; use a different USER_ADMIN_EMAIL."
            )

        # 4. Create.
        try:
            with transaction.atomic():
                admin_user = User.objects.create_superuser(
                    email=admin_email,
                    password=admin_password,
                    first_name=admin_first_name,
                    last_name=admin_last_name,
                    middle_initial=admin_middle_initial,
                )
        except IntegrityError as exc:
            raise CommandError(
                f"Cannot create the User Administrator (database integrity error, "
                f"possibly created concurrently): {exc}"
            ) from exc

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully created User Administrator: {admin_user.email}"
            )
        )
