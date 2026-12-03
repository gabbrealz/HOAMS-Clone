from django import forms
from django.contrib import admin
from django.contrib.auth import password_validation
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.contrib.auth.forms import ReadOnlyPasswordHashField
from django.core.exceptions import ValidationError
from django.urls import reverse
from django.utils.html import format_html

from apps.users.models import User, UserRole


class UserAddForm(forms.ModelForm):
    password1 = forms.CharField(
        label="Password",
        strip=False,
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        help_text=password_validation.password_validators_help_text_html(),
    )
    password2 = forms.CharField(
        label="Password confirmation",
        strip=False,
        widget=forms.PasswordInput(attrs={"autocomplete": "new-password"}),
        help_text="Enter the same password again, for verification.",
    )

    class Meta:
        model = User
        fields = ("email", "first_name", "middle_initial", "last_name", "phone")

    def clean_password2(self):
        password1 = self.cleaned_data.get("password1")
        password2 = self.cleaned_data.get("password2")
        if password1 and password2 and password1 != password2:
            raise ValidationError("The two password fields didn't match.", code="password_mismatch")
        return password2

    def _post_clean(self):
        # Runs after the instance is populated, so the similarity validator sees the user.
        super()._post_clean()
        password = self.cleaned_data.get("password2")
        if password:
            try:
                password_validation.validate_password(password, self.instance)
            except ValidationError as error:
                self.add_error("password2", error)

    def save(self, commit=True):
        user = super().save(commit=False)
        user.set_password(self.cleaned_data["password1"])
        if commit:
            user.save()
            self._save_m2m()
        return user


class UserChangeForm(forms.ModelForm):
    password = ReadOnlyPasswordHashField(label="Password")

    class Meta:
        model = User
        fields = (
            "email", "first_name", "middle_initial", "last_name", "phone",
            "status", "is_superuser",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance and self.instance.pk:
            url = reverse("admin:auth_user_password_change", args=[self.instance.pk])
            self.fields["password"].help_text = format_html(
                'Raw passwords are not stored, so there is no way to see this '
                'user\'s password, but you can change it using <a href="{}">this form</a>.',
                url,
            )


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    form = UserChangeForm
    add_form = UserAddForm

    ordering = ["email"]
    list_display = ["email", "first_name", "last_name", "status"]
    list_filter = ["status"]
    search_fields = ["email", "first_name", "last_name"]
    filter_horizontal = ()

    fieldsets = (
        ("Credentials", {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("first_name", "middle_initial", "last_name", "phone")}),
        ("Access", {"fields": ("status", "is_superuser", "is_staff", "roles")}),
        ("Dates", {"fields": ("last_login", "created_at", "updated_at")}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": (
                "email", "first_name", "middle_initial", "last_name", "phone",
                "password1", "password2",
            ),
        }),
    )
    readonly_fields = ("is_staff", "roles", "last_login", "created_at", "updated_at")

    @admin.display(description="Roles")
    def roles(self, obj):
        labels = dict(UserRole.choices)
        values = obj.role_assignments.order_by("role").values_list("role", flat=True)
        return ", ".join(labels.get(value, value) for value in values) or "-"
