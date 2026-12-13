"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  CreditCard,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  ReceiptText,
  Search,
  Users,
  X,
} from "lucide-react";

import { entityRoute } from "@/lib/notifications/routes";
import {
  closeIslandSearch,
  registerIslandSearchNode,
} from "@/lib/island";

interface SearchResults {
  company: Array<{ label: string; value: string }>;
  documents: Array<{ id: string; title: string; originalFilename: string }>;
  parties: Array<{ id: string; name: string; type: string }>;
  invoices: Array<{
    id: string;
    number: string;
    status: string;
    total: number;
    currency: string;
  }>;
  payments: Array<{
    id: string;
    reference: string;
    title: string;
    amount: number;
    currency: string;
  }>;
  declarations: Array<{ id: string; title: string; period: string; year: number }>;
  administrativeRequests: Array<{ id: string; title: string }>;
  reminders: Array<{ id: string; title: string }>;
}

interface Row {
  key: string;
  label: string;
  meta?: string;
  href: string;
  icon: React.ReactNode;
}

const ICON = "h-4 w-4 shrink-0 text-[color:var(--dynaura-muted)]";

function SearchBody() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeIslandSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        setLoading(true);
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as SearchResults;
          if (!cancelled) setResults(data);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const rows = useMemo<Row[]>(() => {
    if (!results) return [];
    const out: Row[] = [];

    for (const item of results.company) {
      out.push({
        key: `company-${item.label}`,
        label: item.label,
        meta: item.value,
        href: "/company",
        icon: <Building2 className={ICON} />,
      });
    }
    for (const doc of results.documents) {
      out.push({
        key: `document-${doc.id}`,
        label: doc.title,
        meta: doc.originalFilename,
        href: entityRoute("Document"),
        icon: <FileText className={ICON} />,
      });
    }
    for (const party of results.parties) {
      out.push({
        key: `party-${party.id}`,
        label: party.name,
        meta:
          party.type === "SUPPLIER"
            ? "Fournisseur"
            : party.type === "BOTH"
              ? "Client & fournisseur"
              : "Client",
        href: entityRoute("BusinessParty"),
        icon: <Users className={ICON} />,
      });
    }
    for (const invoice of results.invoices) {
      out.push({
        key: `invoice-${invoice.id}`,
        label: invoice.number,
        meta: `${invoice.total} ${invoice.currency}`,
        href: entityRoute("Invoice"),
        icon: <ReceiptText className={ICON} />,
      });
    }
    for (const payment of results.payments) {
      out.push({
        key: `payment-${payment.id}`,
        label: `${payment.reference} — ${payment.title}`,
        meta: `${payment.amount} ${payment.currency}`,
        href: entityRoute("Payment"),
        icon: <CreditCard className={ICON} />,
      });
    }
    for (const declaration of results.declarations) {
      out.push({
        key: `declaration-${declaration.id}`,
        label: declaration.title,
        meta: `${declaration.period} ${declaration.year}`,
        href: entityRoute("Declaration"),
        icon: <FileSpreadsheet className={ICON} />,
      });
    }
    for (const request of results.administrativeRequests) {
      out.push({
        key: `admin-${request.id}`,
        label: request.title,
        href: entityRoute("AdministrativeRequest"),
        icon: <History className={ICON} />,
      });
    }
    for (const reminder of results.reminders) {
      out.push({
        key: `reminder-${reminder.id}`,
        label: reminder.title,
        href: entityRoute("Reminder"),
        icon: <CalendarClock className={ICON} />,
      });
    }

    return out;
  }, [results]);

  function go(row: Row) {
    closeIslandSearch();
    router.push(row.href);
  }

  const term = query.trim();
  const showResults = term.length >= 2;

  return (
    <div className="w-[min(340px,calc(92vw-2rem))] text-left text-[color:var(--dynaura-fg)]">
      <div className="flex items-center gap-2 px-2 py-1">
        <Search className="h-4 w-4 shrink-0 text-[color:var(--dynaura-muted)]" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            if (value.trim().length < 2) setResults(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && rows[0]) go(rows[0]);
          }}
          placeholder="Rechercher dans Company Hub…"
          className="h-7 min-w-0 flex-1 bg-transparent text-sm text-[color:var(--dynaura-fg)] outline-none placeholder:text-[color:var(--dynaura-muted)]"
          aria-label="Rechercher"
        />
        {loading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[color:var(--dynaura-muted)]" />
        ) : (
          <button
            type="button"
            onClick={closeIslandSearch}
            aria-label="Fermer la recherche"
            className="shrink-0 rounded p-1 text-[color:var(--dynaura-muted)] transition-colors hover:bg-[var(--dynaura-btn)] hover:text-[color:var(--dynaura-fg)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showResults ? (
        <div className="max-h-72 overflow-y-auto border-t border-[var(--dynaura-ring)] pt-1">
          {rows.length === 0 && !loading ? (
            <p className="px-2 py-4 text-center text-xs text-[color:var(--dynaura-muted)]">
              Aucun résultat.
            </p>
          ) : (
            <ul>
              {rows.map((row) => (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => go(row)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[var(--dynaura-btn)] focus-visible:bg-[var(--dynaura-btn)] focus-visible:outline-none"
                  >
                    {row.icon}
                    <span className="min-w-0 flex-1 truncate text-xs text-[color:var(--dynaura-fg)]">
                      {row.label}
                    </span>
                    {row.meta ? (
                      <span className="shrink-0 text-[10px] text-[color:var(--dynaura-muted)]">
                        {row.meta}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <p className="px-2 pb-1 text-[11px] text-[color:var(--dynaura-muted)]">
          Tapez au moins 2 caractères · ↵ ouvre le premier · Échap ferme
        </p>
      )}
    </div>
  );
}

/**
 * Registers the SearchBody as the island's Dynaura `custom` content, then
 * renders nothing itself — the toast body is docked inside the island.
 */
export function IslandSearch() {
  useEffect(() => {
    registerIslandSearchNode(() => <SearchBody />);
    return () => registerIslandSearchNode(null);
  }, []);

  return null;
}
