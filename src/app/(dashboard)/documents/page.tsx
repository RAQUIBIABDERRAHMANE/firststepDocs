import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { DocumentsClient } from "@/components/documents/documents-client";
import { listDocuments } from "@/lib/documents/query";

export default async function DocumentsPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [documentsPage, categories, folders] = await Promise.all([
    listDocuments({ companyId: company.id }),
    prisma.documentCategory.findMany({
      where: { companyId: company.id },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.folder.findMany({
      where: { companyId: company.id },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <DocumentsClient
      initialDocuments={documentsPage.items.map((d) => ({
        ...d,
        issueDate: d.issueDate ? d.issueDate.toISOString() : null,
        expirationDate: d.expirationDate ? d.expirationDate.toISOString() : null,
        createdAt: d.createdAt.toISOString(),
        deletedAt: d.deletedAt ? d.deletedAt.toISOString() : null,
        versions: d.versions.map((v) => ({
          ...v,
          createdAt: v.createdAt.toISOString(),
        })),
      }))}
      initialNextCursor={documentsPage.nextCursor}
      initialCategories={categories}
      initialFolders={folders}
    />
  );
}
