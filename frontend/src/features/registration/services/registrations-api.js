import { apiClient, buildUrl } from "#services/api-client";
import { ApiError, ERROR_CODES } from "#services/errors";
import { mapUnit, unwrapList } from "#services/mappers";
import {
  mapApplication,
  mapReceipt,
  toApplicationFormData,
  toRejectPayload,
} from "./mappers.js";

const applicationPath = (id, action = "") =>
  `/registrations/${encodeURIComponent(id)}/${action}`;

/* ---------------- Public ---------------- */

// -> Unit[] ({ id, address }) that no one owns yet, by street then house number
export const getClaimableUnits = async () =>
  unwrapList(await apiClient("/registrations/claimable-units/")).map(mapUnit);

// values: { firstName, middleInitial, lastName, email, phone, password, unitId, idFile }
// -> Receipt. Keep `referenceNo` to check the status later.
export const submitApplication = async (values) =>
  mapReceipt(
    await apiClient("/registrations/apply/", {
      method: "POST",
      body: toApplicationFormData(values),
    })
  );

// -> Receipt
export const checkApplicationStatus = async (referenceNo) => {
  const reference = String(referenceNo).trim();

  // The API routes all-digit paths to the staff detail endpoint, so a bare
  // number would answer 401/403 instead of "not found". Fail here instead.
  if (/^\d+$/.test(reference)) {
    throw new ApiError({
      status: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Application not found.",
    });
  }

  return mapReceipt(await apiClient(applicationPath(reference)));
};

/* ---------------- Staff ---------------- */

// status: "pending" | "approved" | "rejected" (optional) -> Application[], newest first
export const listApplications = async (status) =>
  unwrapList(await apiClient("/registrations/", { query: { status } })).map(mapApplication);

export const getApplication = async (id) =>
  mapApplication(await apiClient(applicationPath(id)));

// URL for <img src>. Needs `crossOrigin="use-credentials"` to send the cookie.
export const getApplicationIdImage = (id) => buildUrl(applicationPath(id, "id-document/"));

// The ID image as a Blob (the endpoint returns bytes, not JSON).
export const downloadIdDocument = async (id) =>
  apiClient(applicationPath(id, "id-document/"), { parseAs: "blob" });

// Creates the user, resident profile and property ownership in one transaction.
export const approveApplication = async (id) =>
  mapApplication(await apiClient(applicationPath(id, "approve/"), { method: "POST" }));

export const rejectApplication = async (id, reason) =>
  mapApplication(
    await apiClient(applicationPath(id, "reject/"), {
      method: "POST",
      json: toRejectPayload(reason),
    })
  );
