/* ---------------- Properties mappers ----------------
 * Wire format of /properties/.
 *
 * App models
 *   Property  { id, address, ownerId, ownerName, ownerEmail, occupancyStatus,
 *               occupancyStatusLabel, createdAt, updatedAt }
 *             `address` is the house number and street as one string. The API takes
 *             `houseNumber` and `streetId` on create and edit but never returns them.
 *   Street    { id, name }
 */

import {
  definedOnly,
  optionalId,
  optionalTrimmed,
  registerFieldNames,
  text,
} from "../../../services/mappers.js";

// The property form's inputs are named differently from the API's fields.
registerFieldNames({
  house_number: "houseNumber",
  street: "streetId",
  owner: "ownerId",
  occupancy_status: "occupancyStatus"
});

/* ---------- Response mappers (wire -> app) ---------- */

export const mapProperty = (property) => ({
  id: property.id,
  address: text(property.address),
  ownerId: property.owner ?? null, // Resident id, not the User id
  ownerName: text(property.owner_name),
  ownerEmail: text(property.owner_email),
  occupancyStatus: text(property.occupancy_status).toLowerCase(),
  occupancyStatusLabel: text(property.occupancy_status_display),
  createdAt: text(property.created_at),
  updatedAt: text(property.updated_at),
});

export const mapStreet = (street) => ({
  id: street.id,
  name: text(street.name),
});

/* ---------- Request mappers (app -> wire) ---------- */

// Create and partial update. Keys that are undefined are left out so the server
// keeps the stored value; `ownerId: null` removes the owner. `streetId` is a Street id
// (see listStreets) and `houseNumber` is text ("12", "12-A").
export const toPropertyPayload = ({ houseNumber, streetId, ownerId, occupancyStatus }) =>
  definedOnly({
    house_number: optionalTrimmed(houseNumber),
    street: optionalId(streetId),
    owner: optionalId(ownerId),
    occupancy_status: occupancyStatus,
  });
