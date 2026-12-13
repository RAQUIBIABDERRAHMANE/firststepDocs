import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import type { Company, CompanyMember } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/database/prisma";
import type { AppRole } from "@/lib/auth/roles";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  readBearerToken,
  verifyAccessToken,
} from "@/lib/auth/mobile-token";

export type { AppRole } from "@/lib/auth/roles";

export const DEFAULT_DOCUMENT_CATEGORIES = [
  { name: "Legal Documents", slug: "legal-documents", color: "#0066FF", sortOrder: 1 },
  { name: "Company Registration", slug: "company-registration", color: "#0284C7", sortOrder: 2 },
  { name: "Tax Documents", slug: "tax-documents", color: "#06B6D4", sortOrder: 3 },
  { name: "CNSS Documents", slug: "cnss-documents", color: "#0D9488", sortOrder: 4 },
  { name: "Financial Documents", slug: "financial-documents", color: "#10B981", sortOrder: 5 },
  { name: "Invoices", slug: "invoices", color: "#F59E0B", sortOrder: 6 },
  { name: "Contracts", slug: "contracts", color: "#6366F1", sortOrder: 7 },
  { name: "Banking Documents", slug: "banking-documents", color: "#3B82F6", sortOrder: 8 },
  { name: "Identity Documents", slug: "identity-documents", color: "#8B5CF6", sortOrder: 9 },
  { name: "Administrative Documents", slug: "administrative-documents", color: "#64748B", sortOrder: 10 },
  { name: "Other Documents", slug: "other-documents", color: "#94A3B8", sortOrder: 11 },
] as const;

export interface ActiveContext {
  company: Company;
  membership: CompanyMember;
  /** Role for *this* company, read from the membership row, never from the session token. */
  role: AppRole;
}

export async function requireAuth() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session;
}

/**
 * Resolves the caller for an API route.
 *
 * The web app authenticates with the NextAuth session cookie. The mobile app
 * has no cookie, so when `req` is supplied a valid `Authorization: Bearer`
 * mobile access token is accepted as well. The cookie is always tried first,
 * which keeps every existing call site (`requireApiAuth()`) unchanged.
 */
export async function requireApiAuth(req?: Request): Promise<Session | null> {
  const session = await auth();
  if (session?.user?.id) {
    return session;
  }

  if (!req) return null;

  const bearer = readBearerToken(req);
  if (!bearer) return null;

  const claims = await verifyAccessToken(bearer);
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      language: true,
      currency: true,
      timezone: true,
      dateFormat: true,
    },
  });
  if (!user) return null;

  const expires = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      language: user.language,
      currency: user.currency,
      timezone: user.timezone,
      dateFormat: user.dateFormat,
    },
    expires: expires.toISOString(),
  } satisfies Session;
}

async function bootstrapWorkspace(userId: string) {
  return prisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        name: "My Company",
        country: "Morocco",
        bankCurrency: "MAD",
      },
    });

    const membership = await tx.companyMember.create({
      data: {
        companyId: company.id,
        userId,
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

    return { company, membership };
  });
}

/**
 * Resolves the authenticated user's workspace *and* their role in it.
 * The role comes from `CompanyMember`, which is the only source of truth —
 * `session.user.role` is stale for up to the lifetime of the JWT.
 *
 * A workspace is created on first access so a user who registered before the
 * bootstrap step existed still lands somewhere usable.
 */
export async function getActiveContext(userId: string): Promise<ActiveContext> {
  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  if (membership) {
    return {
      company: membership.company,
      membership,
      role: membership.role as AppRole,
    };
  }

  const bootstrapped = await bootstrapWorkspace(userId).catch(async (error) => {
    // @@unique([userId]) means a concurrent first-load can lose the race. In
    // that case the winner's workspace already exists — read it instead of
    // surfacing a 500.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const existing = await prisma.companyMember.findFirst({
        where: { userId },
        include: { company: true },
      });
      if (existing) {
        return { company: existing.company, membership: existing };
      }
    }
    throw error;
  });
  return {
    company: bootstrapped.company,
    membership: bootstrapped.membership,
    role: bootstrapped.membership.role as AppRole,
  };
}

/**
 * Read-only convenience wrapper for handlers that do not need the role.
 * Mutating handlers must use `guard()` from `lib/auth/authorize` instead.
 */
export async function getActiveCompany(userId: string): Promise<Company> {
  return (await getActiveContext(userId)).company;
}
