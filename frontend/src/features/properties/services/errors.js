// Error codes only the properties endpoints send. Branch on these, never on the message.
export const PROPERTY_ERROR_CODES = Object.freeze({
  // 409: deleting a property that still has an owner, residents or a pending application
  CONFLICT: "property_conflict",
});
