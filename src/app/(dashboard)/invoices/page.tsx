import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { invoiceInclude, serializeInvoice } from "@/lib/invoices/serialize";
import { InvoicesClient } from "@/components/invoices/invoices-client";

export default async function InvoicesPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const [invoices, parties] = await Promise.all([
    prisma.invoice.findMany({
      where: { companyId: company.id },
      include: invoiceInclude,
      orderBy: { issueDate: "desc" },
    }),
    prisma.businessParty.findMany({
      where: { companyId: company.id, isArchived: false },
      select: { id: true, name: true, type: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <InvoicesClient
      initialInvoices={invoices.map((invoice) => serializeInvoice(invoice))}
      parties={parties}
      defaultCurrency={session.user.currency || company.bankCurrency || "MAD"}
    />
  );
}
