/**
 * Invoice status is partly stored, partly derived.
 *
 * `DRAFT` and `CANCELLED` are editorial states the user sets. Everything else
 * follows from money received and the due date, so it can never drift from the
 * payments ledger.
 */

export type InvoiceStatusValue =
  | "DRAFT"
  | "SENT"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "CANCELLED";

export interface InvoiceStatusInput {
  status: InvoiceStatusValue;
  dueDate: Date | null;
  total: number;
  paidAmount: number;
}

export function deriveInvoiceStatus(
  invoice: InvoiceStatusInput,
  now: Date = new Date()
): InvoiceStatusValue {
  if (invoice.status === "DRAFT" || invoice.status === "CANCELLED") {
    return invoice.status;
  }
  if (invoice.total > 0 && invoice.paidAmount >= invoice.total) {
    return "PAID";
  }
  if (invoice.paidAmount > 0) {
    return "PARTIALLY_PAID";
  }
  if (invoice.dueDate && invoice.dueDate.getTime() < now.getTime()) {
    return "OVERDUE";
  }
  return "SENT";
}
