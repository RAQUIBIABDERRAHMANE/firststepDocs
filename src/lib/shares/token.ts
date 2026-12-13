import { randomBytes } from "crypto";

export const SHARE_SCOPES = [
  "DOCUMENT",
  "INVOICE",
  "DECLARATION",
  "PARTY_STATEMENT",
] as const;
export type ShareScope = (typeof SHARE_SCOPES)[number];

export const DEFAULT_SHARE_DAYS = 7;
export const MAX_SHARE_DAYS = 90;

export function isShareScope(value: string): value is ShareScope {
  return (SHARE_SCOPES as readonly string[]).includes(value);
}

/** 32 random bytes, URL-safe: 256 bits of entropy, no padding characters. */
export function generateShareToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Expiry from a requested number of days. `null`/`undefined` means "never".
 * Values are clamped so a request cannot mint an eternal link by accident.
 */
export function resolveShareExpiry(
  days: number | null | undefined,
  now: Date = new Date()
): Date | null {
  if (days === null || days === undefined) return null;
  const safeDays = Math.min(MAX_SHARE_DAYS, Math.max(1, Math.floor(days)));
  return new Date(now.getTime() + safeDays * 24 * 60 * 60 * 1000);
}

export interface ShareLinkState {
  revokedAt: Date | null;
  expiresAt: Date | null;
}

export function isShareActive(link: ShareLinkState, now: Date = new Date()): boolean {
  if (link.revokedAt) return false;
  if (link.expiresAt && link.expiresAt.getTime() <= now.getTime()) return false;
  return true;
}
