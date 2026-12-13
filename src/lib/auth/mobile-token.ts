import { createHash, randomBytes } from "crypto";
import { jwtVerify, SignJWT } from "jose";

/**
 * Mobile credential primitives.
 *
 * Deliberately free of database and framework imports so the rotation policy
 * and token format can be unit tested. Persistence lives in `mobile-session.ts`.
 *
 * Two credential kinds:
 *  - access token  — stateless HS256 JWT, 30 minutes, sent as `Authorization:
 *                    Bearer`. Carries the user id only; the role is always
 *                    re-read from CompanyMember by `guard()`.
 *  - refresh token — 48 random bytes, opaque, single-use. Only its SHA-256 is
 *                    stored, so a database dump cannot be replayed.
 */

export const ACCESS_TOKEN_TTL_SECONDS = 30 * 60; // 30 minutes
export const REFRESH_TOKEN_TTL_DAYS = 60;
export const ACCESS_TOKEN_TYPE = "mobile-access";

const JWT_ALG = "HS256";

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export function refreshExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export function accessExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000);
}

/** Same secret NextAuth uses, unless a dedicated one is configured. */
export function getMobileJwtSecret(): Uint8Array {
  const secret = process.env.MOBILE_JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("MOBILE_JWT_SECRET or AUTH_SECRET must be set");
  }
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(
  userId: string,
  now: Date = new Date()
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const token = await new SignJWT({ typ: ACCESS_TOKEN_TYPE })
    .setProtectedHeader({ alg: JWT_ALG, typ: "JWT" })
    .setSubject(userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ACCESS_TOKEN_TTL_SECONDS)
    .sign(getMobileJwtSecret());

  return { token, expiresAt: accessExpiry(now) };
}

export interface AccessClaims {
  userId: string;
}

/** Returns the subject for a valid mobile access token, otherwise null. */
export async function verifyAccessToken(
  token: string
): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getMobileJwtSecret(), {
      algorithms: [JWT_ALG],
    });
    if (payload.typ !== ACCESS_TOKEN_TYPE) return null;
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

/** Extracts a bearer token from an Authorization header, or null. */
export function readBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}

export interface RefreshState {
  expiresAt: Date;
  revokedAt: Date | null;
}

/** A refresh session is usable while unrevoked and unexpired. */
export function isRefreshUsable(
  state: RefreshState,
  now: Date = new Date()
): boolean {
  if (state.revokedAt) return false;
  return state.expiresAt.getTime() > now.getTime();
}
