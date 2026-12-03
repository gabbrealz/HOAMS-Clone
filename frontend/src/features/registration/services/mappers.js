/* ---------------- Registrations mappers ----------------
 * Wire format of /registrations/: the applicant's form and receipt, and staff review.
 *
 * App models
 *   Application  { id, firstName, middleInitial, lastName, email, phone, unit, status,
 *                  submittedAt, rejectionReason, referenceNo }
 *   Receipt      { id, status, submittedAt, referenceNo, rejectionReason }
 *   (`unit` is the shared Unit model, or null)
 */

import { formatPhone, toPhoneDigits } from "#utils/phone";
import { mapUnit, registerFieldNames, text, trimmed } from "#services/mappers";

// The application form's inputs are named differently from the API's fields.
registerFieldNames({
  unit: "unitId",
  id_document: "idFile",
});

/* ---------- Response mappers (wire -> app) ---------- */

export const mapApplication = (application) => ({
  id: application.id,
  firstName: text(application.first_name),
  middleInitial: text(application.middle_initial),
  lastName: text(application.last_name),
  email: text(application.email),
  phone: formatPhone(application.phone),
  unit: mapUnit(application.unit),
  status: text(application.status).toLowerCase(),
  submittedAt: text(application.submitted_at),
  rejectionReason: text(application.rejection_reason),
  referenceNo: text(application.reference_no),
});

// Public receipt returned on submit and on reference-number lookup.
export const mapReceipt = (receipt) => ({
  id: receipt.id,
  status: text(receipt.status).toLowerCase(),
  submittedAt: text(receipt.submitted_at),
  referenceNo: text(receipt.reference_no),
  rejectionReason: text(receipt.rejection_reason),
});

/* ---------- Request mappers (app -> wire) ---------- */

export const toRejectPayload = (reason) => ({ reason: trimmed(reason) });

// multipart/form-data, as required by POST /registrations/apply/.
export const toApplicationFormData = ({
  firstName,
  middleInitial,
  lastName,
  email,
  phone,
  password,
  unitId,
  idFile,
}) => {
  const form = new FormData();
  form.append("first_name", trimmed(firstName));
  form.append("middle_initial", trimmed(middleInitial));
  form.append("last_name", trimmed(lastName));
  form.append("email", trimmed(email));
  form.append("phone", toPhoneDigits(phone));
  form.append("password", password ?? ""); // never trimmed
  if (unitId != null) form.append("unit", String(unitId));
  if (idFile) form.append("id_document", idFile);
  return form;
};
