import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const table = () => ({ findFirst: vi.fn() });
  return {
    documentCategory: table(),
    folder: table(),
    declaration: table(),
    payment: table(),
    administrativeRequest: table(),
    reminder: table(),
    document: table(),
  };
});

vi.mock("@/lib/database/prisma", () => ({ prisma: mocks }));

import {
  isActiveDocumentOwned,
  isAttachmentEntityOwned,
  isCategoryOwned,
  isDeclarationOwned,
  isFolderOwned,
} from "../src/lib/db/tenancy";

const COMPANY = "company_a";
const OTHER_TENANT_ROW = null;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("tenancy guards for client-supplied foreign keys", () => {
  it("accepts a category that belongs to the caller's company", async () => {
    mocks.documentCategory.findFirst.mockResolvedValue({ id: "cat_1" });
    await expect(isCategoryOwned(COMPANY, "cat_1")).resolves.toBe(true);
    expect(mocks.documentCategory.findFirst).toHaveBeenCalledWith({
      where: { id: "cat_1", companyId: COMPANY },
      select: { id: true },
    });
  });

  it("rejects a category owned by another company", async () => {
    mocks.documentCategory.findFirst.mockResolvedValue(OTHER_TENANT_ROW);
    await expect(isCategoryOwned(COMPANY, "cat_foreign")).resolves.toBe(false);
  });

  it("scopes folder checks to the company", async () => {
    mocks.folder.findFirst.mockResolvedValue(null);
    await expect(isFolderOwned(COMPANY, "folder_foreign")).resolves.toBe(false);
    expect(mocks.folder.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "folder_foreign", companyId: COMPANY },
      })
    );
  });

  it("scopes declaration checks to the company (payment -> declaration link)", async () => {
    mocks.declaration.findFirst.mockResolvedValue({ id: "dec_1" });
    await expect(isDeclarationOwned(COMPANY, "dec_1")).resolves.toBe(true);
    expect(mocks.declaration.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "dec_1", companyId: COMPANY },
      })
    );
  });

  it("only treats non-trashed documents as link targets", async () => {
    mocks.document.findFirst.mockResolvedValue(null);
    await expect(isActiveDocumentOwned(COMPANY, "doc_1")).resolves.toBe(false);
    expect(mocks.document.findFirst).toHaveBeenCalledWith({
      where: { id: "doc_1", companyId: COMPANY, deletedAt: null },
      select: { id: true },
    });
  });
});

describe("attachment target validation", () => {
  it("allows COMPANY_FIELD without a row lookup (it targets the caller's own profile)", async () => {
    await expect(
      isAttachmentEntityOwned(COMPANY, "COMPANY_FIELD", "ice")
    ).resolves.toBe(true);
    expect(mocks.declaration.findFirst).not.toHaveBeenCalled();
  });

  it("delegates DECLARATION to the company-scoped declaration check", async () => {
    mocks.declaration.findFirst.mockResolvedValue({ id: "dec_1" });
    await expect(
      isAttachmentEntityOwned(COMPANY, "DECLARATION", "dec_1")
    ).resolves.toBe(true);
  });

  it("rejects a DECLARATION that belongs to another tenant", async () => {
    mocks.declaration.findFirst.mockResolvedValue(null);
    await expect(
      isAttachmentEntityOwned(COMPANY, "DECLARATION", "dec_foreign")
    ).resolves.toBe(false);
  });

  it("delegates PAYMENT, ADMINISTRATIVE_REQUEST and REMINDER", async () => {
    mocks.payment.findFirst.mockResolvedValue({ id: "p1" });
    mocks.administrativeRequest.findFirst.mockResolvedValue({ id: "a1" });
    mocks.reminder.findFirst.mockResolvedValue({ id: "r1" });

    await expect(isAttachmentEntityOwned(COMPANY, "PAYMENT", "p1")).resolves.toBe(true);
    await expect(
      isAttachmentEntityOwned(COMPANY, "ADMINISTRATIVE_REQUEST", "a1")
    ).resolves.toBe(true);
    await expect(isAttachmentEntityOwned(COMPANY, "REMINDER", "r1")).resolves.toBe(true);
  });

  it("rejects unknown entity types instead of defaulting to allow", async () => {
    await expect(
      isAttachmentEntityOwned(COMPANY, "UNKNOWN" as never, "x")
    ).resolves.toBe(false);
  });
});
