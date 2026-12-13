/**
 * Invoice arithmetic — pure, no Prisma, no framework.
 *
 * Totals are always recomputed from the lines on the server. The client may
 * send whatever it likes; these values are the only ones persisted.
 */

export interface InvoiceLineInput {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

export interface InvoiceLineComputed extends InvoiceLineInput {
  lineTotal: number;
  taxAmount: number;
  sortOrder: number;
}

export interface InvoiceTotals {
  lines: InvoiceLineComputed[];
  subtotal: number;
  taxTotal: number;
  total: number;
}

/** Round to cents, avoiding 0.1 + 0.2 drift. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function computeInvoiceTotals(lines: InvoiceLineInput[]): InvoiceTotals {
  let subtotal = 0;
  let taxTotal = 0;

  const computed = lines.map((line, index) => {
    // Round each line first, so the printed line items always add up to the
    // printed subtotal.
    const lineTotal = roundMoney(line.quantity * line.unitPrice);
    const taxAmount = roundMoney((lineTotal * line.taxRate) / 100);
    subtotal = roundMoney(subtotal + lineTotal);
    taxTotal = roundMoney(taxTotal + taxAmount);
    return { ...line, lineTotal, taxAmount, sortOrder: index };
  });

  return {
    lines: computed,
    subtotal,
    taxTotal,
    total: roundMoney(subtotal + taxTotal),
  };
}
