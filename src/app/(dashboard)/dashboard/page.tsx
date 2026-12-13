import Link from "next/link";
import { differenceInCalendarDays } from "date-fns";
import {
  FileText,
  CreditCard,
  CalendarClock,
  ClipboardList,
  Activity,
  Plus,
  Building2,
  ArrowUpRight,
  FileBarChart2,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/reui/badge";
import { Button } from "@/components/ui/button";
import {
  PageEnter,
  StatCurrency,
  StatValue,
} from "@/components/motion/premium";

export default async function DashboardPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);
  const lang = (session.user.language as "fr" | "en" | "ar") || "fr";
  const currency = session.user.currency || company.bankCurrency || "MAD";

  const [
    documentsCount,
    paymentAgg,
    upcomingReminders,
    pendingAdminCount,
    recentActivities,
    openInvoices,
  ] = await Promise.all([
    prisma.document.count({
      where: { companyId: company.id, deletedAt: null },
    }),
    prisma.payment.aggregate({
      where: { companyId: company.id, status: "PAID" },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.reminder.findMany({
      where: {
        companyId: company.id,
        status: { in: ["PENDING", "OVERDUE"] },
      },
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
      include: {
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.invoice.findMany({
      where: {
        companyId: company.id,
        type: "INVOICE",
        status: { not: "CANCELLED" },
      },
      select: { total: true, payments: { select: { amount: true } } },
    }),
  ]);

  const totalPaymentsAmount = Number(paymentAgg._sum.amount ?? 0);
  const unpaidBalances = openInvoices
    .map(
      (invoice) =>
        Number(invoice.total) -
        invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0)
    )
    .filter((balance) => balance > 0.005);
  const unpaidCount = unpaidBalances.length;
  const unpaidAmount =
    Math.round(unpaidBalances.reduce((sum, balance) => sum + balance, 0) * 100) / 100;
  const now = new Date();

  const priorityBadgeVariant = (priority: string) =>
    priority === "CRITICAL"
      ? "destructive-light"
      : priority === "HIGH"
        ? "warning-light"
        : priority === "MEDIUM"
          ? "info-light"
          : "outline";

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {company.name}
            </h1>
            <Badge variant="outline">
              {company.status || "Statut non défini"}
            </Badge>
          </div>
          <p className="text-sm text-[#64748B]">
            Bienvenue, {session.user.name || session.user.email} —{" "}
            {formatDate(now, "EEEE d MMMM yyyy", lang)}
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/documents?action=upload">
            <Button size="sm" className="bg-[#0066FF] hover:bg-[#0052CC] text-white">
              <Plus className="mr-1.5 h-4 w-4" />
              Ajouter un document
            </Button>
          </Link>
          <Link href="/payments?action=new">
            <Button size="sm" variant="outline" className="border-[#E2E8F0] bg-white">
              <Plus className="mr-1.5 h-4 w-4" />
              Paiement
            </Button>
          </Link>
          <Link href="/reminders?action=new">
            <Button size="sm" variant="outline" className="border-[#E2E8F0] bg-white">
              <Plus className="mr-1.5 h-4 w-4" />
              Rappel
            </Button>
          </Link>
          <Link href="/company">
            <Button size="sm" variant="outline" className="border-[#E2E8F0] bg-white">
              <Building2 className="mr-1.5 h-4 w-4" />
              Modifier entreprise
            </Button>
          </Link>
          <Link href="/reports">
            <Button size="sm" variant="outline" className="border-[#E2E8F0] bg-white">
              <FileBarChart2 className="mr-1.5 h-4 w-4" />
              Rapport PDF
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Documents archivés
            </CardTitle>
            <FileText className="h-4 w-4 text-[#0066FF]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A]">
              <StatValue value={documentsCount} />
            </div>
            <Link
              href="/documents"
              className="mt-1 inline-flex items-center text-xs text-[#0066FF] hover:underline"
            >
              Voir l&apos;archive <ArrowUpRight className="ml-0.5 h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Total des paiements
            </CardTitle>
            <CreditCard className="h-4 w-4 text-[#10B981]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A] truncate">
              <StatCurrency value={totalPaymentsAmount} currency={currency} />
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              {paymentAgg._count.id} paiement(s) réglé(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Échéances à venir
            </CardTitle>
            <CalendarClock className="h-4 w-4 text-[#F59E0B]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A]">
              <StatValue value={upcomingReminders.length} />
            </div>
            <Link
              href="/reminders"
              className="mt-1 inline-flex items-center text-xs text-[#0066FF] hover:underline"
            >
              Calendrier <ArrowUpRight className="ml-0.5 h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Demandes en cours
            </CardTitle>
            <ClipboardList className="h-4 w-4 text-[#06B6D4]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A]">
              <StatValue value={pendingAdminCount} />
            </div>
            <Link
              href="/administration"
              className="mt-1 inline-flex items-center text-xs text-[#0066FF] hover:underline"
            >
              Suivi administratif <ArrowUpRight className="ml-0.5 h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Factures impayées
            </CardTitle>
            <FileBarChart2 className="h-4 w-4 text-[#EF4444]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A]">
              <StatValue value={unpaidCount} />
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              {formatCurrency(unpaidAmount, currency)} en attente
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-medium text-[#64748B]">
              Activités récentes
            </CardTitle>
            <Activity className="h-4 w-4 text-[#64748B]" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold text-[#0F172A]">
              <StatValue value={recentActivities.length} />
            </div>
            <p className="mt-1 text-xs text-[#64748B]">
              Journal interne d&apos;audit
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Company Overview + Upcoming Deadlines */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <CardTitle className="text-base font-semibold text-[#0F172A]">
                Aperçu de l&apos;entreprise
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B]">
                Identifiants légaux, fiscaux et administratifs enregistrés
              </CardDescription>
            </div>
            <Link href="/company">
              <Button variant="ghost" size="sm" className="text-xs text-[#0066FF]">
                Gérer
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            <dl className="divide-y divide-[#E2E8F0] text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Raison sociale</dt>
                <dd className="font-medium text-[#0F172A]">{company.name}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Dirigeant / Gérant</dt>
                <dd className="font-medium text-[#0F172A]">
                  {company.ownerName || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">ICE</dt>
                <dd className="font-mono text-xs font-medium text-[#0F172A]">
                  {company.ice || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Identifiant Fiscal (IF)</dt>
                <dd className="font-mono text-xs font-medium text-[#0F172A]">
                  {company.taxIdentifier || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Taxe Professionnelle (TP)</dt>
                <dd className="font-mono text-xs font-medium text-[#0F172A]">
                  {company.professionalTaxNumber || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Numéro CNSS</dt>
                <dd className="font-mono text-xs font-medium text-[#0F172A]">
                  {company.cnssNumber || "Non applicable / Non renseigné"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#64748B]">Statut d&apos;immatriculation</dt>
                <dd>
                  <Badge variant="outline">
                    <ShieldCheck className="mr-1 h-3 w-3 text-success" />
                    {company.registrationStatus || "À compléter"}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Upcoming Deadlines */}
        <Card className="lg:col-span-7 border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] pb-4">
            <div>
              <CardTitle className="text-base font-semibold text-[#0F172A]">
                Prochaines échéances
              </CardTitle>
              <CardDescription className="text-xs text-[#64748B]">
                Rappels fiscaux, paiements et expirations de documents
              </CardDescription>
            </div>
            <Link href="/reminders">
              <Button variant="ghost" size="sm" className="text-xs text-[#0066FF]">
                Tout voir
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {upcomingReminders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <CalendarClock className="h-8 w-8 text-[#64748B]/50 mb-2" />
                <p className="text-sm font-medium text-[#0F172A]">
                  Aucune échéance planifiée
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Ajoutez vos échéances fiscales, paiements ou renouvellements pour être alerté.
                </p>
                <Link href="/reminders?action=new" className="mt-3">
                  <Button size="sm" variant="outline" className="border-[#E2E8F0]">
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Créer un rappel
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                  {upcomingReminders.map((rem) => {
                  const daysRemaining = differenceInCalendarDays(rem.dueDate, now);
                  return (
                    <div
                      key={rem.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0F172A] truncate">
                          {rem.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#64748B]">
                          <span>{formatDate(rem.dueDate, "dd/MM/yyyy", lang)}</span>
                          <span>•</span>
                          <span>{rem.category}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={priorityBadgeVariant(rem.priority)}>
                          {rem.priority}
                        </Badge>
                        <Badge
                          variant={
                            daysRemaining < 0
                              ? "destructive-light"
                              : daysRemaining <= 7
                                ? "warning-light"
                                : "outline"
                          }
                        >
                          {daysRemaining < 0
                            ? `En retard (${Math.abs(daysRemaining)}j)`
                            : daysRemaining === 0
                            ? "Aujourd'hui"
                            : `J-${daysRemaining}`}
                        </Badge>
                      </div>
                    </div>
                  );
                  })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="border-[#E2E8F0] bg-white shadow-none">
        <CardHeader className="border-b border-[#E2E8F0] pb-4">
          <CardTitle className="text-base font-semibold text-[#0F172A]">
            Journal d&apos;activité récente
          </CardTitle>
          <CardDescription className="text-xs text-[#64748B]">
            Historique interne des opérations effectuées dans Company Hub
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {recentActivities.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#64748B]">
              Aucune activité enregistrée pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
                {recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Badge variant="secondary" size="sm" className="font-mono">
                      {act.entityType}
                    </Badge>
                    <span className="text-[#0F172A] truncate">{act.summary}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#64748B] shrink-0">
                    <span>{act.user?.name || act.user?.email || "Système"}</span>
                    <span>•</span>
                    <span>{formatDate(act.createdAt, "dd/MM/yyyy HH:mm", lang)}</span>
                  </div>
                </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </PageEnter>
  );
}
