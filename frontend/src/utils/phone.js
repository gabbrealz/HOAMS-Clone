export const toPhoneDigits = (value) => String(value ?? "").replace(/\D/g, "");

const group = (digits) => [digits.slice(0, 4), digits.slice(4, 7), digits.slice(7, 11)].filter(Boolean).join(" ");

// For inputs: formats while typing, capped at 11 digits.
export const formatPhoneInput = (value) => group(toPhoneDigits(value).slice(0, 11));

// For display: groups a complete number, anything else is shown as received.
export const formatPhone = (value) => {
  const digits = toPhoneDigits(value);
  return digits.length === 11 ? group(digits) : String(value ?? "").trim();
};
