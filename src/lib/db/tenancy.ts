import { prisma } from "@/lib/database/prisma";

/**
 * Tenancy guards for client-supplied foreign keys.
 *
 * Prisma foreign keys only prove that a row exists — not that it belongs to the
 * caller's company. Without these checks a document in company A can point at a
 * category or folder owned by company B, and a payment can reference another
 * tenant's declaration. Every FK that arrives from a request body must pass
 * through one of these before it is written.
 */

export type AttachmentEntityTypeValue =
  | "COMPANY_FIELD"
  | "DECLARATION"
  | "PAYMENT"
  | "ADMINISTRATIVE_REQUEST"
  | "REMINDER"
  | "BUSINESS_PARTY"
  | "INVOICE";

export async function isCategoryOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.documentCategory.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isFolderOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.folder.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isDeclarationOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.declaration.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isPaymentOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.payment.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isAdministrativeRequestOwned(
  companyId: string,
  id: string
): Promise<boolean> {
  const row = await prisma.administrativeRequest.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isReminderOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.reminder.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isPartyOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.businessParty.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isInvoiceOwned(companyId: string, id: string): Promise<boolean> {
  const row = await prisma.invoice.findFirst({
    where: { id, companyId },
    select: { id: true },
  });
  return row !== null;
}

export async function isActiveDocumentOwned(
  companyId: string,
  id: string
): Promise<boolean> {
  const row = await prisma.document.findFirst({
    where: { id, companyId, deletedAt: null },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Validates the target of a document attachment. `COMPANY_FIELD` targets a field
 * of the caller's own company record, so there is no separate row to check.
 */
export async function isAttachmentEntityOwned(
  companyId: string,
  entityType: AttachmentEntityTypeValue,
  entityId: string
): Promise<boolean> {
  switch (entityType) {
    case "COMPANY_FIELD":
      return true;
    case "DECLARATION":
      return isDeclarationOwned(companyId, entityId);
    case "PAYMENT":
      return isPaymentOwned(companyId, entityId);
    case "ADMINISTRATIVE_REQUEST":
      return isAdministrativeRequestOwned(companyId, entityId);
    case "REMINDER":
      return isReminderOwned(companyId, entityId);
    case "BUSINESS_PARTY":
      return isPartyOwned(companyId, entityId);
    case "INVOICE":
      return isInvoiceOwned(companyId, entityId);
    default:
      return false;
  }
}
