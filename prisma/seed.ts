import "dotenv/config";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { hashPassword } from "../src/lib/auth/password";
import { DEFAULT_DOCUMENT_CATEGORIES } from "../src/lib/auth/session";

/**
 * Optional development demo data.
 *
 * This script is opt-in on purpose. It used to create an OWNER account with the
 * password published in the repository, which meant that running `db:seed` on a
 * fresh production database both exposed an owner login and locked the real
 * owner out of registration (setup detection keys off "no users yet").
 *
 * Rules now:
 *  - never runs when NODE_ENV=production
 *  - never runs unless SEED_DEMO=1
 *  - never runs against a database that already holds a real workspace
 *  - the demo password comes from SEED_DEMO_PASSWORD or is generated once and printed
 */

const DEMO_EMAIL = "demo@atlas-horizon.ma";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

function stop(message: string): never {
  console.error(`\n[seed] ${message}\n`);
  process.exit(1);
}

function resolveDemoPassword(): { password: string; generated: boolean } {
  const fromEnv = process.env.SEED_DEMO_PASSWORD;
  if (fromEnv) {
    if (fromEnv.length < 8) {
      stop("SEED_DEMO_PASSWORD must be at least 8 characters long.");
    }
    return { password: fromEnv, generated: false };
  }
  return { password: crypto.randomBytes(12).toString("base64url"), generated: true };
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    stop(
      "Refusing to seed demo data while NODE_ENV=production. " +
        "Demo data is for local development only."
    );
  }

  if (process.env.SEED_DEMO !== "1") {
    console.log(
      "[seed] Skipped. Set SEED_DEMO=1 to create the optional demo workspace."
    );
    return;
  }

  const existingDemo = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existingDemo) {
    console.log("[seed] Demo user already exists. Nothing to do.");
    return;
  }

  const realCompanies = await prisma.company.count({ where: { isDemo: false } });
  if (realCompanies > 0) {
    stop(
      "Refusing to seed: this database already contains a real (non-demo) workspace. " +
        "Demo data would be indistinguishable from yours in exports and reports."
    );
  }

  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    stop(
      "Refusing to seed: this database already contains user accounts. " +
        "Use a fresh database for the demo workspace."
    );
  }

  const { password, generated } = resolveDemoPassword();
  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      name: "Karim El Mansouri (Demo)",
      email: DEMO_EMAIL,
      passwordHash,
      role: "OWNER",
      language: "fr",
      currency: "MAD",
      timezone: "Africa/Casablanca",
    },
  });

  const company = await prisma.company.create({
    data: {
      name: "Atlas Horizon SARL [DEMO]",
      tradeName: "Atlas Horizon",
      legalForm: "SARL",
      activity: "Conseil et services numériques",
      status: "Active",
      isDemo: true,
      country: "Morocco",
      region: "Casablanca-Settat",
      city: "Casablanca",
      address: "120 Boulevard d'Anfa",
      postalCode: "20000",
      ownerName: "Karim El Mansouri",
      ice: "001234567000089",
      taxIdentifier: "45678912",
      professionalTaxNumber: "34567890",
      registrationNumber: "RC-451234",
      registrationStatus: "Immatriculée",
      cnssNumber: "9876543",
      cnssStatus: "Affiliée",
      email: "contact@atlas-horizon.ma",
      phone: "+212 522 00 00 00",
      bankCurrency: "MAD",
    },
  });

  await prisma.companyMember.create({
    data: { companyId: company.id, userId: user.id, role: "OWNER" },
  });

  await prisma.documentCategory.createMany({
    data: DEFAULT_DOCUMENT_CATEGORIES.map((cat) => ({
      companyId: company.id,
      name: cat.name,
      slug: cat.slug,
      color: cat.color,
      isDefault: true,
      sortOrder: cat.sortOrder,
    })),
  });

  const dec = await prisma.declaration.create({
    data: {
      companyId: company.id,
      title: "[DEMO] Déclaration TVA T1 2026",
      type: "TVA",
      year: 2026,
      period: "T1",
      reference: "TVA-2026-Q1",
      declaredAmount: 18500,
      paidAmount: 18500,
      currency: "MAD",
      status: "PAID",
      declarationDate: new Date("2026-04-15"),
      dueDate: new Date("2026-04-20"),
    },
  });

  await prisma.payment.createMany({
    data: [
      {
        companyId: company.id,
        reference: "DEMO-PAY-001",
        title: "[DEMO] Règlement TVA T1 2026",
        category: "Fiscalité",
        amount: 18500,
        currency: "MAD",
        paymentDate: new Date("2026-04-18"),
        paymentMethod: "ONLINE_PAYMENT",
        status: "PAID",
        declarationId: dec.id,
      },
      {
        companyId: company.id,
        reference: "DEMO-PAY-002",
        title: "[DEMO] Cotisation CNSS Mars 2026",
        category: "CNSS",
        amount: 4200,
        currency: "MAD",
        paymentDate: new Date("2026-04-08"),
        paymentMethod: "BANK_TRANSFER",
        status: "PAID",
      },
    ],
  });

  await prisma.administrativeRequest.create({
    data: {
      companyId: company.id,
      reference: "DEMO-ADM-01",
      title: "[DEMO] Attestation de régularité fiscale",
      type: "Attestation fiscale",
      requestDate: new Date("2026-03-10"),
      decisionDate: new Date("2026-03-14"),
      status: "ACCEPTED",
    },
  });

  await prisma.reminder.create({
    data: {
      companyId: company.id,
      title: "[DEMO] Déclaration TVA T4 2026",
      category: "TAX_DECLARATION",
      dueDate: new Date("2027-01-20"),
      priority: "HIGH",
      status: "PENDING",
      notificationSettings: { intervals: [30, 15, 7, 3, 0] },
    },
  });

  console.log(`
[seed] Demo workspace created (flagged isDemo=true).

  email:    ${DEMO_EMAIL}
  password: ${password}${generated ? "\n            ^ generated once - copy it now, it is not stored anywhere" : "\n            (from SEED_DEMO_PASSWORD)"}

  Demo data is development-only and must never be presented as real
  company identifiers.
`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
