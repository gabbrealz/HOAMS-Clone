import { apiClient } from "#services/api-client";
import { unwrapList, unwrapPage } from "#services/mappers";
import { mapProperty, mapStreet, toPropertyPayload } from "./mappers.js";

const propertyPath = (id) => `/properties/${encodeURIComponent(id)}/`;

// The API caps page_size at 200.
const MAX_PAGE_SIZE = 200;

/* ---------------- Staff (administrative staff, board members) ---------------- */

// -> Page of Property ({ items, count, hasNext, hasPrevious }), ordered by street, then house number.
// The server defaults to 50 per page. For tables.
export const listProperties = async ({ page, pageSize } = {}) =>
  unwrapPage(
    await apiClient("/properties/", { query: { page, page_size: pageSize } }),
    mapProperty
  );

// -> Property[], every page fetched. For pickers and client-side search.
export const listAllProperties = async () => {
  const properties = [];
  for (let page = 1; ; page += 1) {
    const result = await listProperties({ page, pageSize: MAX_PAGE_SIZE });
    properties.push(...result.items);
    if (!result.hasNext) return properties;
  }
};

// -> Street[] ({ id, name }), by name. The community's fixed list, for the street choice
// on the property form. Not paginated.
export const listStreets = async () =>
  unwrapList(await apiClient("/properties/streets/")).map(mapStreet);

// values: { houseNumber, streetId, ownerId?, occupancyStatus? }
// `streetId` comes from listStreets(); `ownerId` is a Resident id. The same house number
// can exist twice on a street, so duplicates are not rejected. The response carries only
// `address`: houseNumber and streetId are never returned.
export const createProperty = async (values) =>
  mapProperty(
    await apiClient("/properties/", {
      method: "POST",
      json: toPropertyPayload(values),
    })
  );

// changes: any subset of the create values. `ownerId: null` removes the owner.
export const updateProperty = async (id, changes) =>
  mapProperty(
    await apiClient(propertyPath(id), {
      method: "PATCH",
      json: toPropertyPayload(changes),
    })
  );

// Rejects with property_conflict (409) while the property has an owner, residents
// or a pending application. Remove the owner first with updateProperty(id, { ownerId: null }).
export const deleteProperty = async (id) => {
  await apiClient(propertyPath(id), { method: "DELETE" });
};

/* ---------------- Staff, or the resident who owns it ---------------- */

// Anyone else gets not_found (404), the same as for a missing id.
export const getProperty = async (id) => mapProperty(await apiClient(propertyPath(id)));
