import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isDeclarationOwned, isInvoiceOwned, isPartyOwned } from "@/lib/db/tenancy";
import { parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";
import { createNotification } from "@/services/notifications/create";

const paymentSchema = z.object({
  reference: z.string().min(1).max(120),
  title: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  amount: z.number().positive(),
  currency: z.string().min(3).max(10).default("MAD"),
  paymentDate: z.string().min(1),
  paymentMethod: z
    .enum(["BANK_TRANSFER", "BANK_CARD", "CASH", "ONLINE_PAYMENT", "OTHER"])
    .default("BANK_TRANSFER"),
  status: z
    .enum(["PAID", "PENDING", "FAILED", "REFUNDED", "CANCELLED"])
    .default("PAID"),
  declarationId: z.string().optional().nullable(),
  partyId: z.string().optional().nullable(),
  invoiceId: z.string().optional().nullable(),
  invoiceReference: z.string().max(120).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const payments = await prisma.payment.findMany({
    where: { companyId: company.id },
    include: {
      declaration: { select: { id: true, title: true } },
      party: { select: { id: true, name: true } },
      invoice: { select: { id: true, number: true } },
    },
    orderBy: { paymentDate: "desc" },
  });

  return NextResponse.json({
    payments: payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
  });
}

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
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

  const paymentDate = parseRequiredDate(d.paymentDate, "paymentDate");
  if (!paymentDate.ok) {
    return NextResponse.json({ error: paymentDate.error }, { status: 400 });
  }

  const created = await prisma.payment.create({
    data: {
      companyId: company.id,
      reference: d.reference.trim(),
      title: d.title.trim(),
      category: d.category.trim(),
      amount: d.amount,
      currency: d.currency,
      paymentDate: paymentDate.date,
      paymentMethod: d.paymentMethod,
      status: d.status,
      declarationId: d.declarationId || null,
      partyId: d.partyId || null,
      invoiceId: d.invoiceId || null,
      invoiceReference: d.invoiceReference?.trim() || null,
      notes: d.notes?.trim() || null,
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
    action: "PAYMENT_CREATED",
    entityType: "Payment",
    entityId: created.id,
    summary: `Paiement enregistré : ${created.title} (${d.amount} ${d.currency})`,
  });

  await createNotification({
    userId: session.user.id,
    companyId: company.id,
    title: "Paiement enregistré",
    message: `${created.title} — ${d.amount} ${d.currency}`,
    type: "SUCCESS",
    entityType: "Payment",
    entityId: created.id,
  });

  return NextResponse.json(
    { payment: { ...created, amount: Number(created.amount) } },
    { status: 201 }
  );
}
