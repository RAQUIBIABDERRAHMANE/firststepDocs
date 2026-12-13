import { describe, it, expect } from "vitest";
import {
  formatCurrency,
  formatFileSize,
  maskSensitiveValue,
  getDocumentExpirationStatus,
} from "../src/lib/utils/format";
import { validateUploadFile } from "../src/lib/storage/adapter";
import { checkRateLimit } from "../src/lib/auth/rate-limit";
import { hashPassword, verifyPassword } from "../src/lib/auth/password";
import { companyUpdateSchema } from "../src/lib/validation/company";

describe("Formatting & Masking Utilities", () => {
  it("formats MAD currency and handles empty values", () => {
    expect(formatCurrency(null)).toBe("—");
    expect(formatCurrency(1250.5, "MAD", "fr-MA")).toContain("1");
  });

  it("formats file sizes cleanly", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(1024)).toBe("1 KB");
    expect(formatFileSize(1024 * 1024 * 2)).toBe("2 MB");
  });

  it("masks sensitive RIB values while keeping last 4 digits", () => {
    const masked = maskSensitiveValue("230780123456789012345678");
    expect(masked).toContain("5678");
    expect(masked).not.toContain("230780");
  });

  it("computes document expiration status accurately", () => {
    expect(getDocumentExpirationStatus(null).status).toBe("NO_EXPIRATION");

    const past = new Date(Date.now() - 5 * 86400_000);
    expect(getDocumentExpirationStatus(past).status).toBe("EXPIRED");

    const soon = new Date(Date.now() + 10 * 86400_000);
    expect(getDocumentExpirationStatus(soon, 30).status).toBe("EXPIRING_SOON");

    const valid = new Date(Date.now() + 90 * 86400_000);
    expect(getDocumentExpirationStatus(valid, 30).status).toBe("VALID");
  });
});

describe("Security: File Upload Validation", () => {
  it("accepts supported document formats within size limit", () => {
    expect(
      validateUploadFile({
        name: "statuts.pdf",
        type: "application/pdf",
        size: 1024 * 500,
      }).valid
    ).toBe(true);
  });

  it("rejects executable or script files", () => {
    const res = validateUploadFile({
      name: "malware.exe",
      type: "application/x-msdownload",
      size: 1024,
    });
    expect(res.valid).toBe(false);
  });

  it("rejects oversized files", () => {
    const res = validateUploadFile({
      name: "huge.pdf",
      type: "application/pdf",
      size: 100 * 1024 * 1024,
    });
    expect(res.valid).toBe(false);
  });
});

describe("Security: Rate Limiting & Password Hashing", () => {
  it("enforces rate limit after max attempts", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });

  it("hashes and verifies passwords securely", async () => {
    const hash = await hashPassword("MySecurePass123!");
    expect(hash).not.toBe("MySecurePass123!");
    expect(await verifyPassword("MySecurePass123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });
});

describe("Validation: Company Update Schema", () => {
  it("requires non-empty company name", () => {
    expect(companyUpdateSchema.safeParse({ name: "" }).success).toBe(false);
    expect(companyUpdateSchema.safeParse({ name: "Atlas Solutions SARL" }).success).toBe(true);
  });
});
