/**
 * Pagination limits for document listings. Kept free of database imports so it
 * can be unit tested without a database connection.
 */

export const DOCUMENT_PAGE_SIZE = 50;
export const MAX_DOCUMENT_PAGE_SIZE = 200;

export function clampDocumentLimit(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return DOCUMENT_PAGE_SIZE;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DOCUMENT_PAGE_SIZE;
  return Math.min(Math.max(Math.trunc(parsed), 1), MAX_DOCUMENT_PAGE_SIZE);
}
