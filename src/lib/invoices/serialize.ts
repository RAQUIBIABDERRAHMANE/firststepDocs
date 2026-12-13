import type { Prisma } from "@prisma/client";
import { deriveInvoiceStatus, type InvoiceStatusValue } from "./status";

export const invoiceInclude = {
  party: true,
  lines: { orderBy: { sortOrder: "asc" as const } },
  payments: {
    select: { id: true, reference: true, amount: true, paymentDate: true },
    orderBy: { paymentDate: "desc" as const },
  },
} satisfies Prisma.InvoiceInclude;

export type InvoiceWithRelations = Prisma.InvoiceGetPayload<{
  include: typeof invoiceInclude;
}>;

export const invoicePdfInclude = {
  ...invoiceInclude,
  company: true,
} satisfies Prisma.InvoiceInclude;

export type InvoicePdfRecord = Prisma.InvoiceGetPayload<{
  include: typeof invoicePdfInclude;
}>;

/** Decimal → number, dates → ISO, status derived from payments. */
export function serializeInvoice(
  invoice: InvoiceWithRelations,
  now: Date = new Date()
) {
  const total = Number(invoice.total);
  const paidAmount =
    Math.round(
      invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0) *
        100
    ) / 100;

  return {
    id: invoice.id,
    type: invoice.type,
    number: invoice.number,
    status: deriveInvoiceStatus(
      {
        status: invoice.status as InvoiceStatusValue,
        dueDate: invoice.dueDate,
        total,
        paidAmount,
      },
      now
    ),
    issueDate: invoice.issueDate.toISOString(),
    dueDate: invoice.dueDate ? invoice.dueDate.toISOString() : null,
    currency: invoice.currency,
    subtotal: Number(invoice.subtotal),
    taxTotal: Number(invoice.taxTotal),
    total,
    paidAmount,
    balance: Math.round((total - paidAmount) * 100) / 100,
    notes: invoice.notes,
    party: invoice.party
      ? {
          id: invoice.party.id,
          name: invoice.party.name,
          email: invoice.party.email,
          ice: invoice.party.ice,
        }
      : null,
    lines: invoice.lines.map((line) => ({
      id: line.id,
      description: line.description,
      quantity: Number(line.quantity),
      unitPrice: Number(line.unitPrice),
      taxRate: Number(line.taxRate),
      lineTotal: Number(line.lineTotal),
    })),
    payments: invoice.payments.map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      amount: Number(payment.amount),
      paymentDate: payment.paymentDate.toISOString(),
    })),
  };
}

export type SerializedInvoice = ReturnType<typeof serializeInvoice>;
