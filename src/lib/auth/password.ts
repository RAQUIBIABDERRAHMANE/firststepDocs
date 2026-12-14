import bcrypt from "bcryptjs";
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateTotpSecret(): string {
  return generateSecret();
}

export function buildTotpUri(email: string, secret: string): string {
  return generateURI({
    issuer: "Company Hub",
    label: email,
    secret,
  });
}

export async function generateTotpQrDataUrl(uri: string): Promise<string> {
  return QRCode.toDataURL(uri, {
    width: 220,
    margin: 2,
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
  });
}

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

/**
 * Converts a TOTP field to exactly six ASCII digits.
 *
 * Authenticator apps and mobile keyboards emit localised digits: Arabic-Indic
 * (٠–٩) on an Arabic locale, Extended Arabic-Indic (۰–۹) on Persian/Urdu,
 * fullwidth (０–９) on Japanese/Chinese IMEs. Stripping non-ASCII digits would
 * delete the whole code ("received 0 digits"), so every known decimal-digit
 * block is mapped to its ASCII value instead.
 */
export function normalizeTotpCode(input: string): string {
  let out = "";
  for (const char of input.normalize("NFKC")) {
    const digit = asciiDigit(char);
    if (digit !== null) out += digit;
  }
  return out;
}

/**
 * Verifies a 6-digit TOTP code.
 *
 * otplib v13 defaults `epochTolerance` to 0, i.e. only the exact 30-second step
 * is accepted. Before v13 the default was one step either side, and phone
 * clocks typically drift a few seconds, so a correct code typed near a step
 * boundary (or on a device 5 s off) was rejected as "invalid". We allow one
 * step of drift in both directions — the same window every mainstream
 * authenticator implementation uses.
 */
export function verifyTotpToken(token: string, secret: string): boolean {
  try {
    const clean = normalizeTotpCode(token);
    if (clean.length !== 6) return false;

    const result = verifySync({
      token: clean,
      secret,
      epochTolerance: 30,
    });
    return typeof result === "boolean" ? result : Boolean(result?.valid);
  } catch {
    return false;
  }
}
