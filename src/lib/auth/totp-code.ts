/**
 * TOTP code helpers shared by the browser and the server.
 *
 * Authenticator apps and mobile keyboards emit localised digits: Arabic-Indic
 * (٠–٩) on an Arabic locale, Extended Arabic-Indic (۰–۹) on Persian/Urdu,
 * fullwidth (０–９) on Japanese/Chinese IMEs. `.replace(/\D+/g, "")` deletes all
 * of them, which is how a correctly typed code reached the server as
 * "0 digits". Every known decimal-digit block is mapped to ASCII instead.
 *
 * Kept free of Node-only imports so client components can use it too.
 */

/** Zero code point of every Unicode decimal-digit block we may receive. */
const DIGIT_ZEROS = [
  0x30, // ASCII 0-9
  0x0660, // Arabic-Indic ٠-٩
  0x06f0, // Extended Arabic-Indic ۰-۹ (Persian, Urdu)
  0x0966, // Devanagari
  0x09e6, // Bengali
  0x0e50, // Thai
  0xff10, // Fullwidth (also handled by NFKC)
];

function asciiDigit(char: string): string | null {
  const cp = char.codePointAt(0);
  if (cp === undefined) return null;
  for (const zero of DIGIT_ZEROS) {
    if (cp >= zero && cp <= zero + 9) return String(cp - zero);
  }
  return null;
}

/** Converts a TOTP field to ASCII digits, dropping separators. */
export function normalizeTotpCode(input: string): string {
  let out = "";
  for (const char of input.normalize("NFKC")) {
    const digit = asciiDigit(char);
    if (digit !== null) out += digit;
  }
  return out;
}

/** True when the field contains the 6 digits a TOTP needs. */
export function isCompleteTotpCode(input: string): boolean {
  return normalizeTotpCode(input).length === 6;
}
