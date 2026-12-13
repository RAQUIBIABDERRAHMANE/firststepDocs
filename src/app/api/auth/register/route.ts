import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { hashPassword } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { DEFAULT_DOCUMENT_CATEGORIES } from "@/lib/auth/session";
import { logActivity } from "@/services/activity-log";

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  companyName: z.string().min(2).max(150).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    const rl = checkRateLimit(`register:${ip}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429 }
      );
    }

    // Setup state is decided by real workspaces, not by "any row exists".
    // A seeded demo company (isDemo=true) must never be able to lock the
    // actual owner out of first-run registration.
    const realWorkspaceCount = await prisma.company.count({
      where: { isDemo: false },
    });
    if (realWorkspaceCount > 0) {
      return NextResponse.json(
        {
          error:
            "Registration is closed. A workspace already exists for this installation.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const passwordHash = await hashPassword(parsed.data.password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: parsed.data.name.trim(),
          email,
          passwordHash,
          role: "OWNER",
          language: "fr",
          currency: "MAD",
          timezone: "Africa/Casablanca",
        },
      });

      const company = await tx.company.create({
        data: {
          name: parsed.data.companyName?.trim() || "My Company",
          country: "Morocco",
          bankCurrency: "MAD",
        },
      });

      await tx.companyMember.create({
        data: {
          companyId: company.id,
          userId: user.id,
          role: "OWNER",
        },
      });

      await tx.documentCategory.createMany({
        data: DEFAULT_DOCUMENT_CATEGORIES.map((cat) => ({
          companyId: company.id,
          name: cat.name,
          slug: cat.slug,
          color: cat.color,
          isDefault: true,
          sortOrder: cat.sortOrder,
        })),
      });

      return { user, company };
    });

    await logActivity({
      userId: result.user.id,
      companyId: result.company.id,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: result.user.id,
      summary: `Initial owner account created for ${result.user.email}`,
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    // Demo workspaces are seeded flag-only and must not count as a completed setup.
    const realWorkspaceCount = await prisma.company.count({
      where: { isDemo: false },
    });
    return NextResponse.json({ setupRequired: realWorkspaceCount === 0 });
  } catch {
    return NextResponse.json({ setupRequired: false });
  }
}
