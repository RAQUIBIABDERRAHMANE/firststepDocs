import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";

const deviceSchema = z.object({
  token: z.string().min(10).max(4096),
  platform: z.enum(["android", "ios"]),
  deviceName: z.string().max(120).optional().nullable(),
});

const deleteSchema = z.object({
  token: z.string().min(10).max(4096),
});

/** Registers (or refreshes) the FCM token for this device. */
export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = deviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid device payload" }, { status: 400 });
  }

  const { token, platform, deviceName } = parsed.data;

  // A token belongs to exactly one user: claiming it on another account (shared
  // tablet, re-install with a new login) must move it, not duplicate it.
  await prisma.deviceToken.upsert({
    where: { token },
    create: {
      token,
      userId: session.user.id,
      platform,
      deviceName: deviceName ?? null,
    },
    update: {
      userId: session.user.id,
      platform,
      deviceName: deviceName ?? null,
      lastSeenAt: new Date(),
    },
  });

  return NextResponse.json({ success: true });
}

/** Unregisters a token on sign-out so a stale device stops receiving push. */
export async function DELETE(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid device payload" }, { status: 400 });
  }

  await prisma.deviceToken.deleteMany({
    where: { token: parsed.data.token, userId: session.user.id },
  });

  return NextResponse.json({ success: true });
}
