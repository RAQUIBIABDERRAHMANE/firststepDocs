import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { rotateMobileSession } from "@/lib/auth/mobile-session";

const refreshSchema = z.object({
  refreshToken: z.string().min(16).max(512),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = refreshSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid refresh token", code: "INVALID_REFRESH" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const rl = checkRateLimit(`mobile-refresh:${ip}`, 60, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many refresh attempts", code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const result = await rotateMobileSession(parsed.data.refreshToken);

  if (!result.ok) {
    // A replayed revoked token means the family was already revoked; both cases
    // end in a full re-login on the device, so the client treats them alike.
    return NextResponse.json(
      {
        error: "Refresh token is no longer valid",
        code: result.reason === "reuse" ? "TOKEN_REUSE" : "INVALID_REFRESH",
      },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ...result.tokens,
    tokenType: "Bearer",
  });
}
