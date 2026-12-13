import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { SettingsClient } from "@/components/settings/settings-client";

export default async function SettingsPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [user, loginHistory, docAgg, categoriesCount] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        language: true,
        dateFormat: true,
        currency: true,
        timezone: true,
        twoFactorEnabled: true,
      },
    }),
    prisma.loginHistory.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.document.aggregate({
      where: { companyId: company.id, deletedAt: null },
      _sum: { fileSize: true },
      _count: { id: true },
    }),
    prisma.documentCategory.count({
      where: { companyId: company.id },
    }),
  ]);

  return (
    <SettingsClient
      user={user}
      loginHistory={loginHistory.map((h) => ({
        id: h.id,
        success: h.success,
        reason: h.reason,
        createdAt: h.createdAt.toISOString(),
      }))}
      storageStats={{
        documentCount: docAgg._count.id,
        totalBytes: docAgg._sum.fileSize ?? 0,
        categoriesCount,
      }}
    />
  );
}
