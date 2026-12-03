// Password rules from the API: 8-64 characters with at least one uppercase
// letter, one lowercase letter and one number. Look-alike characters
// (I, l, O, 0, 1) are left out so the password is easy to read out loud.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%";
const ALL = UPPER + LOWER + DIGITS + SYMBOLS;

const randomInt = (max) => crypto.getRandomValues(new Uint32Array(1))[0] % max;
const pick = (characters) => characters[randomInt(characters.length)];

export const generatePassword = (length = 12) => {
  const size = Math.min(Math.max(length, 8), 64);

  // One of each required kind, the rest from everything, then shuffled.
  const characters = [
    pick(UPPER),
    pick(LOWER),
    pick(DIGITS),
    ...Array.from({ length: size - 3 }, () => pick(ALL)),
  ];

  for (let i = characters.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [characters[i], characters[j]] = [characters[j], characters[i]];
  }

  return characters.join("");
};
