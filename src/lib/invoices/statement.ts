import { deriveInvoiceStatus, type InvoiceStatusValue } from "./status";
import { roundMoney } from "./totals";

/**
 * A client statement: every invoice of a party, its payments, and the balance.
 *
 * Quotes are not receivables and are excluded by the caller; cancelled invoices
 * are listed for history but kept out of the totals, as are their payments.
 */

export interface StatementInvoiceInput {
  id: string;
  number: string;
  issueDate: Date | string;
  dueDate: Date | string | null;
  status: string;
  total: number | string;
  currency?: string;
  payments: Array<{ amount: number | string }>;
}

export interface StatementPaymentInput {
  id: string;
  reference: string;
  title?: string;
  paymentDate: Date | string;
  amount: number | string;
  paymentMethod?: string;
}

export interface StatementRow {
  id: string;
  number: string;
  issueDate: Date;
  dueDate: Date | null;
  status: InvoiceStatusValue;
  total: number;
  paid: number;
  balance: number;
}

export interface StatementPaymentRow {
  id: string;
  reference: string;
  paymentDate: Date;
  amount: number;
  paymentMethod: string | null;
}

export interface StatementResult {
  rows: StatementRow[];
  payments: StatementPaymentRow[];
  totalInvoiced: number;
  totalPaid: number;
  balance: number;
}

const toDate = (value: Date | string): Date =>
  value instanceof Date ? value : new Date(value);

export function computeStatement(
  invoices: StatementInvoiceInput[],
  standalonePayments: StatementPaymentInput[],
  now: Date = new Date()
): StatementResult {
  const rows: StatementRow[] = invoices.map((invoice) => {
    const total = Number(invoice.total);
    const paid = roundMoney(
      invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    );

    return {
      id: invoice.id,
      number: invoice.number,
      issueDate: toDate(invoice.issueDate),
      dueDate: invoice.dueDate ? toDate(invoice.dueDate) : null,
      status: deriveInvoiceStatus(
        {
          status: invoice.status as InvoiceStatusValue,
          dueDate: invoice.dueDate ? toDate(invoice.dueDate) : null,
          total,
          paidAmount: paid,
        },
        now
      ),
      total,
      paid,
      balance: roundMoney(total - paid),
    };
  });

  const issued = rows.filter((row) => row.status !== "CANCELLED");
  const totalInvoiced = roundMoney(
    issued.reduce((sum, row) => sum + row.total, 0)
  );
  const invoicePayments = roundMoney(
    issued.reduce((sum, row) => sum + row.paid, 0)
  );
  const extraPayments = roundMoney(
    standalonePayments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0
    )
  );
  const totalPaid = roundMoney(invoicePayments + extraPayments);

  return {
    rows,
    payments: standalonePayments.map((payment) => ({
      id: payment.id,
      reference: payment.reference,
      paymentDate: toDate(payment.paymentDate),
      amount: Number(payment.amount),
      paymentMethod: payment.paymentMethod ?? null,
    })),
    totalInvoiced,
    totalPaid,
    balance: roundMoney(totalInvoiced - totalPaid),
  };
}
