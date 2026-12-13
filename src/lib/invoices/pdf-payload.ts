import { serializeInvoice, type InvoicePdfRecord } from "./serialize";
import type { InvoicePdfPayload } from "@/lib/pdf/invoice-document";
import { resolveCompanyLogo } from "@/lib/pdf/assets";
import { formatDate } from "@/lib/utils/format";

/** One mapping, shared by the authenticated PDF route and the public share link. */
export function toInvoicePdfPayload(
  invoice: InvoicePdfRecord,
  language: "fr" | "en" = "fr"
): InvoicePdfPayload {
  const serialized = serializeInvoice(invoice);

  return {
    type: invoice.type as "INVOICE" | "QUOTE",
    number: invoice.number,
    issueDate: formatDate(invoice.issueDate, "dd/MM/yyyy"),
    dueDate: invoice.dueDate ? formatDate(invoice.dueDate, "dd/MM/yyyy") : null,
    currency: invoice.currency,
    notes: invoice.notes,
    language,
    company: {
      name: invoice.company.name,
      logo: resolveCompanyLogo(invoice.company.logo),
      legalName: invoice.company.tradeName,
      ice: invoice.company.ice,
      taxIdentifier: invoice.company.taxIdentifier,
      address: invoice.company.address,
      city: invoice.company.city,
      phone: invoice.company.phone,
      email: invoice.company.email,
      bankName: invoice.company.bankName,
      rib: invoice.company.rib,
    },
    party: serialized.party,
    lines: serialized.lines,
    subtotal: serialized.subtotal,
    taxTotal: serialized.taxTotal,
    total: serialized.total,
    paidAmount: serialized.paidAmount,
  };
}
