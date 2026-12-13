import { describe, expect, it } from "vitest";
import {
  MAX_SHARE_DAYS,
  generateShareToken,
  isShareActive,
  isShareScope,
  resolveShareExpiry,
} from "../src/lib/shares/token";

describe("share tokens", () => {
  it("are URL-safe and long enough to be unguessable", () => {
    const token = generateShareToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBe(43); // 32 bytes → 43 base64url chars
    expect(generateShareToken()).not.toBe(token);
  });

  it("validate scopes strictly", () => {
    expect(isShareScope("DOCUMENT")).toBe(true);
    expect(isShareScope("INVOICE")).toBe(true);
    expect(isShareScope("DECLARATION")).toBe(true);
    expect(isShareScope("COMPANY")).toBe(false);
    expect(isShareScope("")).toBe(false);
  });
});

describe("share expiry", () => {
  const now = new Date("2026-12-13T12:00:00Z");

  it("clamps requested days into the allowed window", () => {
    expect(resolveShareExpiry(0, now)?.toISOString()).toBe(
      new Date("2026-12-14T12:00:00Z").toISOString()
    );
    expect(resolveShareExpiry(500, now)?.toISOString()).toBe(
      new Date(
        now.getTime() + MAX_SHARE_DAYS * 24 * 60 * 60 * 1000
      ).toISOString()
    );
    expect(resolveShareExpiry(7, now)?.toISOString()).toBe(
      "2026-12-20T12:00:00.000Z"
    );
  });

  it("keeps 'never' explicit", () => {
    expect(resolveShareExpiry(null, now)).toBeNull();
    expect(resolveShareExpiry(undefined, now)).toBeNull();
  });
});

describe("share activity", () => {
  const now = new Date("2026-12-13T12:00:00Z");

  it("is active without expiry and inactive once revoked or expired", () => {
    expect(isShareActive({ revokedAt: null, expiresAt: null }, now)).toBe(true);
    expect(
      isShareActive(
        { revokedAt: null, expiresAt: new Date("2026-12-31T00:00:00Z") },
        now
      )
    ).toBe(true);
    expect(
      isShareActive(
        { revokedAt: new Date("2026-12-01T00:00:00Z"), expiresAt: null },
        now
      )
    ).toBe(false);
    expect(
      isShareActive(
        { revokedAt: null, expiresAt: new Date("2026-12-01T00:00:00Z") },
        now
      )
    ).toBe(false);
  });
});
