import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isPartyOwned } from "@/lib/db/tenancy";
import { parseDateInput, parseRequiredDate } from "@/lib/validation/dates";
import { computeInvoiceTotals } from "@/lib/invoices/totals";
import {
  formatInvoiceNumber,
  invoiceNumberPrefix,
  invoiceYear,
  nextInvoiceSequence,
  type InvoiceKind,
} from "@/lib/invoices/numbering";
import { invoiceInclude, serializeInvoice } from "@/lib/invoices/serialize";
import { logActivity } from "@/services/activity-log";
import { createNotification } from "@/services/notifications/create";

const lineSchema = z.object({
  description: z.string().min(1).max(300),
  quantity: z.number().positive().max(1_000_000),
  unitPrice: z.number().min(0).max(1_000_000_000),
  taxRate: z.number().min(0).max(100),
});

const invoiceSchema = z.object({
  type: z.enum(["INVOICE", "QUOTE"]).default("INVOICE"),
  partyId: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "SENT"]).default("DRAFT"),
  issueDate: z.string().min(1),
  dueDate: z.string().optional().nullable(),
  currency: z.string().min(3).max(10).default("MAD"),
  notes: z.string().max(2000).optional().nullable(),
  lines: z.array(lineSchema).min(1).max(100),
});

const MAX_NUMBER_ATTEMPTS = 3;

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const status = searchParams.get("status");
  const q = searchParams.get("q")?.trim();

  const invoices = await prisma.invoice.findMany({
    where: {
      companyId: company.id,
      ...(type === "INVOICE" || type === "QUOTE" ? { type } : {}),
      ...(q
        ? {
            OR: [
              { number: { contains: q, mode: "insensitive" as const } },
              {
                party: {
                  name: { contains: q, mode: "insensitive" as const },
                },
              },
            ],
          }
        : {}),
    },
    include: invoiceInclude,
    orderBy: { issueDate: "desc" },
  });

  let serialized = invoices.map((invoice) => serializeInvoice(invoice));
  if (status) serialized = serialized.filter((i) => i.status === status);

  return NextResponse.json({ invoices: serialized });
}

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = invoiceSchema.safeParse(body);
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

  const issueDate = parseRequiredDate(data.issueDate, "issueDate");
  if (!issueDate.ok) {
    return NextResponse.json({ error: issueDate.error }, { status: 400 });
  }
  const dueDate = parseDateInput(data.dueDate, "dueDate");
  if (!dueDate.ok) {
    return NextResponse.json({ error: dueDate.error }, { status: 400 });
  }

  const totals = computeInvoiceTotals(data.lines);
  const type = data.type as InvoiceKind;
  const year = invoiceYear(issueDate.date);
  const prefix = invoiceNumberPrefix(type, year);

  for (let attempt = 1; attempt <= MAX_NUMBER_ATTEMPTS; attempt++) {
    try {
      const existing = await prisma.invoice.findMany({
        where: { companyId: company.id, number: { startsWith: prefix } },
        select: { number: true },
      });
      const number = formatInvoiceNumber(
        type,
        year,
        nextInvoiceSequence(existing.map((row) => row.number), type, year)
      );

      const invoice = await prisma.invoice.create({
        data: {
          companyId: company.id,
          partyId: data.partyId || null,
          type: data.type,
          number,
          status: data.status,
          issueDate: issueDate.date,
          dueDate: dueDate.date,
          currency: data.currency,
          notes: data.notes || null,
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
        },
        include: invoiceInclude,
      });

      await logActivity({
        userId: session.user.id,
        companyId: company.id,
        action: "CREATE",
        entityType: "Invoice",
        entityId: invoice.id,
        summary: `${
          data.type === "QUOTE" ? "Devis" : "Facture"
        } créé(e) : ${invoice.number}`,
      });

      await createNotification({
        userId: session.user.id,
        companyId: company.id,
        title: data.type === "QUOTE" ? "Devis créé" : "Facture créée",
        message: invoice.number,
        type: "SUCCESS",
        entityType: "Invoice",
        entityId: invoice.id,
      });

      return NextResponse.json(
        { invoice: serializeInvoice(invoice) },
        { status: 201 }
      );
    } catch (error) {
      // A concurrent request took the same sequence: recompute and retry.
      const isCollision =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002";
      if (isCollision && attempt < MAX_NUMBER_ATTEMPTS) continue;
      throw error;
    }
  }

  return NextResponse.json(
    { error: "Could not allocate an invoice number" },
    { status: 409 }
  );
}
