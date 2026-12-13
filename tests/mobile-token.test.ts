import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_DAYS,
  accessExpiry,
  generateRefreshToken,
  hashRefreshToken,
  isRefreshUsable,
  readBearerToken,
  refreshExpiry,
  signAccessToken,
  verifyAccessToken,
} from "@/lib/auth/mobile-token";

const ORIGINAL_SECRET = process.env.MOBILE_JWT_SECRET;
const ORIGINAL_AUTH_SECRET = process.env.AUTH_SECRET;

beforeAll(() => {
  process.env.MOBILE_JWT_SECRET = "test-mobile-secret-with-enough-entropy-0123456789";
});

afterAll(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.MOBILE_JWT_SECRET;
  else process.env.MOBILE_JWT_SECRET = ORIGINAL_SECRET;

  if (ORIGINAL_AUTH_SECRET === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = ORIGINAL_AUTH_SECRET;
});

describe("access tokens", () => {
  it("round-trips the user id", async () => {
    const { token } = await signAccessToken("user_123");
    const claims = await verifyAccessToken(token);
    expect(claims).toEqual({ userId: "user_123" });
  });

  it("sets a 30-minute lifetime", async () => {
    const now = new Date();
    const { token, expiresAt } = await signAccessToken("user_123", now);
    expect(expiresAt.getTime() - now.getTime()).toBe(ACCESS_TOKEN_TTL_SECONDS * 1000);
    expect((await verifyAccessToken(token))?.userId).toBe("user_123");
  });

  it("rejects an expired token", async () => {
    const past = new Date(Date.now() - (ACCESS_TOKEN_TTL_SECONDS + 60) * 1000);
    const { token } = await signAccessToken("user_123", past);
    expect(await verifyAccessToken(token)).toBeNull();
  });

  it("rejects a token signed with another secret", async () => {
    const { token } = await signAccessToken("user_123");
    process.env.MOBILE_JWT_SECRET = "a-different-secret-entirely-0123456789";
    expect(await verifyAccessToken(token)).toBeNull();
    process.env.MOBILE_JWT_SECRET = "test-mobile-secret-with-enough-entropy-0123456789";
  });

  it("rejects garbage and empty input", async () => {
    expect(await verifyAccessToken("not-a-jwt")).toBeNull();
    expect(await verifyAccessToken("")).toBeNull();
  });
});

describe("refresh tokens", () => {
  it("generates opaque, unique, URL-safe values", () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(60);
  });

  it("hashes deterministically and never stores the raw value", () => {
    const raw = generateRefreshToken();
    expect(hashRefreshToken(raw)).toBe(hashRefreshToken(raw));
    expect(hashRefreshToken(raw)).toHaveLength(64); // sha256 hex
    expect(hashRefreshToken(raw)).not.toContain(raw);
    expect(hashRefreshToken(raw)).not.toBe(hashRefreshToken(generateRefreshToken()));
  });

  it("expires after the configured number of days", () => {
    const now = new Date("2026-12-13T00:00:00Z");
    const expires = refreshExpiry(now);
    expect(expires.getTime() - now.getTime()).toBe(
      REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );
  });
});

describe("refresh usability", () => {
  const now = new Date("2026-12-13T00:00:00Z");

  it("accepts an unrevoked, unexpired session", () => {
    expect(
      isRefreshUsable({ expiresAt: new Date(now.getTime() + 1000), revokedAt: null }, now)
    ).toBe(true);
  });

  it("rejects a revoked session", () => {
    expect(
      isRefreshUsable(
        { expiresAt: new Date(now.getTime() + 1000), revokedAt: new Date(now.getTime() - 1) },
        now
      )
    ).toBe(false);
  });

  it("rejects an expired session", () => {
    expect(
      isRefreshUsable({ expiresAt: new Date(now.getTime() - 1), revokedAt: null }, now)
    ).toBe(false);
  });
});

describe("authorization header parsing", () => {
  const withHeader = (value?: string) =>
    new Request("http://localhost/api", value ? { headers: { authorization: value } } : undefined);

  it("extracts a bearer token, case-insensitively", () => {
    expect(readBearerToken(withHeader("Bearer abc.def.ghi"))).toBe("abc.def.ghi");
    expect(readBearerToken(withHeader("bearer   abc.def.ghi  "))).toBe("abc.def.ghi");
  });

  it("returns null when absent or malformed", () => {
    expect(readBearerToken(withHeader())).toBeNull();
    expect(readBearerToken(withHeader("Basic abc"))).toBeNull();
    expect(readBearerToken(withHeader("Bearer"))).toBeNull();
  });
});

describe("access expiry helper", () => {
  it("adds exactly the TTL", () => {
    const now = new Date("2026-12-13T00:00:00Z");
    expect(accessExpiry(now).getTime() - now.getTime()).toBe(
      ACCESS_TOKEN_TTL_SECONDS * 1000
    );
  });
});
