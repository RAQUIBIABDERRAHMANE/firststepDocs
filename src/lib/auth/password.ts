import bcrypt from "bcryptjs";
import { generateSecret, generateURI, verifySync } from "otplib";
import QRCode from "qrcode";
import { normalizeTotpCode } from "./totp-code";

export { normalizeTotpCode } from "./totp-code";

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
