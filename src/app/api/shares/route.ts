import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import {
  isActiveDocumentOwned,
  isDeclarationOwned,
  isInvoiceOwned,
  isPartyOwned,
} from "@/lib/db/tenancy";
import {
  SHARE_SCOPES,
  generateShareToken,
  resolveShareExpiry,
  type ShareScope,
} from "@/lib/shares/token";
import { logActivity } from "@/services/activity-log";
import { createNotification } from "@/services/notifications/create";

const createSchema = z.object({
  scope: z.enum(SHARE_SCOPES),
  entityId: z.string().min(1),
  label: z.string().max(200).optional().nullable(),
  expiresInDays: z.number().int().min(1).max(90).optional().nullable(),
});

async function isEntityOwned(
  companyId: string,
  scope: ShareScope,
  entityId: string
): Promise<boolean> {
  switch (scope) {
    case "DOCUMENT":
      return isActiveDocumentOwned(companyId, entityId);
    case "INVOICE":
      return isInvoiceOwned(companyId, entityId);
    case "DECLARATION":
      return isDeclarationOwned(companyId, entityId);
    case "PARTY_STATEMENT":
      return isPartyOwned(companyId, entityId);
    default:
      return false;
  }
}

export async function GET() {
  const session = await requireApiAuth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const shares = await prisma.shareLink.findMany({
    where: { companyId: company.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      token: true,
      scope: true,
      entityId: true,
      label: true,
      expiresAt: true,
      revokedAt: true,
      lastAccessedAt: true,
      accessCount: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ shares });
}

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { scope, entityId, label, expiresInDays } = parsed.data;
  if (!(await isEntityOwned(company.id, scope, entityId))) {
    return NextResponse.json({ error: "Invalid entityId" }, { status: 400 });
  }

  const token = generateShareToken();
  const share = await prisma.shareLink.create({
    data: {
      companyId: company.id,
      token,
      scope,
      entityId,
      label: label || null,
      expiresAt: resolveShareExpiry(expiresInDays),
      createdById: session.user.id,
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "CREATE",
    entityType: "ShareLink",
    entityId: share.id,
    summary: `Lien de partage créé (${scope})`,
  });

  await createNotification({
    userId: session.user.id,
    companyId: company.id,
    title: "Lien de partage créé",
    message: `${scope} — ${label || "sans libellé"}`,
    type: "INFO",
    entityType: "ShareLink",
    entityId: share.id,
  });

  const url = `${new URL(req.url).origin}/share/${token}`;
  return NextResponse.json(
    {
      share: {
        id: share.id,
        token: share.token,
        scope: share.scope,
        entityId: share.entityId,
        label: share.label,
        expiresAt: share.expiresAt,
        revokedAt: share.revokedAt,
        lastAccessedAt: share.lastAccessedAt,
        accessCount: share.accessCount,
        createdAt: share.createdAt,
      },
      url,
    },
    { status: 201 }
  );
}
