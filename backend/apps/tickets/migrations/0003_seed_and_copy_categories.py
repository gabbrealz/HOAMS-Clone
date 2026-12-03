from django.db import migrations

# Where each text column is copied from and to: (model, old column, new link).
COLUMNS = [
    ("ConcernTicket", "category", "category_link"),
    ("ConcernTicket", "ai_suggested_category", "ai_suggested_category_link"),
    ("TicketAIAnalysis", "suggested_category", "suggested_category_link"),
]

# The starter list staff can edit afterwards. Descriptions tell the AI what belongs in each
# category, so they describe topics and make no claim about what the handbook says.
STARTERS = [
    (
        "noise",
        "Noise",
        "Loud or disruptive sound: parties, videoke or karaoke, loud music, barking, construction or "
        "repair work at unreasonable hours, loud vehicles or generators.",
    ),
    (
        "parking",
        "Parking",
        "Vehicles parked or driven where they should not be: blocking a gate or driveway, parking on "
        "streets or sidewalks, vehicles without a village sticker, speeding, commercial or oversized vehicles.",
    ),
    (
        "sanitation",
        "Sanitation & Waste",
        "Garbage and cleanliness: uncollected or wrongly disposed waste, burning trash, clogged or dirty "
        "drains, pests, stagnant water, unkempt vacant lots.",
    ),
    (
        "maintenance",
        "Maintenance & Facilities",
        "Repair or upkeep of shared village property and utilities: streetlights, roads, drainage, gates, "
        "the clubhouse, parks and other common areas, water supply.",
    ),
    (
        "security",
        "Safety & Security",
        "Safety and security concerns: suspicious persons, theft or break-ins, trespassing, problems with "
        "guards or gate access, unauthorized visitors, fire or other hazards, threats or harassment.",
    ),
    (
        "pets",
        "Pets & Animals",
        "Animals: stray animals, pets roaming or off leash, aggressive animals or bites, uncollected pet "
        "waste, keeping animals that the rules restrict.",
    ),
    (
        "property_violation",
        "Property & Construction Violation",
        "Changes to a house or lot that may break village rules: construction or renovation without "
        "approval, building on streets or a neighbour's lot, structures that are too close to boundaries, "
        "running a business from a home, signage.",
    ),
    (
        "other",
        "Other",
        "Anything that does not fit another category: general questions, suggestions, complaints about "
        "services or officers.",
    ),
]


def seed_and_copy(apps, schema_editor):
    Category = apps.get_model("tickets", "TicketCategory")
    for slug, name, description in STARTERS:
        Category.objects.update_or_create(slug=slug, defaults={"name": name, "description": description})

    for model_name, old, link in COLUMNS:
        Model = apps.get_model("tickets", model_name)
        used = set(Model.objects.exclude(**{old: ""}).values_list(old, flat=True))
        for slug in used:
            # A value that is not a starter (edited by hand, say) keeps its tickets, as a hidden category.
            category, _ = Category.objects.get_or_create(
                slug=slug, defaults={"name": slug.replace("_", " ").title(), "is_active": False}
            )
            Model.objects.filter(**{old: slug}).update(**{link: category})


def copy_back(apps, schema_editor):
    for model_name, old, link in COLUMNS:
        Model = apps.get_model("tickets", model_name)
        for row in Model.objects.exclude(**{link: None}).select_related(link):
            Model.objects.filter(pk=row.pk).update(**{old: getattr(row, link).slug[:20]})


class Migration(migrations.Migration):
    dependencies = [
        ("tickets", "0002_ticketcategory_and_category_links"),
    ]

    operations = [
        migrations.RunPython(seed_and_copy, copy_back),
    ]
