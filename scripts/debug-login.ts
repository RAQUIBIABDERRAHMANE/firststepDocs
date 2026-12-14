import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { verifyPassword } from "../src/lib/auth/password";

/**
 * Server-side login diagnostic (run inside the container or on the host).
 *
 *   npx tsx scripts/debug-login.ts <email> <password>
 *
 * Prints, in order, everything the credentials provider checks: does the user
 * exist, does the password verify, is 2FA required. It never prints hashes.
 */

async function main() {
  const [emailArg, password] = process.argv.slice(2);
  if (!emailArg || !password) {
    console.error("Usage: npx tsx scripts/debug-login.ts <email> <password>");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const email = emailArg.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });

    console.log("database    :", (process.env.DATABASE_URL ?? "").replace(/:\/\/[^@]*@/, "://***@"));
    console.log("user exists :", Boolean(user));
    if (!user) {
      const similar = await prisma.user.findMany({
        select: { email: true },
        take: 10,
      });
      console.log("users in db :", similar.map((u) => u.email).join(", ") || "(none)");
      console.log("\nNo such account in THIS database. If the web app works and");
      console.log("the container does not, they are pointing at different databases.");
      return;
    }

    const passwordOk = await verifyPassword(password, user.passwordHash);
    console.log("password ok :", passwordOk);
    console.log("2FA enabled :", user.twoFactorEnabled);
    console.log("hash prefix :", user.passwordHash.slice(0, 7), "(bcrypt cost 12 = $2b$12$…)");

    const recent = await prisma.loginHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { createdAt: true, success: true, reason: true },
    });
    console.log("\nrecent logins in this database:");
    for (const row of recent) {
      console.log(
        `  ${row.createdAt.toISOString()}  ${row.success ? "OK  " : "FAIL"}  ${row.reason ?? ""}`
      );
    }
    if (recent.length === 0) {
      console.log("  (none — the failed attempts you see in docker logs were not");
      console.log("   written here, which again points at a different database)");
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main();
