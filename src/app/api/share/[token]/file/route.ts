import { NextResponse } from "next/server";
import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { prisma } from "@/lib/database/prisma";
import { readPrivateFile } from "@/lib/storage/adapter";
import { isShareActive } from "@/lib/shares/token";
import { invoicePdfInclude } from "@/lib/invoices/serialize";
import { toInvoicePdfPayload } from "@/lib/invoices/pdf-payload";
import { InvoicePdf } from "@/lib/pdf/invoice-document";
import { loadPartyStatement } from "@/lib/invoices/statement-data";
import { StatementPdf } from "@/lib/pdf/statement-document";
import { resolveCompanyLogo } from "@/lib/pdf/assets";
import { formatDate } from "@/lib/utils/format";
import { checkRateLimit } from "@/lib/auth/rate-limit";

function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const limited = checkRateLimit(`share-file:${clientIp(req)}`, 60, 60_000);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSeconds) } }
    );
  }

  const { token } = await context.params;
  const { searchParams } = new URL(req.url);
  const inline = searchParams.get("inline") === "1";
  const language = searchParams.get("lang") === "en" ? "en" : "fr";

  const share = await prisma.shareLink.findUnique({ where: { token } });
  if (!share) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (!isShareActive(share)) {
    return NextResponse.json({ error: "Link expired or revoked" }, { status: 410 });
  }

  await prisma.shareLink.update({
    where: { id: share.id },
    data: { accessCount: { increment: 1 }, lastAccessedAt: new Date() },
  });

  if (share.scope === "DOCUMENT") {
    const document = await prisma.document.findFirst({
      where: { id: share.entityId, companyId: share.companyId, deletedAt: null },
    });
    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    try {
      const buffer = await readPrivateFile(document.storageKey);
      const safeFilename = encodeURIComponent(document.originalFilename);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": document.mimeType || "application/octet-stream",
          "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${safeFilename}`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
        },
      });
    } catch {
      return NextResponse.json({ error: "File unavailable" }, { status: 404 });
    }
  }

  if (share.scope === "INVOICE") {
    const invoice = await prisma.invoice.findFirst({
      where: { id: share.entityId, companyId: share.companyId },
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
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (share.scope === "PARTY_STATEMENT") {
    const data = await loadPartyStatement(share.companyId, share.entityId);
    if (!data) {
      return NextResponse.json({ error: "Party not found" }, { status: 404 });
    }

    const payload = {
      language: language as "fr" | "en",
      generatedAt: formatDate(new Date(), "dd/MM/yyyy HH:mm"),
      currency: data.currency,
      company: {
        name: data.company.name,
        logo: resolveCompanyLogo(data.company.logo),
        legalName: data.company.tradeName,
        ice: data.company.ice,
        taxIdentifier: data.company.taxIdentifier,
        address: data.company.address,
        city: data.company.city,
        phone: data.company.phone,
        email: data.company.email,
      },
      party: {
        name: data.party.name,
        legalName: data.party.legalName,
        ice: data.party.ice,
        address: data.party.address,
        city: data.party.city,
        email: data.party.email,
      },
      rows: data.statement.rows.map((row) => ({
        number: row.number,
        issueDate: formatDate(row.issueDate),
        dueDate: row.dueDate ? formatDate(row.dueDate) : null,
        status: row.status,
        total: row.total,
        paid: row.paid,
        balance: row.balance,
      })),
      payments: data.statement.payments.map((payment) => ({
        reference: payment.reference,
        paymentDate: formatDate(payment.paymentDate),
        amount: payment.amount,
        method: payment.paymentMethod,
      })),
      totalInvoiced: data.statement.totalInvoiced,
      totalPaid: data.statement.totalPaid,
      balance: data.statement.balance,
    };

    const buffer = await renderToBuffer(
      createElement(StatementPdf, { payload }) as ReactElement<DocumentProps>
    );
    const safeFilename = encodeURIComponent(`releve-${data.party.name}.pdf`);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${safeFilename}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.json({ error: "No file for this link" }, { status: 400 });
}
