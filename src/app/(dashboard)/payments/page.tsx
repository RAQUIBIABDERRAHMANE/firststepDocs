import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { PaymentsClient } from "@/components/payments/payments-client";

export default async function PaymentsPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [payments, declarations, documents, attachments, parties] =
    await Promise.all([
    prisma.payment.findMany({
      where: { companyId: company.id },
      include: {
        declaration: { select: { id: true, title: true } },
        party: { select: { id: true, name: true } },
        invoice: { select: { id: true, number: true } },
      },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.declaration.findMany({
      where: { companyId: company.id },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.document.findMany({
      where: { companyId: company.id, deletedAt: null },
      select: { id: true, title: true, originalFilename: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.attachment.findMany({
      where: { companyId: company.id, entityType: "PAYMENT" },
      include: {
        document: { select: { id: true, title: true, originalFilename: true } },
      },
    }),
    prisma.businessParty.findMany({
      where: { companyId: company.id, isArchived: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <PaymentsClient
      initialPayments={payments.map((p) => ({
        ...p,
        amount: Number(p.amount),
        paymentDate: p.paymentDate.toISOString(),
      }))}
      declarations={declarations}
      documents={documents}
      initialAttachments={attachments.map((a) => ({
        id: a.id,
        entityId: a.entityId,
        document: a.document,
      }))}
      parties={parties}
      defaultCurrency={session.user.currency || company.bankCurrency || "MAD"}
    />
  );
}
