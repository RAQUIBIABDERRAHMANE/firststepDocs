import { prisma } from "@/lib/database/prisma";
import {
  generateRefreshToken,
  hashRefreshToken,
  isRefreshUsable,
  refreshExpiry,
  signAccessToken,
} from "./mobile-token";

/**
 * Persistence for mobile refresh sessions.
 *
 * Rotation is single-use: every refresh revokes the presented row and inserts a
 * new one. If a *revoked* token is presented again it can only mean the token
 * leaked and was replayed, so the whole family for that user is revoked.
 */

export interface IssueArgs {
  userId: string;
  deviceName?: string | null;
  platform?: string | null;
  now?: Date;
}

export interface IssuedTokens {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

async function issue(userId: string, args: Omit<IssueArgs, "userId">): Promise<IssuedTokens> {
  const now = args.now ?? new Date();
  const refreshToken = generateRefreshToken();
  const expiresAt = refreshExpiry(now);

  // Housekeeping: drop rows that have been unusable for a week, so the table
  // does not grow with every device rotation.
  const staleBefore = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  await prisma.mobileSession.deleteMany({
    where: {
      userId,
      OR: [
        { expiresAt: { lt: staleBefore } },
        { revokedAt: { lt: staleBefore } },
      ],
    },
  });

  await prisma.mobileSession.create({
    data: {
      userId,
      refreshTokenHash: hashRefreshToken(refreshToken),
      deviceName: args.deviceName ?? null,
      platform: args.platform ?? null,
      expiresAt,
      lastUsedAt: now,
    },
  });

  const access = await signAccessToken(userId, now);
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken,
    refreshTokenExpiresAt: expiresAt.toISOString(),
  };
}

export function createMobileSession(args: IssueArgs): Promise<IssuedTokens> {
  return issue(args.userId, args);
}

export type RotateResult =
  | { ok: true; tokens: IssuedTokens }
  | { ok: false; reason: "invalid" | "reuse" };

/**
 * Exchanges a refresh token for a new pair.
 *
 * The lookup uses the hash, so the raw token is never compared or logged.
 * Presenting a token that exists but is already revoked triggers a full family
 * revocation — the caller should treat it as a hard logout.
 */
export async function rotateMobileSession(
  rawRefreshToken: string,
  now: Date = new Date()
): Promise<RotateResult> {
  const hash = hashRefreshToken(rawRefreshToken);
  const session = await prisma.mobileSession.findUnique({
    where: { refreshTokenHash: hash },
  });

  if (!session) return { ok: false, reason: "invalid" };

  if (session.revokedAt) {
    await revokeAllForUser(session.userId, now);
    return { ok: false, reason: "reuse" };
  }

  if (!isRefreshUsable(session, now)) {
    await prisma.mobileSession.update({
      where: { id: session.id },
      data: { revokedAt: now },
    });
    return { ok: false, reason: "invalid" };
  }

  // Claim the row atomically: only one concurrent refresh may revoke it. A
  // second request that lost the race re-reads a revoked row and is rejected.
  const claimed = await prisma.mobileSession.updateMany({
    where: { id: session.id, revokedAt: null },
    data: { revokedAt: now, lastUsedAt: now },
  });
  if (claimed.count === 0) {
    return { ok: false, reason: "invalid" };
  }

  const tokens = await issue(session.userId, {
    deviceName: session.deviceName,
    platform: session.platform,
    now,
  });
  return { ok: true, tokens };
}

export async function revokeMobileSession(
  rawRefreshToken: string,
  now: Date = new Date()
): Promise<boolean> {
  const result = await prisma.mobileSession.updateMany({
    where: { refreshTokenHash: hashRefreshToken(rawRefreshToken), revokedAt: null },
    data: { revokedAt: now },
  });
  return result.count > 0;
}

export async function revokeAllForUser(
  userId: string,
  now: Date = new Date()
): Promise<void> {
  await prisma.mobileSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: now },
  });
}
