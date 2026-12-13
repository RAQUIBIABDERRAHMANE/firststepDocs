import { NextResponse } from "next/server";
import { requireApiAuth, getActiveContext } from "@/lib/auth/session";
import { prisma } from "@/lib/database/prisma";

/**
 * One call the app makes on boot: who am I, which workspace, and what may I do.
 * The role is read from CompanyMember (authoritative), never from the token.
 */
export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ctx = await getActiveContext(session.user.id);
  const security = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { twoFactorEnabled: true },
  });

  return NextResponse.json({
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      language: session.user.language,
      currency: session.user.currency,
      timezone: session.user.timezone,
      dateFormat: session.user.dateFormat,
      twoFactorEnabled: security?.twoFactorEnabled ?? false,
    },
    company: {
      id: ctx.company.id,
      name: ctx.company.name,
      status: ctx.company.status,
      logo: ctx.company.logo,
      bankCurrency: ctx.company.bankCurrency,
    },
    role: ctx.role,
  });
}
