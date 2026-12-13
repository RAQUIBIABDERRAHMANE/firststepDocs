import { describe, expect, it } from "vitest";
import { deadlineLabel, islandOffsetFor } from "../src/lib/island-pure";
import { entityRoute } from "../src/lib/notifications/routes";

describe("island placement", () => {
  it("hugs the top edge on every route", () => {
    expect(islandOffsetFor("/dashboard")).toBe(10);
    expect(islandOffsetFor("/documents")).toBe(10);
    expect(islandOffsetFor("/login")).toBe(10);
    expect(islandOffsetFor("/share/abc123")).toBe(10);
  });
});

describe("idle deadline", () => {
  const now = new Date("2026-12-13T10:00:00Z");

  it("formats future, today and overdue reminders", () => {
    expect(
      deadlineLabel({ title: "TVA", dueDate: "2026-12-16T10:00:00Z" }, now)
    ).toBe("J-3 · TVA");
    expect(
      deadlineLabel({ title: "TVA", dueDate: "2026-12-13T08:00:00Z" }, now)
    ).toBe("Aujourd'hui · TVA");
    expect(
      deadlineLabel({ title: "TVA", dueDate: "2026-12-10T08:00:00Z" }, now)
    ).toBe("En retard de 3j · TVA");
  });

  it("has nothing to show without a reminder", () => {
    expect(deadlineLabel(null, now)).toBeUndefined();
    expect(deadlineLabel(undefined, now)).toBeUndefined();
  });
});

describe("notification deep links", () => {
  it("maps entity types to their modules", () => {
    expect(entityRoute("Document")).toBe("/documents");
    expect(entityRoute("Invoice")).toBe("/invoices");
    expect(entityRoute("Payment")).toBe("/payments");
    expect(entityRoute("Reminder")).toBe("/reminders");
    expect(entityRoute("BusinessParty")).toBe("/clients");
    expect(entityRoute("Declaration")).toBe("/declarations");
    expect(entityRoute("AdministrativeRequest")).toBe("/administration");
  });

  it("falls back to the dashboard", () => {
    expect(entityRoute(null)).toBe("/dashboard");
    expect(entityRoute(undefined)).toBe("/dashboard");
    expect(entityRoute("Unknown")).toBe("/dashboard");
  });
});
