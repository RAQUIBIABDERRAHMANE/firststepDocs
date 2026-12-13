import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { checkStorageWritable } from "@/lib/storage/adapter";

export const dynamic = "force-dynamic";

/**
 * Liveness/readiness probe.
 *
 * Deliberately unauthenticated and deliberately vague: it reports which
 * dependency is broken, never why (no connection strings, no error messages, no
 * storage paths). A failing dependency returns 503 so orchestrators pull the
 * instance out of rotation instead of serving a half-broken app.
 */
export async function GET() {
  const checks = { database: false, storage: false };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.database = true;
  } catch {
    checks.database = false;
  }

  checks.storage = await checkStorageWritable();

  const healthy = checks.database && checks.storage;

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
