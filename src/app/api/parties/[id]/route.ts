import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, WRITE_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import { logActivity } from "@/services/activity-log";

const optionalText = (max: number) => z.string().max(max).optional().nullable();

const updateSchema = z.object({
  type: z.enum(["CLIENT", "SUPPLIER", "BOTH"]).optional(),
  name: z.string().min(1).max(200).optional(),
  legalName: optionalText(200),
  ice: optionalText(50),
  taxIdentifier: optionalText(50),
  email: z.string().email().max(200).optional().nullable(),
  phone: optionalText(50),
  address: optionalText(300),
  city: optionalText(100),
  country: z.string().min(1).max(100).optional(),
  notes: optionalText(2000),
  isArchived: z.boolean().optional(),
});

function emptyToNull<T extends Record<string, unknown>>(value: T): T {
  const out: Record<string, unknown> = { ...value };
  for (const key of Object.keys(out)) {
    if (out[key] === "") out[key] = null;
  }
  return out as T;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const existing = await prisma.businessParty.findFirst({
    where: { id, companyId: company.id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }

  const party = await prisma.businessParty.update({
    where: { id },
    data: emptyToNull(parsed.data),
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "UPDATE",
    entityType: "BusinessParty",
    entityId: party.id,
    summary: `Client/fournisseur modifié : ${party.name}`,
  });

  return NextResponse.json({ party });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const { id } = await context.params;
  const party = await prisma.businessParty.findFirst({
    where: { id, companyId: company.id },
    select: { id: true, name: true },
  });
  if (!party) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }

  // Hard-delete only when nothing references it; otherwise archive so history
  // (payments, invoices, declarations) keeps its counterparty.
  const [payments, declarations, invoices] = await Promise.all([
    prisma.payment.count({ where: { companyId: company.id, partyId: id } }),
    prisma.declaration.count({ where: { companyId: company.id, partyId: id } }),
    prisma.invoice.count({ where: { companyId: company.id, partyId: id } }),
  ]);
  const referenced = payments + declarations + invoices > 0;

  if (referenced) {
    await prisma.businessParty.update({
      where: { id },
      data: { isArchived: true },
    });
  } else {
    await prisma.$transaction([
      prisma.attachment.deleteMany({
        where: {
          companyId: company.id,
          entityType: "BUSINESS_PARTY",
          entityId: id,
        },
      }),
      prisma.businessParty.delete({ where: { id } }),
    ]);
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: referenced ? "ARCHIVE" : "DELETE",
    entityType: "BusinessParty",
    entityId: id,
    summary: referenced
      ? `Client/fournisseur archivé : ${party.name}`
      : `Client/fournisseur supprimé : ${party.name}`,
  });

  return NextResponse.json({ success: true, archived: referenced });
}
