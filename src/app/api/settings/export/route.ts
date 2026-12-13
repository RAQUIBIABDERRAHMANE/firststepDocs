import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import { logActivity } from "@/services/activity-log";

export async function GET() {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;

  const [documents, declarations, payments, administrativeRequests, reminders, categories] =
    await Promise.all([
      prisma.document.findMany({ where: { companyId: company.id, deletedAt: null } }),
      prisma.declaration.findMany({ where: { companyId: company.id } }),
      prisma.payment.findMany({ where: { companyId: company.id } }),
      prisma.administrativeRequest.findMany({ where: { companyId: company.id } }),
      prisma.reminder.findMany({ where: { companyId: company.id } }),
      prisma.documentCategory.findMany({ where: { companyId: company.id } }),
    ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    company,
    categories,
    documents: documents.map((d) => ({
      id: d.id,
      title: d.title,
      originalFilename: d.originalFilename,
      mimeType: d.mimeType,
      fileSize: d.fileSize,
      issueDate: d.issueDate,
      expirationDate: d.expirationDate,
      createdAt: d.createdAt,
    })),
    declarations,
    payments,
    administrativeRequests,
    reminders,
  };

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DATA_EXPORTED",
    entityType: "Company",
    entityId: company.id,
    summary: "Export JSON complet des données de l'entreprise effectué",
  });

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="company-hub-backup-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
