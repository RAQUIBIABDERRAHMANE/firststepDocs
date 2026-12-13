import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";

/**
 * Everything the mobile home screen needs in one round trip, mirroring
 * src/app/(dashboard)/dashboard/page.tsx. Values are pre-formatted only where
 * the web UI formats them (nothing locale-dependent is decided here).
 */
export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);

  const [
    documentsCount,
    paymentAgg,
    upcomingReminders,
    pendingAdminCount,
    recentActivities,
    openInvoices,
    unreadNotifications,
  ] = await Promise.all([
    prisma.document.count({ where: { companyId: company.id, deletedAt: null } }),
    prisma.payment.aggregate({
      where: { companyId: company.id, status: "PAID" },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.reminder.findMany({
      where: { companyId: company.id, status: { in: ["PENDING", "OVERDUE"] } },
      orderBy: { dueDate: "asc" },
      take: 6,
    }),
    prisma.administrativeRequest.count({
      where: {
        companyId: company.id,
        status: { in: ["DRAFT", "SUBMITTED", "UNDER_REVIEW"] },
      },
    }),
    prisma.activityLog.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { user: { select: { name: true, email: true } } },
    }),
    prisma.invoice.findMany({
      where: {
        companyId: company.id,
        type: "INVOICE",
        status: { not: "CANCELLED" },
      },
      select: { total: true, payments: { select: { amount: true } } },
    }),
    prisma.notification.count({
      where: { userId: session.user.id, companyId: company.id, readAt: null },
    }),
  ]);

  const unpaidBalances = openInvoices
    .map(
      (invoice) =>
        Number(invoice.total) -
        invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    )
    .filter((balance) => balance > 0.005);

  const currency = session.user.currency || company.bankCurrency || "MAD";

  return NextResponse.json({
    company: { id: company.id, name: company.name, status: company.status },
    stats: {
      documentsCount,
      paymentsTotal: Number(paymentAgg._sum.amount ?? 0),
      paymentsCount: paymentAgg._count.id,
      unpaidInvoiceCount: unpaidBalances.length,
      unpaidInvoiceAmount:
        Math.round(unpaidBalances.reduce((sum, b) => sum + b, 0) * 100) / 100,
      pendingAdministrativeCount: pendingAdminCount,
      unreadNotificationCount: unreadNotifications,
      currency,
    },
    upcomingReminders: upcomingReminders.map((rem) => ({
      id: rem.id,
      title: rem.title,
      description: rem.description,
      category: rem.category,
      priority: rem.priority,
      status: rem.status,
      dueDate: rem.dueDate.toISOString(),
    })),
    recentActivities: recentActivities.map((act) => ({
      id: act.id,
      action: act.action,
      entityType: act.entityType,
      summary: act.summary,
      createdAt: act.createdAt.toISOString(),
      userName: act.user?.name ?? act.user?.email ?? "Système",
    })),
  });
}
