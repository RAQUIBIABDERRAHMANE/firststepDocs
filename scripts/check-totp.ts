import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { generateSync, verifySync } from "otplib";

/**
 * Diagnoses TOTP login failures — read-only.
 *
 *   npm run auth:2fa-check -- <email> [code]
 *
 * Shows the current step, codes for the tolerance window, whether they pass
 * the app's verifier, and recent login attempts. It never prints the secret.
 */

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error("Usage: npm run auth:2fa-check -- <email> [code]");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: {
        id: true,
        email: true,
        twoFactorEnabled: true,
        twoFactorSecret: true,
      },
    });

    if (!user) {
      console.error(`No user with email ${email}`);
      process.exit(1);
    }

    console.log("user          :", user.email);
    console.log("2FA enabled   :", user.twoFactorEnabled);

    if (!user.twoFactorSecret) {
      console.log("2FA secret    : none stored");
      return;
    }

    const secret = user.twoFactorSecret;
    const nowSec = Math.floor(Date.now() / 1000);
    const step = 30;

    console.log("secret format :", {
      length: secret.length,
      base32: /^[A-Z2-7]+=*$/.test(secret),
      whitespace: /\s/.test(secret),
      lowercase: secret !== secret.toUpperCase(),
    });
    console.log("local clock   :", new Date().toISOString());
    console.log(
      "current step  :",
      Math.floor(nowSec / step),
      `(changes in ${step - (nowSec % step)}s)`
    );

    for (const offset of [-30, 0, 30]) {
      const epoch = nowSec + offset;
      const code = generateSync({ secret, epoch });
      const relaxed = verifySync({ token: code, secret, epochTolerance: 30 });
      const strict = verifySync({ token: code, secret, epochTolerance: 0 });
      console.log(
        `offset ${String(offset).padStart(3)}s  code ${code}  app(=30s) ${
          relaxed.valid ? "PASS" : "fail"
        }  strict(=0s) ${strict.valid ? "PASS" : "fail"}`
      );
    }

    const typed = process.argv[3];
    if (typed) {
      const clean = typed.replace(/\D+/g, "");
      const result = verifySync({ token: clean, secret, epochTolerance: 30 });
      console.log("\ntyped code    :", clean);
      console.log(
        "verdict       :",
        result.valid ? "VALID" : "INVALID",
        JSON.stringify(result)
      );
    }

    const recent = await prisma.loginHistory.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { createdAt: true, success: true, reason: true },
    });
    console.log("\nrecent logins:");
    for (const row of recent) {
      console.log(
        `  ${row.createdAt.toISOString()}  ${row.success ? "OK  " : "FAIL"}  ${row.reason ?? ""}`
      );
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main();
