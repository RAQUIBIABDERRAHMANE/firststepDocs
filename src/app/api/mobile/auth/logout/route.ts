import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth/session";
import { revokeMobileSession } from "@/lib/auth/mobile-session";

const logoutSchema = z.object({
  refreshToken: z.string().min(16).max(512),
});

/**
 * Revokes the presented refresh session. Requires a valid access token so a
 * stranger who learns a refresh token alone cannot burn it (they still cannot
 * use it — every attempt is rate-limited and reuse-revokes — but this keeps the
 * endpoint's authorization honest).
 */
export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = logoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid refresh token" }, { status: 400 });
  }

  await revokeMobileSession(parsed.data.refreshToken);
  return NextResponse.json({ success: true });
}
