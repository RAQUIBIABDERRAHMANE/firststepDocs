import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import {
  hashPassword,
  verifyPassword,
  generateTotpSecret,
  buildTotpUri,
  generateTotpQrDataUrl,
  verifyTotpToken,
} from "@/lib/auth/password";
import { logActivity } from "@/services/activity-log";
import { revokeAllForUser } from "@/lib/auth/mobile-session";

const preferencesSchema = z.object({
  action: z.literal("update_preferences"),
  name: z.string().min(2).max(100),
  language: z.enum(["fr", "en", "ar"]),
  dateFormat: z.enum(["dd/MM/yyyy", "yyyy-MM-dd", "MM/dd/yyyy"]),
  currency: z.string().min(3).max(10),
  timezone: z.string().min(2).max(80),
});

const passwordSchema = z.object({
  action: z.literal("change_password"),
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const totpSetupSchema = z.object({
  action: z.literal("setup_2fa"),
});

const totpEnableSchema = z.object({
  action: z.literal("enable_2fa"),
  secret: z.string().min(10),
  code: z.string().min(6).max(8),
});

const totpDisableSchema = z.object({
  action: z.literal("disable_2fa"),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.action === "update_preferences") {
    const parsed = preferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
    }
    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: parsed.data.name.trim(),
        language: parsed.data.language,
        dateFormat: parsed.data.dateFormat,
        currency: parsed.data.currency,
        timezone: parsed.data.timezone,
      },
      select: {
        id: true,
        name: true,
        language: true,
        dateFormat: true,
        currency: true,
        timezone: true,
      },
    });
    return NextResponse.json({ user: updated });
  }

  if (body.action === "change_password") {
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid password input" }, { status: 400 });
    }
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Mot de passe actuel incorrect" }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // A changed password invalidates every mobile refresh session: a lost
    // device must not stay signed in after the credential is rotated.
    await revokeAllForUser(user.id);

    await logActivity({
      userId: user.id,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: user.id,
      summary: "Mot de passe modifié",
    });

    return NextResponse.json({ success: true });
  }

  if (body.action === "setup_2fa") {
    const parsed = totpSetupSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
    const secret = generateTotpSecret();
    const uri = buildTotpUri(session.user.email ?? "user@company-hub.local", secret);
    const qrDataUrl = await generateTotpQrDataUrl(uri);
    return NextResponse.json({ secret, qrDataUrl });
  }

  if (body.action === "enable_2fa") {
    const parsed = totpEnableSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid code" }, { status: 400 });

    const valid = verifyTotpToken(parsed.data.code, parsed.data.secret);
    if (!valid) {
      return NextResponse.json({ error: "Code TOTP invalide" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        twoFactorEnabled: true,
        twoFactorSecret: parsed.data.secret,
      },
    });

    await logActivity({
      userId: session.user.id,
      action: "TWO_FACTOR_ENABLED",
      entityType: "User",
      entityId: session.user.id,
      summary: "Authentification à deux facteurs (2FA) activée",
    });

    return NextResponse.json({ success: true });
  }

  if (body.action === "disable_2fa") {
    const parsed = totpDisableSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Mot de passe incorrect" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    });

    await logActivity({
      userId: user.id,
      action: "TWO_FACTOR_DISABLED",
      entityType: "User",
      entityId: user.id,
      summary: "Authentification à deux facteurs (2FA) désactivée",
    });

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
