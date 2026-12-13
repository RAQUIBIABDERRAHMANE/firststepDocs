import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (query.length < 2) {
    return NextResponse.json({
      company: [],
      documents: [],
      payments: [],
      declarations: [],
      administrativeRequests: [],
      reminders: [],
      parties: [],
      invoices: [],
    });
  }

  const company = await getActiveCompany(session.user.id);

  const [
    documents,
    payments,
    declarations,
    administrativeRequests,
    reminders,
    parties,
    invoices,
  ] = await Promise.all([
      prisma.document.findMany({
        where: {
          companyId: company.id,
          deletedAt: null,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { originalFilename: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
            {
              tags: {
                some: {
                  tag: { name: { contains: query, mode: "insensitive" } },
                },
              },
            },
          ],
        },
        select: {
          id: true,
          title: true,
          originalFilename: true,
          mimeType: true,
          category: { select: { name: true } },
        },
        take: 6,
      }),
      prisma.payment.findMany({
        where: {
          companyId: company.id,
          OR: [
            { reference: { contains: query, mode: "insensitive" } },
            { title: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } },
            { invoiceReference: { contains: query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          reference: true,
          title: true,
          amount: true,
          currency: true,
          status: true,
        },
        take: 6,
      }),
      prisma.declaration.findMany({
        where: {
          companyId: company.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { reference: { contains: query, mode: "insensitive" } },
            { type: { contains: query, mode: "insensitive" } },
            { period: { contains: query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          type: true,
          year: true,
          period: true,
          status: true,
        },
        take: 6,
      }),
      prisma.administrativeRequest.findMany({
        where: {
          companyId: company.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { reference: { contains: query, mode: "insensitive" } },
            { type: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          reference: true,
          title: true,
          type: true,
          status: true,
        },
        take: 6,
      }),
      prisma.reminder.findMany({
        where: {
          companyId: company.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          title: true,
          dueDate: true,
          priority: true,
          status: true,
        },
        take: 6,
      }),
      prisma.businessParty.findMany({
        where: {
          companyId: company.id,
          isArchived: false,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { legalName: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { ice: { contains: query, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, type: true },
        take: 6,
      }),
      prisma.invoice.findMany({
        where: {
          companyId: company.id,
          OR: [
            { number: { contains: query, mode: "insensitive" } },
            { party: { name: { contains: query, mode: "insensitive" } } },
          ],
        },
        select: {
          id: true,
          number: true,
          type: true,
          status: true,
          total: true,
          currency: true,
        },
        take: 6,
      }),
    ]);

  const companyMatches: Array<{ label: string; value: string }> = [];
  const qLower = query.toLowerCase();
  const searchableFields: Array<[string, string | null | undefined]> = [
    ["Raison sociale", company.name],
    ["Nom commercial", company.tradeName],
    ["ICE", company.ice],
    ["Identifiant Fiscal (IF)", company.taxIdentifier],
    ["Taxe Professionnelle (TP)", company.professionalTaxNumber],
    ["Numéro CNSS", company.cnssNumber],
    ["Registre de Commerce", company.registrationNumber],
    ["Dirigeant", company.ownerName],
    ["Ville", company.city],
  ];

  for (const [label, val] of searchableFields) {
    if (val && val.toLowerCase().includes(qLower)) {
      companyMatches.push({ label, value: val });
    }
  }

  return NextResponse.json({
    company: companyMatches,
    documents,
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    declarations,
    administrativeRequests,
    reminders,
    parties,
    invoices: invoices.map((invoice) => ({
      ...invoice,
      total: Number(invoice.total),
    })),
  });
}
