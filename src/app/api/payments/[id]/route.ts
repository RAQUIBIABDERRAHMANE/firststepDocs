import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isDeclarationOwned, isInvoiceOwned, isPartyOwned } from "@/lib/db/tenancy";
import { parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const updateSchema = z.object({
  reference: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(200).optional(),
  category: z.string().min(1).max(100).optional(),
  amount: z.number().positive().optional(),
  currency: z.string().min(3).max(10).optional(),
  paymentDate: z.string().optional(),
  paymentMethod: z
    .enum(["BANK_TRANSFER", "BANK_CARD", "CASH", "ONLINE_PAYMENT", "OTHER"])
    .optional(),
  status: z
    .enum(["PAID", "PENDING", "FAILED", "REFUNDED", "CANCELLED"])
    .optional(),
  declarationId: z.string().optional().nullable(),
  partyId: z.string().optional().nullable(),
  invoiceId: z.string().optional().nullable(),
  invoiceReference: z.string().max(120).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const existing = await prisma.payment.findFirst({
    where: { id, companyId: company.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const d = parsed.data;
  if (d.declarationId && !(await isDeclarationOwned(company.id, d.declarationId))) {
    return NextResponse.json({ error: "Invalid declarationId" }, { status: 400 });
  }
  if (d.partyId && !(await isPartyOwned(company.id, d.partyId))) {
    return NextResponse.json({ error: "Invalid partyId" }, { status: 400 });
  }
  if (d.invoiceId && !(await isInvoiceOwned(company.id, d.invoiceId))) {
    return NextResponse.json({ error: "Invalid invoiceId" }, { status: 400 });
  }

  let paymentDate: Date | undefined;
  if (d.paymentDate !== undefined) {
    const parsedDate = parseRequiredDate(d.paymentDate, "paymentDate");
    if (!parsedDate.ok) {
      return NextResponse.json({ error: parsedDate.error }, { status: 400 });
    }
    paymentDate = parsedDate.date;
  }

  const updated = await prisma.payment.update({
    where: { id: existing.id },
    data: {
      ...(d.reference !== undefined ? { reference: d.reference.trim() } : {}),
      ...(d.title !== undefined ? { title: d.title.trim() } : {}),
      ...(d.category !== undefined ? { category: d.category.trim() } : {}),
      ...(d.amount !== undefined ? { amount: d.amount } : {}),
      ...(d.currency !== undefined ? { currency: d.currency } : {}),
      ...(paymentDate !== undefined ? { paymentDate } : {}),
      ...(d.paymentMethod !== undefined ? { paymentMethod: d.paymentMethod } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.declarationId !== undefined ? { declarationId: d.declarationId || null } : {}),
      ...(d.partyId !== undefined ? { partyId: d.partyId || null } : {}),
      ...(d.invoiceId !== undefined ? { invoiceId: d.invoiceId || null } : {}),
      ...(d.invoiceReference !== undefined
        ? { invoiceReference: d.invoiceReference || null }
        : {}),
      ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
    },
    include: {
      declaration: { select: { id: true, title: true } },
      party: { select: { id: true, name: true } },
      invoice: { select: { id: true, number: true } },
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "PAYMENT_UPDATED",
    entityType: "Payment",
    entityId: updated.id,
    summary: `Paiement mis à jour : ${updated.title} (${updated.status})`,
  });

  return NextResponse.json({
    payment: { ...updated, amount: Number(updated.amount) },
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const deleted = await prisma.payment.deleteMany({
    where: { id, companyId: company.id },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "PAYMENT_DELETED",
    entityType: "Payment",
    entityId: id,
    summary: `Paiement supprimé (${id})`,
  });

  return NextResponse.json({ success: true });
}
