import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { parseDateInput } from "@/lib/validation/dates";
import { isPartyOwned } from "@/lib/db/tenancy";
import { logActivity } from "@/services/activity-log";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  type: z.string().min(1).max(100).optional(),
  year: z.number().int().min(1990).max(2100).optional(),
  period: z.string().min(1).max(100).optional(),
  partyId: z.string().optional().nullable(),
  reference: z.string().max(120).optional().nullable(),
  declarationDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  declaredAmount: z.number().nonnegative().optional().nullable(),
  paidAmount: z.number().nonnegative().optional().nullable(),
  currency: z.string().min(3).max(10).optional(),
  status: z
    .enum([
      "NOT_STARTED",
      "PREPARED",
      "SUBMITTED",
      "PAID",
      "PARTIALLY_PAID",
      "OVERDUE",
      "CANCELLED",
    ])
    .optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const existing = await prisma.declaration.findFirst({
    where: { id, companyId: company.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const d = parsed.data;
  if (d.partyId && !(await isPartyOwned(company.id, d.partyId))) {
    return NextResponse.json({ error: "Invalid partyId" }, { status: 400 });
  }

  let declarationDate: Date | null | undefined;
  if (d.declarationDate !== undefined) {
    const value = parseDateInput(d.declarationDate, "declarationDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    declarationDate = value.date;
  }

  let dueDate: Date | null | undefined;
  if (d.dueDate !== undefined) {
    const value = parseDateInput(d.dueDate, "dueDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    dueDate = value.date;
  }

  let updated;
  try {
    updated = await prisma.declaration.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined ? { title: d.title.trim() } : {}),
        ...(d.type !== undefined ? { type: d.type.trim() } : {}),
        ...(d.year !== undefined ? { year: d.year } : {}),
        ...(d.period !== undefined ? { period: d.period.trim() } : {}),
        ...(d.partyId !== undefined ? { partyId: d.partyId || null } : {}),
        ...(d.reference !== undefined ? { reference: d.reference || null } : {}),
        ...(declarationDate !== undefined ? { declarationDate } : {}),
        ...(dueDate !== undefined ? { dueDate } : {}),
        ...(d.declaredAmount !== undefined ? { declaredAmount: d.declaredAmount } : {}),
        ...(d.paidAmount !== undefined ? { paidAmount: d.paidAmount } : {}),
        ...(d.currency !== undefined ? { currency: d.currency } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          error:
            "A declaration already exists for this type, year and period.",
        },
        { status: 409 }
      );
    }
    throw error;
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DECLARATION_UPDATED",
    entityType: "Declaration",
    entityId: updated.id,
    summary: `Déclaration mise à jour : ${updated.title} (${updated.status})`,
  });

  return NextResponse.json({
    declaration: {
      ...updated,
      declaredAmount: updated.declaredAmount ? Number(updated.declaredAmount) : null,
      paidAmount: updated.paidAmount ? Number(updated.paidAmount) : null,
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const deleted = await prisma.declaration.deleteMany({
    where: { id, companyId: company.id },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DECLARATION_DELETED",
    entityType: "Declaration",
    entityId: id,
    summary: `Déclaration supprimée (${id})`,
  });

  return NextResponse.json({ success: true });
}
