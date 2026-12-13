import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/database/prisma";
import { isShareActive } from "@/lib/shares/token";
import { invoiceInclude, serializeInvoice } from "@/lib/invoices/serialize";
import { loadPartyStatement } from "@/lib/invoices/statement-data";
import {
  formatCurrency,
  formatDate,
  formatFileSize,
} from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Document partagé — Company Hub",
  robots: { index: false, follow: false },
};

function Shell({
  company,
  children,
}: {
  company: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-2xl space-y-4">
        <div className="flex items-center gap-2 text-sm text-[#64748B]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0066FF] text-xs font-semibold text-white">
            CH
          </span>
          {company} — Company Hub
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          {children}
        </div>
        <p className="text-center text-xs text-[#64748B]">
          Lien de consultation privé. Ne le transférez qu&apos;aux personnes concernées.
        </p>
      </div>
    </div>
  );
}

function Expired({ company }: { company: string }) {
  return (
    <Shell company={company}>
      <h1 className="text-lg font-semibold text-[#0F172A]">
        Ce lien n&apos;est plus valide
      </h1>
      <p className="mt-2 text-sm text-[#64748B]">
        Il a expiré ou a été révoqué par son auteur. Demandez un nouveau lien.
      </p>
    </Shell>
  );
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const share = await prisma.shareLink.findUnique({
    where: { token },
    include: { company: { select: { name: true } } },
  });

  if (!share) notFound();
  if (!isShareActive(share)) return <Expired company={share.company.name} />;

  if (share.scope === "DOCUMENT") {
    const document = await prisma.document.findFirst({
      where: {
        id: share.entityId,
        companyId: share.companyId,
        deletedAt: null,
      },
    });
    if (!document) notFound();

    return (
      <Shell company={share.company.name}>
        <h1 className="text-lg font-semibold text-[#0F172A]">{document.title}</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {document.originalFilename} · {formatFileSize(document.fileSize)}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-[#64748B]">Émis le</dt>
            <dd className="text-[#0F172A]">{formatDate(document.issueDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Expire le</dt>
            <dd className="text-[#0F172A]">{formatDate(document.expirationDate)}</dd>
          </div>
        </dl>
        {document.description ? (
          <p className="mt-4 text-sm text-[#64748B]">{document.description}</p>
        ) : null}
        <a
          href={`/api/share/${token}/file`}
          className="mt-6 inline-flex h-9 items-center rounded-md bg-[#0066FF] px-4 text-sm font-medium text-white hover:bg-[#0052CC]"
        >
          Télécharger le document
        </a>
      </Shell>
    );
  }

  if (share.scope === "INVOICE") {
    const invoice = await prisma.invoice.findFirst({
      where: { id: share.entityId, companyId: share.companyId },
      include: invoiceInclude,
    });
    if (!invoice) notFound();

    const data = serializeInvoice(invoice);
    const label = invoice.type === "QUOTE" ? "Devis" : "Facture";

    return (
      <Shell company={share.company.name}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold text-[#0F172A]">
              {label} {data.number}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              {data.party?.name ?? "—"} · {formatDate(data.issueDate)}
            </p>
          </div>
          <span className="rounded-full border border-[#E2E8F0] px-2.5 py-0.5 text-xs font-medium text-[#64748B]">
            {data.status}
          </span>
        </div>

        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-left text-xs text-[#64748B]">
              <th className="pb-2">Description</th>
              <th className="pb-2 text-right">Qté</th>
              <th className="pb-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line) => (
              <tr key={line.id} className="border-b border-[#E2E8F0]">
                <td className="py-2 text-[#0F172A]">{line.description}</td>
                <td className="py-2 text-right tabular-nums">{line.quantity}</td>
                <td className="py-2 text-right tabular-nums">
                  {formatCurrency(line.lineTotal, data.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between text-[#64748B]">
            <span>Sous-total</span>
            <span className="tabular-nums">
              {formatCurrency(data.subtotal, data.currency)}
            </span>
          </div>
          <div className="flex justify-between text-[#64748B]">
            <span>TVA</span>
            <span className="tabular-nums">
              {formatCurrency(data.taxTotal, data.currency)}
            </span>
          </div>
          <div className="flex justify-between border-t border-[#0F172A] pt-1 font-semibold text-[#0F172A]">
            <span>Total</span>
            <span className="tabular-nums">
              {formatCurrency(data.total, data.currency)}
            </span>
          </div>
        </div>

        <a
          href={`/api/share/${token}/file?inline=1`}
          className="mt-6 inline-flex h-9 items-center rounded-md bg-[#0066FF] px-4 text-sm font-medium text-white hover:bg-[#0052CC]"
        >
          Ouvrir le PDF
        </a>
      </Shell>
    );
  }

  if (share.scope === "DECLARATION") {
    const declaration = await prisma.declaration.findFirst({
      where: { id: share.entityId, companyId: share.companyId },
    });
    if (!declaration) notFound();

    return (
      <Shell company={share.company.name}>
        <h1 className="text-lg font-semibold text-[#0F172A]">
          {declaration.title}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {declaration.type} · {declaration.period} {declaration.year}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-[#64748B]">Référence</dt>
            <dd className="text-[#0F172A]">{declaration.reference || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Statut</dt>
            <dd className="text-[#0F172A]">{declaration.status}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Montant déclaré</dt>
            <dd className="text-[#0F172A]">
              {declaration.declaredAmount
                ? formatCurrency(Number(declaration.declaredAmount), declaration.currency)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#64748B]">Montant payé</dt>
            <dd className="text-[#0F172A]">
              {declaration.paidAmount
                ? formatCurrency(Number(declaration.paidAmount), declaration.currency)
                : "—"}
            </dd>
          </div>
        </dl>
      </Shell>
    );
  }

  if (share.scope === "PARTY_STATEMENT") {
    const data = await loadPartyStatement(share.companyId, share.entityId);
    if (!data) notFound();

    const { party, statement, currency } = data;
    const statusLabel: Record<string, string> = {
      DRAFT: "Brouillon",
      SENT: "Envoyée",
      PARTIALLY_PAID: "Partiellement payée",
      PAID: "Payée",
      OVERDUE: "En retard",
      CANCELLED: "Annulée",
    };

    return (
      <Shell company={share.company.name}>
        <h1 className="text-lg font-semibold text-[#0F172A]">Relevé de compte</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          {party.name}
          {party.ice ? ` · ICE ${party.ice}` : ""}
          {party.email ? ` · ${party.email}` : ""}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {[
            { label: "Facturé", value: statement.totalInvoiced },
            { label: "Payé", value: statement.totalPaid },
            { label: "Solde", value: statement.balance },
          ].map((tile) => (
            <div
              key={tile.label}
              className="rounded-lg border border-[#E2E8F0] p-3"
            >
              <p className="text-[10px] uppercase tracking-wide text-[#64748B]">
                {tile.label}
              </p>
              <p
                className={`mt-1 text-sm font-semibold tabular-nums ${
                  tile.label === "Solde" && tile.value > 0
                    ? "text-[#EF4444]"
                    : "text-[#0F172A]"
                }`}
              >
                {formatCurrency(tile.value, currency)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-left text-xs text-[#64748B]">
                <th className="pb-2">Facture</th>
                <th className="pb-2">Émise</th>
                <th className="pb-2">Échéance</th>
                <th className="pb-2">Statut</th>
                <th className="pb-2 text-right">Total</th>
                <th className="pb-2 text-right">Payé</th>
                <th className="pb-2 text-right">Solde</th>
              </tr>
            </thead>
            <tbody>
              {statement.rows.map((row) => (
                <tr key={row.id} className="border-b border-[#E2E8F0]">
                  <td className="py-2 font-mono text-xs text-[#0F172A]">
                    {row.number}
                  </td>
                  <td className="py-2 text-xs text-[#64748B]">
                    {formatDate(row.issueDate)}
                  </td>
                  <td className="py-2 text-xs text-[#64748B]">
                    {row.dueDate ? formatDate(row.dueDate) : "—"}
                  </td>
                  <td className="py-2 text-xs text-[#0F172A]">
                    {statusLabel[row.status] ?? row.status}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {formatCurrency(row.total, currency)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {formatCurrency(row.paid, currency)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {formatCurrency(row.balance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {statement.payments.length > 0 ? (
          <div className="mt-5 overflow-x-auto">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[#64748B]">
              Paiements hors facture
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-left text-xs text-[#64748B]">
                  <th className="pb-2">Référence</th>
                  <th className="pb-2">Date</th>
                  <th className="pb-2 text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                {statement.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-[#E2E8F0]">
                    <td className="py-2 text-xs text-[#0F172A]">
                      {payment.reference}
                    </td>
                    <td className="py-2 text-xs text-[#64748B]">
                      {formatDate(payment.paymentDate)}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {formatCurrency(payment.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <a
          href={`/api/share/${token}/file`}
          className="mt-6 inline-flex h-9 items-center rounded-md bg-[#0066FF] px-4 text-sm font-medium text-white hover:bg-[#0052CC]"
        >
          Télécharger le relevé (PDF)
        </a>
      </Shell>
    );
  }

  notFound();
}
