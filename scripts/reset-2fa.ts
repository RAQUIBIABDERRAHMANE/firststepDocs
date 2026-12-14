import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { generateSync } from "otplib";

/**
 * 2FA recovery — for when the authenticator entry no longer matches the
 * stored secret (the account is otherwise locked out at the TOTP step).
 *
 *   npm run auth:reset-2fa -- <email>          # disable 2FA
 *   npm run auth:reset-2fa -- <email> --show   # print the otpauth URI first
 *
 * `--show` prints the exact otpauth:// URI the server verifies, so you can
 * compare it with the authenticator entry before resetting. Treat the output
 * as a secret.
 */

async function main() {
  const email = process.argv[2];
  const show = process.argv.includes("--show");

  if (!email) {
    console.error("Usage: npm run auth:reset-2fa -- <email> [--show]");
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

    console.log("user        :", user.email);
    console.log("2FA enabled :", user.twoFactorEnabled);

    if (!user.twoFactorSecret) {
      console.log("Nothing to reset: no secret stored.");
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    console.log("valid now   :", generateSync({ secret: user.twoFactorSecret }));
    console.log(
      "valid +/-   :",
      generateSync({ secret: user.twoFactorSecret, epoch: nowSec - 30 }),
      generateSync({ secret: user.twoFactorSecret, epoch: nowSec + 30 })
    );

    if (show) {
      console.log("\notpauth URI (secret — do not share):");
      console.log(
        `otpauth://totp/Company%20Hub:${encodeURIComponent(user.email)}?secret=${user.twoFactorSecret}&issuer=Company%20Hub`
      );
      console.log(
        "\nIf your authenticator entry's secret differs from this one, that is the lockout: delete it and re-enrol after reset.\n"
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false, twoFactorSecret: null },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "TWO_FACTOR_RESET",
        entityType: "User",
        entityId: user.id,
        summary: "Authentification à deux facteurs réinitialisée (CLI)",
      },
    });

    console.log("2FA disabled. Sign in with email + password, then re-enrol:");
    console.log("  Paramètres → Sécurité → Configurer la 2FA");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main();
