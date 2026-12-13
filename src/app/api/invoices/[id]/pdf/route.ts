import { NextResponse } from "next/server";
import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { invoicePdfInclude } from "@/lib/invoices/serialize";
import { toInvoicePdfPayload } from "@/lib/invoices/pdf-payload";
import { InvoicePdf } from "@/lib/pdf/invoice-document";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const { id } = await context.params;
  const { searchParams } = new URL(req.url);
  const inline = searchParams.get("inline") === "1";
  const language = searchParams.get("lang") === "en" ? "en" : "fr";

  const invoice = await prisma.invoice.findFirst({
    where: { id, companyId: company.id },
    include: invoicePdfInclude,
  });
  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const buffer = await renderToBuffer(
    createElement(InvoicePdf, {
      payload: toInvoicePdfPayload(invoice, language),
    }) as ReactElement<DocumentProps>
  );
  const safeFilename = encodeURIComponent(`${invoice.number}.pdf`);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${safeFilename}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
