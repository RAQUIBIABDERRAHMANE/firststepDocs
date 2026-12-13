import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { verifyPassword, verifyTotpToken } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { createMobileSession } from "@/lib/auth/mobile-session";
import { logActivity } from "@/services/activity-log";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpCode: z.string().optional(),
  deviceName: z.string().max(120).optional(),
  platform: z.enum(["android", "ios"]).optional(),
});

function errorResponse(
  code: string,
  message: string,
  status: number,
  extra?: Record<string, unknown>
) {
  return NextResponse.json({ error: message, code, ...extra }, { status });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Invalid credentials payload", 400);
  }

  const email = parsed.data.email.toLowerCase().trim();

  // Same limits as the web sign-in (src/lib/auth/auth.ts): 10 attempts / 5 min
  // per email, plus a per-IP ceiling so one client cannot spray many accounts.
  const perEmail = checkRateLimit(`mobile-login:${email}`, 10, 5 * 60_000);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const perIp = checkRateLimit(`mobile-login-ip:${ip}`, 30, 5 * 60_000);
  if (!perEmail.allowed || !perIp.allowed) {
    const retryAfter = Math.max(perEmail.retryAfterSeconds, perIp.retryAfterSeconds);
    const res = errorResponse("RATE_LIMITED", "Too many attempts", 429);
    res.headers.set("Retry-After", String(retryAfter));
    return res;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return errorResponse("INVALID_CREDENTIALS", "Invalid email or password", 401);
  }

  const validPassword = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!validPassword) {
    await prisma.loginHistory.create({
      data: { userId: user.id, success: false, reason: "Invalid password (mobile)" },
    });
    return errorResponse("INVALID_CREDENTIALS", "Invalid email or password", 401);
  }

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    const code = parsed.data.totpCode?.trim();
    if (!code) {
      return errorResponse("2FA_REQUIRED", "Two-factor code required", 401);
    }
    if (!verifyTotpToken(code, user.twoFactorSecret)) {
      await prisma.loginHistory.create({
        data: { userId: user.id, success: false, reason: "Invalid 2FA code (mobile)" },
      });
      return errorResponse("INVALID_2FA", "Invalid two-factor code", 401);
    }
  }

  const tokens = await createMobileSession({
    userId: user.id,
    deviceName: parsed.data.deviceName ?? null,
    platform: parsed.data.platform ?? null,
  });

  await prisma.loginHistory.create({ data: { userId: user.id, success: true } });
  await logActivity({
    userId: user.id,
    action: "MOBILE_LOGIN",
    entityType: "User",
    entityId: user.id,
    summary: `Connexion mobile (${parsed.data.platform ?? "unknown"})`,
  });

  return NextResponse.json({
    ...tokens,
    tokenType: "Bearer",
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      language: user.language,
      currency: user.currency,
      timezone: user.timezone,
      dateFormat: user.dateFormat,
    },
  });
}
