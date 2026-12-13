import { prisma } from "@/lib/database/prisma";
import { invoiceInclude } from "./serialize";
import { computeStatement } from "./statement";

/**
 * Loads everything a party statement needs. Shared by the public share page
 * and the statement PDF so both always show the same numbers.
 */
export async function loadPartyStatement(
  companyId: string,
  partyId: string,
  now: Date = new Date()
) {
  const party = await prisma.businessParty.findFirst({
    where: { id: partyId, companyId },
    include: { company: true },
  });
  if (!party) return null;

  const [invoices, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: { companyId, partyId, type: "INVOICE" },
      include: invoiceInclude,
      orderBy: { issueDate: "asc" },
    }),
    prisma.payment.findMany({
      where: { companyId, partyId, invoiceId: null },
      orderBy: { paymentDate: "asc" },
    }),
  ]);

  const statement = computeStatement(
    invoices.map((invoice) => ({
      id: invoice.id,
      number: invoice.number,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      status: invoice.status,
      total: Number(invoice.total),
      payments: invoice.payments.map((payment) => ({
        amount: Number(payment.amount),
      })),
    })),
    payments.map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      title: payment.title,
      paymentDate: payment.paymentDate,
      amount: Number(payment.amount),
      paymentMethod: payment.paymentMethod,
    })),
    now
  );

  const currency =
    invoices[0]?.currency ?? party.company.bankCurrency ?? "MAD";

  return {
    company: party.company,
    party,
    currency,
    statement,
  };
}
