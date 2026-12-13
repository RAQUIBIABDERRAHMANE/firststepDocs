import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/database/prisma";
import { DOCUMENT_PAGE_SIZE } from "@/lib/documents/pagination";

export {
  DOCUMENT_PAGE_SIZE,
  MAX_DOCUMENT_PAGE_SIZE,
  clampDocumentLimit,
} from "@/lib/documents/pagination";

/**
 * Paginated document listing, shared by `GET /api/documents` and the documents
 * page so the two never drift.
 *
 * The projection deliberately omits `storageKey` (M12): clients address files
 * through `/api/documents/[id]/download`, never through internal paths.
 */

export const documentListSelect = Prisma.validator<Prisma.DocumentSelect>()({
  id: true,
  title: true,
  description: true,
  originalFilename: true,
  mimeType: true,
  fileSize: true,
  categoryId: true,
  folderId: true,
  issueDate: true,
  expirationDate: true,
  warningDays: true,
  currentVersion: true,
  createdAt: true,
  deletedAt: true,
  category: {
    select: { id: true, name: true, slug: true, color: true, isDefault: true },
  },
  folder: {
    select: { id: true, name: true, parentId: true },
  },
  tags: {
    select: { tag: { select: { id: true, name: true } } },
  },
  versions: {
    select: {
      id: true,
      versionNumber: true,
      originalFilename: true,
      fileSize: true,
      createdAt: true,
    },
    orderBy: { versionNumber: "desc" },
  },
});

export interface ListDocumentsOptions {
  companyId: string;
  trash?: boolean;
  categoryId?: string | null;
  folderId?: string | null;
  q?: string | null;
  cursor?: string | null;
  limit?: number;
}

export async function listDocuments({
  companyId,
  trash = false,
  categoryId,
  folderId,
  q,
  cursor,
  limit = DOCUMENT_PAGE_SIZE,
}: ListDocumentsOptions) {
  const rows = await prisma.document.findMany({
    where: {
      companyId,
      deletedAt: trash ? { not: null } : null,
      ...(categoryId ? { categoryId } : {}),
      ...(folderId ? { folderId } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { originalFilename: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: documentListSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;

  return {
    items,
    nextCursor: hasMore ? items[items.length - 1].id : null,
  };
}
