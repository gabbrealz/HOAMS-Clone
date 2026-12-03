/* ---------------- Users mappers ----------------
 * Wire format of /users/: the session (login) and user accounts.
 *
 * App models
 *   User  { id, email, firstName, middleInitial, lastName, phone, status, roles }
 *
 * Field names (firstName, ...) are registered in services/mappers.js: registrations use them too.
 */

import { formatPhone, toPhoneDigits } from "../../../utils/phone.js";
import {
  definedOnly,
  optionalPhone,
  optionalTrimmed,
  text,
  trimmed,
  uniqueList,
} from "../../../services/mappers.js";

/* ---------- Response mappers (wire -> app) ---------- */

export const mapUser = (user) => ({
  id: user.id,
  email: text(user.email),
  firstName: text(user.first_name),
  middleInitial: text(user.middle_initial),
  lastName: text(user.last_name),
  phone: formatPhone(user.phone),
  status: text(user.status),
  roles: uniqueList(user.roles),
});

// The login response may carry a raw token (AUTH_RETURN_TOKEN_IN_BODY).
// Auth is cookie-based, so it is deliberately not passed on to the app.
export const mapLogin = (data) => ({
  user: mapUser(data.user),
  message: text(data.message),
});

/* ---------- Request mappers (app -> wire) ---------- */

export const toLoginPayload = ({ email, password }) => ({
  email: trimmed(email),
  password, // never trimmed
});

// Partial update: keys that are undefined are left out so the server keeps
// the stored value. "" is sent as-is and clears middle_initial / phone.
export const toProfilePayload = ({ firstName, middleInitial, lastName, phone }) =>
  definedOnly({
    first_name: optionalTrimmed(firstName),
    middle_initial: optionalTrimmed(middleInitial),
    last_name: optionalTrimmed(lastName),
    phone: optionalPhone(phone),
  });

export const toStaffPayload = ({ email, password, firstName, middleInitial, lastName, phone }) => ({
  email: trimmed(email),
  password, // never trimmed
  first_name: trimmed(firstName),
  middle_initial: trimmed(middleInitial),
  last_name: trimmed(lastName),
  phone: toPhoneDigits(phone),
});

export const toRolesPayload = (roles) => ({ roles });
