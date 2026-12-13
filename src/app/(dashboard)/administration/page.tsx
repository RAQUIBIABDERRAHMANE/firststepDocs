import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { AdministrationClient } from "@/components/administration/administration-client";

export default async function AdministrationPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [requests, logs] = await Promise.all([
    prisma.administrativeRequest.findMany({
      where: { companyId: company.id },
      orderBy: { requestDate: "desc" },
    }),
    prisma.activityLog.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  return (
    <AdministrationClient
      initialRequests={requests.map((r) => ({
        ...r,
        requestDate: r.requestDate.toISOString(),
        decisionDate: r.decisionDate ? r.decisionDate.toISOString() : null,
      }))}
      activityLogs={logs.map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        summary: l.summary,
        createdAt: l.createdAt.toISOString(),
        userName: l.user?.name || l.user?.email || "Système",
      }))}
    />
  );
}
