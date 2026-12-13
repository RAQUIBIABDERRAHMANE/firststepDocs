import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { DeclarationsClient } from "@/components/declarations/declarations-client";

export default async function DeclarationsPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [declarations, documents, attachments] = await Promise.all([
    prisma.declaration.findMany({
      where: { companyId: company.id },
      orderBy: [{ year: "desc" }, { createdAt: "desc" }],
    }),
    prisma.document.findMany({
      where: { companyId: company.id, deletedAt: null },
      select: { id: true, title: true, originalFilename: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.attachment.findMany({
      where: { companyId: company.id, entityType: "DECLARATION" },
      include: {
        document: { select: { id: true, title: true, originalFilename: true } },
      },
    }),
  ]);

  return (
    <DeclarationsClient
      initialDeclarations={declarations.map((d) => ({
        ...d,
        declarationDate: d.declarationDate ? d.declarationDate.toISOString() : null,
        dueDate: d.dueDate ? d.dueDate.toISOString() : null,
        declaredAmount: d.declaredAmount ? Number(d.declaredAmount) : null,
        paidAmount: d.paidAmount ? Number(d.paidAmount) : null,
      }))}
      documents={documents}
      initialAttachments={attachments.map((a) => ({
        id: a.id,
        entityId: a.entityId,
        document: a.document,
      }))}
      defaultCurrency={session.user.currency || company.bankCurrency || "MAD"}
    />
  );
}
