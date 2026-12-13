import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { runReminderFanout } from "@/services/reminders/fanout";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled reminder fan-out endpoint.
 *
 * Authenticated with a shared secret header, compared in constant time. Both
 * verbs run the job because schedulers disagree: Vercel Cron sends GET with
 * `Authorization: Bearer $CRON_SECRET`, most others can POST.
 */

function authorized(req: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;

  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return false;

  const a = Buffer.from(match[1].trim());
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runReminderFanout());
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await runReminderFanout());
}
