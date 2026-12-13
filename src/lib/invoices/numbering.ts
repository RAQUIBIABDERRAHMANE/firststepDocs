/**
 * Invoice numbering — pure and deterministic so it can be unit tested.
 *
 * Format: `<PREFIX>-<YEAR>-<SEQUENCE>` (FAC-2026-0001, DEV-2026-0001).
 * Uniqueness is enforced by `@@unique([companyId, number])`; the API retries
 * on collision rather than relying on this function alone.
 */

export type InvoiceKind = "INVOICE" | "QUOTE";

export function invoicePrefix(type: InvoiceKind): "FAC" | "DEV" {
  return type === "QUOTE" ? "DEV" : "FAC";
}

export function invoiceNumberPrefix(type: InvoiceKind, year: number): string {
  return `${invoicePrefix(type)}-${year}-`;
}

export function formatInvoiceNumber(
  type: InvoiceKind,
  year: number,
  sequence: number
): string {
  return `${invoiceNumberPrefix(type, year)}${String(sequence).padStart(4, "0")}`;
}

/**
 * Next sequence for a company/type/year, derived from the highest existing
 * number with the same prefix. Unknown or malformed numbers are ignored.
 */
export function nextInvoiceSequence(
  numbers: string[],
  type: InvoiceKind,
  year: number
): number {
  const prefix = invoiceNumberPrefix(type, year);
  let highest = 0;
  for (const number of numbers) {
    if (!number.startsWith(prefix)) continue;
    const parsed = Number.parseInt(number.slice(prefix.length), 10);
    if (Number.isFinite(parsed) && parsed > highest) highest = parsed;
  }
  return highest + 1;
}

/** The year printed on the number is the issue date's year. */
export function invoiceYear(issueDate: Date): number {
  return issueDate.getUTCFullYear();
}
