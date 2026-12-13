import { describe, expect, it } from "vitest";
import { computeInvoiceTotals, roundMoney } from "../src/lib/invoices/totals";
import {
  formatInvoiceNumber,
  invoiceNumberPrefix,
  nextInvoiceSequence,
} from "../src/lib/invoices/numbering";
import { deriveInvoiceStatus } from "../src/lib/invoices/status";

describe("invoice totals", () => {
  it("computes line totals, tax and grand total from the lines only", () => {
    const totals = computeInvoiceTotals([
      { description: "Conseil", quantity: 2, unitPrice: 1500, taxRate: 20 },
      { description: "Frais", quantity: 1, unitPrice: 250.5, taxRate: 10 },
    ]);

    expect(totals.lines[0].lineTotal).toBe(3000);
    expect(totals.lines[0].taxAmount).toBe(600);
    expect(totals.lines[1].lineTotal).toBe(250.5);
    expect(totals.lines[1].taxAmount).toBe(25.05);
    expect(totals.subtotal).toBe(3250.5);
    expect(totals.taxTotal).toBe(625.05);
    expect(totals.total).toBe(3875.55);
  });

  it("rounds each line to cents so the printed lines add up to the subtotal", () => {
    const totals = computeInvoiceTotals([
      { description: "A", quantity: 3, unitPrice: 0.333, taxRate: 20 },
      { description: "B", quantity: 3, unitPrice: 0.333, taxRate: 20 },
    ]);

    expect(totals.lines[0].lineTotal).toBe(1);
    expect(totals.subtotal).toBe(2);
    expect(totals.total).toBe(2.4);
  });

  it("keeps money arithmetic free of float drift", () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(1.005)).toBe(1.01);
  });
});

describe("invoice numbering", () => {
  it("uses FAC for invoices and DEV for quotes", () => {
    expect(invoiceNumberPrefix("INVOICE", 2026)).toBe("FAC-2026-");
    expect(invoiceNumberPrefix("QUOTE", 2026)).toBe("DEV-2026-");
    expect(formatInvoiceNumber("INVOICE", 2026, 7)).toBe("FAC-2026-0007");
  });

  it("continues from the highest number of the same type and year", () => {
    const numbers = [
      "FAC-2026-0001",
      "FAC-2026-0012",
      "FAC-2025-0099",
      "DEV-2026-0004",
      "BROKEN",
    ];
    expect(nextInvoiceSequence(numbers, "INVOICE", 2026)).toBe(13);
    expect(nextInvoiceSequence(numbers, "QUOTE", 2026)).toBe(5);
    expect(nextInvoiceSequence(numbers, "INVOICE", 2027)).toBe(1);
  });
});

describe("invoice status derivation", () => {
  const now = new Date("2026-12-13T00:00:00Z");

  it("keeps editorial states as stored", () => {
    expect(
      deriveInvoiceStatus(
        { status: "DRAFT", dueDate: null, total: 100, paidAmount: 100 },
        now
      )
    ).toBe("DRAFT");
    expect(
      deriveInvoiceStatus(
        { status: "CANCELLED", dueDate: null, total: 100, paidAmount: 0 },
        now
      )
    ).toBe("CANCELLED");
  });

  it("derives paid, partial, overdue and sent from money and dates", () => {
    expect(
      deriveInvoiceStatus(
        { status: "SENT", dueDate: null, total: 100, paidAmount: 100 },
        now
      )
    ).toBe("PAID");
    expect(
      deriveInvoiceStatus(
        { status: "SENT", dueDate: null, total: 100, paidAmount: 40 },
        now
      )
    ).toBe("PARTIALLY_PAID");
    expect(
      deriveInvoiceStatus(
        {
          status: "SENT",
          dueDate: new Date("2026-12-01T00:00:00Z"),
          total: 100,
          paidAmount: 0,
        },
        now
      )
    ).toBe("OVERDUE");
    expect(
      deriveInvoiceStatus(
        {
          status: "SENT",
          dueDate: new Date("2027-01-01T00:00:00Z"),
          total: 100,
          paidAmount: 0,
        },
        now
      )
    ).toBe("SENT");
  });
});
