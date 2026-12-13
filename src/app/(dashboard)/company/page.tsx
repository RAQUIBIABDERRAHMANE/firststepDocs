import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { CompanyProfileClient } from "@/components/company/company-profile-client";

export default async function CompanyPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [documents, attachments, activities] = await Promise.all([
    prisma.document.findMany({
      where: { companyId: company.id, deletedAt: null },
      select: { id: true, title: true, originalFilename: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.attachment.findMany({
      where: { companyId: company.id, entityType: "COMPANY_FIELD" },
      include: {
        document: {
          select: { id: true, title: true, originalFilename: true },
        },
      },
    }),
    prisma.activityLog.findMany({
      where: { companyId: company.id, entityType: "Company" },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  return (
    <CompanyProfileClient
      initialCompany={{
        ...company,
        registrationDate: company.registrationDate
          ? company.registrationDate.toISOString()
          : null,
        cnssRegistrationDate: company.cnssRegistrationDate
          ? company.cnssRegistrationDate.toISOString()
          : null,
        socialLinks: (company.socialLinks as Record<string, string> | null) ?? null,
        verifiedFields: (company.verifiedFields as Record<string, boolean> | null) ?? null,
        sectionNotes: (company.sectionNotes as Record<string, string> | null) ?? null,
        updatedAt: company.updatedAt.toISOString(),
      }}
      documents={documents}
      initialAttachments={attachments.map((a) => ({
        id: a.id,
        entityId: a.entityId,
        document: a.document,
      }))}
      activities={activities.map((a) => ({
        id: a.id,
        action: a.action,
        summary: a.summary,
        createdAt: a.createdAt.toISOString(),
        userName: a.user?.name || a.user?.email || "Système",
      }))}
    />
  );
}
