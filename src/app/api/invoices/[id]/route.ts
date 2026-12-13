import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { ADMIN_ROLES, WRITE_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import { isPartyOwned } from "@/lib/db/tenancy";
import { parseDateInput, parseRequiredDate } from "@/lib/validation/dates";
import { computeInvoiceTotals } from "@/lib/invoices/totals";
import { invoiceInclude, serializeInvoice } from "@/lib/invoices/serialize";
import { logActivity } from "@/services/activity-log";

const lineSchema = z.object({
  description: z.string().min(1).max(300),
  quantity: z.number().positive().max(1_000_000),
  unitPrice: z.number().min(0).max(1_000_000_000),
  taxRate: z.number().min(0).max(100),
});

const updateSchema = z.object({
  partyId: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "SENT", "CANCELLED"]).optional(),
  issueDate: z.string().min(1).optional(),
  dueDate: z.string().optional().nullable(),
  currency: z.string().min(3).max(10).optional(),
  notes: z.string().max(2000).optional().nullable(),
  lines: z.array(lineSchema).min(1).max(100).optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: { id, companyId: company.id },
    include: invoiceInclude,
  });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  return NextResponse.json({ invoice: serializeInvoice(invoice) });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const { id } = await context.params;
  const existing = await prisma.invoice.findFirst({
    where: { id, companyId: company.id },
    select: { id: true, number: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.partyId && !(await isPartyOwned(company.id, data.partyId))) {
    return NextResponse.json({ error: "Invalid partyId" }, { status: 400 });
  }

  let issueDate: Date | undefined;
  if (data.issueDate !== undefined) {
    const parsedDate = parseRequiredDate(data.issueDate, "issueDate");
    if (!parsedDate.ok) {
      return NextResponse.json({ error: parsedDate.error }, { status: 400 });
    }
    issueDate = parsedDate.date;
  }

  let dueDate: Date | null | undefined;
  if (data.dueDate !== undefined) {
    const parsedDate = parseDateInput(data.dueDate, "dueDate");
    if (!parsedDate.ok) {
      return NextResponse.json({ error: parsedDate.error }, { status: 400 });
    }
    dueDate = parsedDate.date;
  }

  const totals = data.lines ? computeInvoiceTotals(data.lines) : null;

  const operations = [
    prisma.invoiceLine.deleteMany({ where: { invoiceId: id } }),
    prisma.invoice.update({
      where: { id },
      data: {
        ...(data.partyId !== undefined ? { partyId: data.partyId || null } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(issueDate ? { issueDate } : {}),
        ...(dueDate !== undefined ? { dueDate } : {}),
        ...(data.currency ? { currency: data.currency } : {}),
        ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
        ...(totals
          ? {
              subtotal: totals.subtotal,
              taxTotal: totals.taxTotal,
              total: totals.total,
              lines: {
                create: totals.lines.map((line) => ({
                  description: line.description,
                  quantity: line.quantity,
                  unitPrice: line.unitPrice,
                  taxRate: line.taxRate,
                  lineTotal: line.lineTotal,
                  sortOrder: line.sortOrder,
                })),
              },
            }
          : {}),
      },
    }),
  ];
  await prisma.$transaction(operations);

  const invoice = await prisma.invoice.findFirstOrThrow({
    where: { id, companyId: company.id },
    include: invoiceInclude,
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "UPDATE",
    entityType: "Invoice",
    entityId: id,
    summary: `Facture modifiée : ${invoice.number}`,
  });

  return NextResponse.json({ invoice: serializeInvoice(invoice) });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const { id } = await context.params;
  const invoice = await prisma.invoice.findFirst({
    where: { id, companyId: company.id },
    select: { id: true, number: true },
  });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.attachment.deleteMany({
      where: { companyId: company.id, entityType: "INVOICE", entityId: id },
    }),
    prisma.invoice.delete({ where: { id } }),
  ]);

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DELETE",
    entityType: "Invoice",
    entityId: id,
    summary: `Facture supprimée : ${invoice.number}`,
  });

  return NextResponse.json({ success: true });
}
