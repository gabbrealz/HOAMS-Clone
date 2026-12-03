import { apiClient } from "#services/api-client";
import { unwrapList } from "#services/mappers";
import {
  mapLogin,
  mapUser,
  toLoginPayload,
  toProfilePayload,
  toRolesPayload,
  toStaffPayload,
} from "./mappers.js";

const userPath = (id, action = "") => `/users/${encodeURIComponent(id)}/${action}`;

/* ---------------- Session ---------------- */

// -> { user: User, message }
export const login = async (credentials) =>
  mapLogin(
    await apiClient("/users/login/", {
      method: "POST",
      json: toLoginPayload(credentials),
      skipAuthHandler: true,
    })
  );

// Always succeeds server-side, even with a stale cookie.
export const logout = async () => {
  await apiClient("/users/logout/", { method: "POST", skipAuthHandler: true });
};

// The signed-in user. A 401 here just means "nobody is signed in".
export const getAuthenticatedUser = async () =>
  mapUser(await apiClient("/users/me/", { skipAuthHandler: true }));

/* ---------------- Users ---------------- */

// params: { role, status } (both optional). Users with the user_administrator
// role are never returned.
export const listUsers = async (params = {}) => {
  const { role, status } = params;
  return unwrapList(await apiClient("/users/", { query: { role, status } })).map(mapUser);
};

export const getUser = async (id) => mapUser(await apiClient(userPath(id)));

// profile: { firstName, middleInitial, lastName, phone }, all optional.
// Email and status are not editable here (the API ignores them).
export const updateUser = async (id, profile) =>
  mapUser(
    await apiClient(userPath(id, "edit/"), {
      method: "PATCH",
      json: toProfilePayload(profile),
    })
  );

// Replaces the user's roles (user_administrator only).
export const updateRole = async (id, roles) =>
  mapUser(
    await apiClient(userPath(id, "role/"), {
      method: "PATCH",
      json: toRolesPayload(roles),
    })
  );

// Soft delete: the user becomes `inactive` and loses all sessions.
export const deleteUser = async (id) => {
  await apiClient(userPath(id, "delete/"), { method: "DELETE" });
};

// data: { email, password, firstName, middleInitial, lastName, phone }
export const createStaffAccount = async (data) =>
  mapUser(
    await apiClient("/users/staff/", {
      method: "POST",
      json: toStaffPayload(data),
    })
  );
