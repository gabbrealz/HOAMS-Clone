// Works with any person-shaped app model (User, Resident, Application).
// Empty parts are skipped, so a missing middle initial never leaves a gap.
// Null-safe: a missing person yields "".
export function getFullName(person) {
  return [person?.firstName, person?.middleInitial, person?.lastName].filter(Boolean).join(" ");
}

export function initials(person) {
  return `${person?.firstName?.[0] || ""}${person?.lastName?.[0] || ""}`.toUpperCase();
}
