from django.db import models
from django.db.models.functions import Lower


class OccupancyStatus(models.TextChoices):
    OCCUPIED = "occupied", "Occupied"
    VACANT = "vacant", "Vacant"


class Street(models.Model):
    """One of the community's fixed streets.

    The list is small and rarely changes, so streets are managed through the
    Django admin rather than the API. A street that still has properties cannot
    be deleted.
    """

    name = models.CharField(max_length=100)

    class Meta:
        db_table = "streets"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="uniq_street_name"),
        ]

    def __str__(self):
        return self.name


class Property(models.Model):
    # Text, not a number: house numbers can carry a suffix ("12-A"). The same
    # house number may repeat on a street, so (house_number, street) is not unique.
    house_number = models.CharField(max_length=20)
    street = models.ForeignKey(Street, on_delete=models.PROTECT, related_name="properties")
    owner = models.ForeignKey(
        "residents.Resident",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="units",
    )
    occupancy_status = models.CharField(max_length=20, choices=OccupancyStatus.choices, default=OccupancyStatus.VACANT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "properties"

    @property
    def address(self):
        return f"{self.house_number} {self.street.name}"

    def __str__(self):
        return self.address