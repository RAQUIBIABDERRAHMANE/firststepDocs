import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import {
  ADMIN_ROLES,
  ALL_ROLES,
  guard,
  isRoleAllowed,
  unauthorized,
} from "@/lib/auth/authorize";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { CompanyReportPdf, ReportType } from "@/lib/pdf/report-document";
import { resolveCompanyLogo } from "@/lib/pdf/assets";
import { logActivity } from "@/services/activity-log";

const VALID_TYPES = new Set<ReportType>([
  "complete_profile",
  "identification_summary",
  "document_inventory",
  "payment_history",
  "tax_declarations",
  "administrative_history",
  "upcoming_deadlines",
  "annual_summary",
]);

export async function GET(req: Request) {
  const session = await requireApiAuth();
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, ALL_ROLES);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const typeParam = (searchParams.get("type") ?? "complete_profile") as ReportType;
  const reportType: ReportType = VALID_TYPES.has(typeParam)
    ? typeParam
    : "complete_profile";
  const lang = searchParams.get("lang") === "en" ? "en" : "fr";
  const includeSensitive = searchParams.get("sensitive") === "true";
  const inline = searchParams.get("inline") === "1";
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  // CIN / RIB / bank details are admin-only, whatever the report type.
  if (includeSensitive && !isRoleAllowed(auth.ctx.role, ADMIN_ROLES)) {
    return NextResponse.json(
      { error: "Sensitive fields require ADMIN access" },
      { status: 403 }
    );
  }

  const { company } = auth.ctx;

  const dateFilter =
    startDate || endDate
      ? {
          ...(startDate ? { gte: new Date(startDate) } : {}),
          ...(endDate ? { lte: new Date(endDate) } : {}),
        }
      : undefined;

  const [documents, payments, declarations, adminRequests, reminders] =
    await Promise.all([
      prisma.document.findMany({
        where: {
          companyId: company.id,
          deletedAt: null,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        include: { category: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.payment.findMany({
        where: {
          companyId: company.id,
          ...(dateFilter ? { paymentDate: dateFilter } : {}),
        },
        orderBy: { paymentDate: "desc" },
      }),
      prisma.declaration.findMany({
        where: {
          companyId: company.id,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        orderBy: [{ year: "desc" }, { createdAt: "desc" }],
      }),
      prisma.administrativeRequest.findMany({
        where: {
          companyId: company.id,
          ...(dateFilter ? { requestDate: dateFilter } : {}),
        },
        orderBy: { requestDate: "desc" },
      }),
      prisma.reminder.findMany({
        where: {
          companyId: company.id,
          ...(dateFilter ? { dueDate: dateFilter } : {}),
        },
        orderBy: { dueDate: "asc" },
      }),
    ]);

  const buffer = await renderToBuffer(
    CompanyReportPdf({
      data: {
        reportType,
        language: lang,
        includeSensitive,
        generatedAt: formatDate(new Date(), "dd/MM/yyyy HH:mm", lang),
        dateRangeLabel:
          startDate || endDate
            ? `${startDate || "..."} → ${endDate || "..."}`
            : lang === "fr"
            ? "Toutes les dates"
            : "All dates",
        company: {
          name: company.name,
          logo: resolveCompanyLogo(company.logo),
          tradeName: company.tradeName,
          legalForm: company.legalForm,
          activity: company.activity,
          status: company.status,
          registrationNumber: company.registrationNumber,
          ice: company.ice,
          taxIdentifier: company.taxIdentifier,
          professionalTaxNumber: company.professionalTaxNumber,
          cnssNumber: company.cnssNumber,
          cnssStatus: company.cnssStatus,
          country: company.country,
          city: company.city,
          address: company.address,
          email: company.email,
          phone: company.phone,
          ownerName: company.ownerName,
          ownerCIN: includeSensitive ? company.ownerCIN : null,
          bankName: includeSensitive ? company.bankName : null,
          rib: includeSensitive ? company.rib : null,
        },
        documents: documents.map((d) => ({
          title: d.title,
          category: d.category?.name ?? "—",
          filename: d.originalFilename,
          expirationDate: formatDate(d.expirationDate, "dd/MM/yyyy", lang),
        })),
        payments: payments.map((p) => ({
          reference: p.reference,
          title: p.title,
          category: p.category,
          date: formatDate(p.paymentDate, "dd/MM/yyyy", lang),
          amount: formatCurrency(Number(p.amount), p.currency),
          status: p.status,
        })),
        declarations: declarations.map((d) => ({
          title: d.title,
          type: d.type,
          period: `${d.period} ${d.year}`,
          declaredAmount: formatCurrency(
            d.declaredAmount ? Number(d.declaredAmount) : null,
            d.currency
          ),
          paidAmount: formatCurrency(
            d.paidAmount ? Number(d.paidAmount) : null,
            d.currency
          ),
          status: d.status,
        })),
        adminRequests: adminRequests.map((r) => ({
          reference: r.reference ?? "—",
          title: r.title,
          type: r.type,
          requestDate: formatDate(r.requestDate, "dd/MM/yyyy", lang),
          status: r.status,
        })),
        reminders: reminders.map((rem) => ({
          title: rem.title,
          category: rem.category,
          dueDate: formatDate(rem.dueDate, "dd/MM/yyyy", lang),
          priority: rem.priority,
          status: rem.status,
        })),
      },
    })
  );

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "REPORT_GENERATED",
    entityType: "Report",
    summary: `Rapport PDF généré : ${reportType}`,
  });

  const filename = `company-hub-${reportType}.pdf`;
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
