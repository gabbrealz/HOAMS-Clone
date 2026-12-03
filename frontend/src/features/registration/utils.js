// Limits enforced by POST /registrations/apply/
export const MAX_ID_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_ID_TYPES = ["image/jpeg", "image/png"];
export const ID_FILE_ACCEPT = ALLOWED_ID_TYPES.join(",");
export const APPLICATION_STATUSES = ["pending", "approved", "rejected"];

export const isBasicInfoValid = (d) => Boolean(d.firstName && d.lastName && d.unitId && d.email);
export const isPasswordValid = (d) => Boolean(d.password && d.password === d.confirmPassword);
export const isIdValid = (d) => Boolean(d.idFile);

export const isKnownStatus = (s) => APPLICATION_STATUSES.includes(s);

export function validateIdFile(file) {
  if (!ALLOWED_ID_TYPES.includes(file.type)) return "Upload a JPG or PNG image.";
  if (file.size > MAX_ID_FILE_BYTES) return "Image must be 5 MB or smaller.";
  return "";
}
