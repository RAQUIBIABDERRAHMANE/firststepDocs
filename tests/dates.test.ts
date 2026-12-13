import { describe, expect, it } from "vitest";
import {
  parseDateInput,
  parseRequiredDate,
} from "../src/lib/validation/dates";

/**
 * M9: unparseable dates must become a 400, never an Invalid Date handed to
 * Prisma (which used to surface as a 500).
 */

describe("parseDateInput", () => {
  it("accepts a plain YYYY-MM-DD date", () => {
    const parsed = parseDateInput("2026-04-15", "dueDate");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.date?.toISOString().slice(0, 10)).toBe("2026-04-15");
  });

  it("accepts an ISO timestamp", () => {
    const parsed = parseDateInput("2026-04-15T10:30:00.000Z");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.date?.toISOString()).toBe("2026-04-15T10:30:00.000Z");
  });

  it("treats empty values as 'clear the field'", () => {
    for (const value of [undefined, null, "", "   "]) {
      const parsed = parseDateInput(value);
      expect(parsed).toEqual({ ok: true, date: null });
    }
  });

  it("rejects loose or malformed strings", () => {
    for (const value of ["2026", "next tuesday", "15/04/2026", "2026-4-15"]) {
      const parsed = parseDateInput(value);
      expect(parsed.ok).toBe(false);
    }
  });

  it("rejects impossible calendar dates that JS would silently roll over", () => {
    const parsed = parseDateInput("2026-02-31", "dueDate");
    expect(parsed).toEqual({
      ok: false,
      error: "dueDate is not a valid calendar date",
    });
  });

  it("rejects non-string values", () => {
    const parsed = parseDateInput(1745000000000, "paymentDate");
    expect(parsed.ok).toBe(false);
  });
});

describe("parseRequiredDate", () => {
  it("rejects an empty value", () => {
    expect(parseRequiredDate("", "dueDate")).toEqual({
      ok: false,
      error: "dueDate is required",
    });
  });

  it("returns a non-null Date for a valid value", () => {
    const parsed = parseRequiredDate("2026-04-15", "dueDate");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.date).toBeInstanceOf(Date);
  });
});
