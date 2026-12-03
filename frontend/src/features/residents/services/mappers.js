/* ---------------- Residents mappers ----------------
 * Wire format of /residents/.
 *
 * App models
 *   Resident  { id, firstName, middleInitial, lastName, email, phone, unit, roles, createdAt }
 *             (`unit` is the shared Unit model, or null)
 */

import { formatPhone } from "#utils/phone";
import { mapUnit, text, uniqueList } from "#services/mappers";

export const mapResident = (resident) => ({
  id: resident.id, // Resident id, not the User id
  firstName: text(resident.first_name),
  middleInitial: text(resident.middle_initial),
  lastName: text(resident.last_name),
  email: text(resident.email),
  phone: formatPhone(resident.phone),
  unit: mapUnit(resident.unit),
  roles: uniqueList(resident.roles),
  createdAt: text(resident.created_at),
});
