import { describe, expect, it } from "vitest";
import {
  DOCUMENT_PAGE_SIZE,
  MAX_DOCUMENT_PAGE_SIZE,
  clampDocumentLimit,
} from "../src/lib/documents/pagination";

describe("document pagination limits", () => {
  it("defaults when the parameter is missing or not a number", () => {
    expect(clampDocumentLimit(null)).toBe(DOCUMENT_PAGE_SIZE);
    expect(clampDocumentLimit(undefined)).toBe(DOCUMENT_PAGE_SIZE);
    expect(clampDocumentLimit("abc")).toBe(DOCUMENT_PAGE_SIZE);
  });

  it("clamps to at least one row", () => {
    expect(clampDocumentLimit("0")).toBe(1);
    expect(clampDocumentLimit("-25")).toBe(1);
  });

  it("caps at the maximum page size", () => {
    expect(clampDocumentLimit("1000")).toBe(MAX_DOCUMENT_PAGE_SIZE);
    expect(clampDocumentLimit(String(MAX_DOCUMENT_PAGE_SIZE + 1))).toBe(
      MAX_DOCUMENT_PAGE_SIZE
    );
  });

  it("passes through an in-range value and truncates decimals", () => {
    expect(clampDocumentLimit("25")).toBe(25);
    expect(clampDocumentLimit("12.9")).toBe(12);
  });
});
