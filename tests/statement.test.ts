import { describe, expect, it } from "vitest";
import { computeStatement } from "../src/lib/invoices/statement";

const now = new Date("2026-12-13T10:00:00Z");

describe("client statement", () => {
  const invoices = [
    {
      id: "1",
      number: "FAC-2026-0001",
      issueDate: "2026-11-01",
      dueDate: "2026-11-30",
      status: "PAID",
      total: 1200,
      payments: [{ amount: 1200 }],
    },
    {
      id: "2",
      number: "FAC-2026-0002",
      issueDate: "2026-12-01",
      dueDate: "2026-12-20",
      status: "SENT",
      total: 600,
      payments: [{ amount: 200 }],
    },
    {
      id: "3",
      number: "FAC-2026-0003",
      issueDate: "2026-12-05",
      dueDate: null,
      status: "CANCELLED",
      total: 999,
      payments: [{ amount: 999 }],
    },
  ];

  const standalone = [
    {
      id: "p1",
      reference: "PAY-2026-0099",
      paymentDate: "2026-12-10",
      amount: 50,
      paymentMethod: "BANK_TRANSFER",
    },
  ];

  it("derives per-invoice status, paid and balance", () => {
    const result = computeStatement(invoices, standalone, now);

    expect(result.rows[0].status).toBe("PAID");
    expect(result.rows[0].balance).toBe(0);

    expect(result.rows[1].status).toBe("PARTIALLY_PAID");
    expect(result.rows[1].paid).toBe(200);
    expect(result.rows[1].balance).toBe(400);

    expect(result.rows[2].status).toBe("CANCELLED");
  });

  it("excludes cancelled invoices and their payments from the totals", () => {
    const result = computeStatement(invoices, standalone, now);

    expect(result.totalInvoiced).toBe(1800);
    expect(result.totalPaid).toBe(1450); // 1200 + 200 + 50 standalone
    expect(result.balance).toBe(350);
  });

  it("lets a standalone payment produce a credit balance", () => {
    const result = computeStatement(
      [
        {
          id: "1",
          number: "FAC-1",
          issueDate: "2026-12-01",
          dueDate: null,
          status: "SENT",
          total: 100,
          payments: [],
        },
      ],
      [
        { id: "p", reference: "PAY-1", paymentDate: "2026-12-02", amount: 150 },
      ],
      now
    );

    expect(result.balance).toBe(-50);
    expect(result.payments).toHaveLength(1);
    expect(result.payments[0].amount).toBe(150);
  });

  it("marks an unpaid invoice past its due date as overdue", () => {
    const result = computeStatement(
      [
        {
          id: "1",
          number: "FAC-1",
          issueDate: "2026-11-01",
          dueDate: "2026-11-15",
          status: "SENT",
          total: 300,
          payments: [],
        },
      ],
      [],
      now
    );

    expect(result.rows[0].status).toBe("OVERDUE");
    expect(result.rows[0].balance).toBe(300);
  });

  it("rounds money to cents", () => {
    const result = computeStatement(
      [
        {
          id: "1",
          number: "FAC-1",
          issueDate: "2026-12-01",
          dueDate: null,
          status: "SENT",
          total: 0.1,
          payments: [{ amount: 0.05 }],
        },
        {
          id: "2",
          number: "FAC-2",
          issueDate: "2026-12-01",
          dueDate: null,
          status: "SENT",
          total: 0.2,
          payments: [],
        },
      ],
      [],
      now
    );

    expect(result.totalInvoiced).toBe(0.3);
    expect(result.balance).toBe(0.25);
  });
});
