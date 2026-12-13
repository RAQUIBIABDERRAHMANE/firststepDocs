"use client";

import React, { useMemo, useState } from "react";
import { toast } from "@/lib/toast";
import {
  Download,
  FileText,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Share2,
  Trash2,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/reui/badge";
import { PageEnter } from "@/components/motion/premium";
import { ShareDialog } from "@/components/shares/share-dialog";
import { island } from "@/lib/island";
import { computeInvoiceTotals } from "@/lib/invoices/totals";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import type { SerializedInvoice } from "@/lib/invoices/serialize";

interface PartyOption {
  id: string;
  name: string;
  type: "CLIENT" | "SUPPLIER" | "BOTH";
}

type InvoiceStatusValue = SerializedInvoice["status"];

const STATUS_META: Record<
  InvoiceStatusValue,
  {
    label: string;
    variant:
      | "outline"
      | "info-light"
      | "warning-light"
      | "success-light"
      | "destructive-light"
      | "secondary";
  }
> = {
  DRAFT: { label: "Brouillon", variant: "outline" },
  SENT: { label: "Envoyée", variant: "info-light" },
  PARTIALLY_PAID: { label: "Partiellement payée", variant: "warning-light" },
  PAID: { label: "Payée", variant: "success-light" },
  OVERDUE: { label: "En retard", variant: "destructive-light" },
  CANCELLED: { label: "Annulée", variant: "secondary" },
};

interface LineForm {
  description: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
}

interface InvoiceForm {
  type: "INVOICE" | "QUOTE";
  partyId: string;
  status: "DRAFT" | "SENT";
  issueDate: string;
  dueDate: string;
  currency: string;
  notes: string;
  lines: LineForm[];
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function emptyLine(): LineForm {
  return { description: "", quantity: "1", unitPrice: "0", taxRate: "20" };
}

function emptyForm(currency: string): InvoiceForm {
  return {
    type: "INVOICE",
    partyId: "",
    status: "DRAFT",
    issueDate: todayISO(),
    dueDate: "",
    currency,
    notes: "",
    lines: [emptyLine()],
  };
}

export function InvoicesClient({
  initialInvoices,
  parties,
  defaultCurrency,
}: {
  initialInvoices: SerializedInvoice[];
  parties: PartyOption[];
  defaultCurrency: string;
}) {
  const [invoices, setInvoices] = useState<SerializedInvoice[]>(initialInvoices);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "INVOICE" | "QUOTE">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | InvoiceStatusValue>("ALL");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SerializedInvoice | null>(null);
  const [form, setForm] = useState<InvoiceForm>(emptyForm(defaultCurrency));
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SerializedInvoice | null>(null);
  const [shareTarget, setShareTarget] = useState<SerializedInvoice | null>(null);

  const [paymentTarget, setPaymentTarget] = useState<SerializedInvoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [savingPayment, setSavingPayment] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((invoice) => {
      if (typeFilter !== "ALL" && invoice.type !== typeFilter) return false;
      if (statusFilter !== "ALL" && invoice.status !== statusFilter) return false;
      if (!q) return true;
      return [invoice.number, invoice.party?.name]
        .filter(Boolean)
        .some((value) => (value as string).toLowerCase().includes(q));
    });
  }, [invoices, query, typeFilter, statusFilter]);

  const unpaidTotal = useMemo(
    () =>
      invoices
        .filter((invoice) => invoice.type === "INVOICE" && invoice.balance > 0)
        .reduce((sum, invoice) => sum + invoice.balance, 0),
    [invoices]
  );

  const formTotals = useMemo(
    () =>
      computeInvoiceTotals(
        form.lines.map((line) => ({
          description: line.description,
          quantity: Number(line.quantity) || 0,
          unitPrice: Number(line.unitPrice) || 0,
          taxRate: Number(line.taxRate) || 0,
        }))
      ),
    [form.lines]
  );

  function openCreate() {
    setEditing(null);
    setForm(emptyForm(defaultCurrency));
    setDialogOpen(true);
  }

  function openEdit(invoice: SerializedInvoice) {
    setEditing(invoice);
    setForm({
      type: invoice.type,
      partyId: invoice.party?.id ?? "",
      status: invoice.status === "DRAFT" ? "DRAFT" : "SENT",
      issueDate: invoice.issueDate.slice(0, 10),
      dueDate: invoice.dueDate ? invoice.dueDate.slice(0, 10) : "",
      currency: invoice.currency,
      notes: invoice.notes ?? "",
      lines: invoice.lines.map((line) => ({
        description: line.description,
        quantity: String(line.quantity),
        unitPrice: String(line.unitPrice),
        taxRate: String(line.taxRate),
      })),
    });
    setDialogOpen(true);
  }

  function updateForm<K extends keyof InvoiceForm>(key: K, value: InvoiceForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateLine(index: number, patch: Partial<LineForm>) {
    setForm((prev) => ({
      ...prev,
      lines: prev.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (form.lines.length === 0) {
      toast.error("Ajoutez au moins une ligne.");
      return;
    }

    const payload = {
      type: form.type,
      partyId: form.partyId || null,
      status: form.status,
      issueDate: form.issueDate,
      dueDate: form.dueDate || null,
      currency: form.currency,
      notes: form.notes || null,
      lines: form.lines.map((line) => ({
        description: line.description,
        quantity: Number(line.quantity) || 0,
        unitPrice: Number(line.unitPrice) || 0,
        taxRate: Number(line.taxRate) || 0,
      })),
    };

    setSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/invoices/${editing.id}` : "/api/invoices",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Enregistrement impossible.");
        return;
      }

      const invoice = data.invoice as SerializedInvoice;
      setInvoices((prev) =>
        editing
          ? prev.map((item) => (item.id === invoice.id ? invoice : item))
          : [invoice, ...prev]
      );
      setDialogOpen(false);
      toast.success(editing ? "Document mis à jour." : "Document créé.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/invoices/${deleteTarget.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Suppression impossible.");
      return;
    }
    setInvoices((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    setDeleteTarget(null);
    toast.success("Document supprimé.");
  }

  function openPayment(invoice: SerializedInvoice) {
    setPaymentTarget(invoice);
    setPaymentAmount(invoice.balance > 0 ? String(invoice.balance) : "");
    setPaymentReference(`${invoice.number}-PAY`);
    setPaymentDate(todayISO());
  }

  async function handlePayment() {
    if (!paymentTarget) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Montant invalide.");
      return;
    }

    setSavingPayment(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: paymentReference.trim() || `${paymentTarget.number}-PAY`,
          title: `Paiement ${paymentTarget.number}`,
          category: "Facture",
          amount,
          currency: paymentTarget.currency,
          paymentDate,
          paymentMethod: "BANK_TRANSFER",
          status: "PAID",
          invoiceId: paymentTarget.id,
          partyId: paymentTarget.party?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Paiement impossible.");
        return;
      }

      const refreshed = await fetch("/api/invoices");
      if (refreshed.ok) {
        const body = await refreshed.json();
        setInvoices(body.invoices as SerializedInvoice[]);
      }
      const paidInvoice = paymentTarget;
      setPaymentTarget(null);
      island.success({
        title: "Paiement enregistré",
        description: `${formatCurrency(amount, paidInvoice.currency)} sur ${paidInvoice.number}.`,
      });
    } finally {
      setSavingPayment(false);
    }
  }

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Devis &amp; factures
          </h1>
          <p className="text-sm text-[#64748B]">
            Numérotation continue, PDF, encaissements et solde restant.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-right">
            <p className="text-[11px] uppercase tracking-wide text-[#64748B]">
              Reste à encaisser
            </p>
            <p className="text-sm font-semibold tabular-nums text-[#0F172A]">
              {formatCurrency(unpaidTotal, defaultCurrency)}
            </p>
          </div>
          <Button
            size="sm"
            onClick={openCreate}
            className="bg-[#0066FF] text-white hover:bg-[#0052CC]"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nouveau document
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un numéro ou un client…"
            className="bg-white pl-8"
          />
        </div>
        <Select
          value={typeFilter}
          onValueChange={(value) =>
            setTypeFilter((value ?? "ALL") as "ALL" | "INVOICE" | "QUOTE")
          }
        >
          <SelectTrigger className="w-full bg-white sm:w-36">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous</SelectItem>
            <SelectItem value="INVOICE">Factures</SelectItem>
            <SelectItem value="QUOTE">Devis</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(value) =>
            setStatusFilter((value ?? "ALL") as "ALL" | InvoiceStatusValue)
          }
        >
          <SelectTrigger className="w-full bg-white sm:w-44">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous les statuts</SelectItem>
            <SelectItem value="DRAFT">Brouillon</SelectItem>
            <SelectItem value="SENT">Envoyée</SelectItem>
            <SelectItem value="PARTIALLY_PAID">Partiellement payée</SelectItem>
            <SelectItem value="PAID">Payée</SelectItem>
            <SelectItem value="OVERDUE">En retard</SelectItem>
            <SelectItem value="CANCELLED">Annulée</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 text-center">
          <ReceiptText className="mx-auto mb-3 h-10 w-10 text-[#64748B]/40" />
          <p className="text-sm font-medium text-[#0F172A]">
            Aucun document pour le moment.
          </p>
          <Button size="sm" onClick={openCreate} className="mt-4 bg-[#0066FF] text-white">
            Créer un devis ou une facture
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F8FAFC]">
                <TableHead>Numéro</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Émission</TableHead>
                <TableHead>Échéance</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Solde</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((invoice) => {
                const status = STATUS_META[invoice.status];
                return (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[#64748B]">
                          {invoice.type === "QUOTE" ? "Devis" : "Facture"}
                        </span>
                        <span className="font-mono text-sm text-[#0F172A]">
                          {invoice.number}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-[#0F172A]">
                      {invoice.party?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDate(invoice.issueDate)}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {invoice.dueDate ? formatDate(invoice.dueDate) : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums text-[#0F172A]">
                      {formatCurrency(invoice.total, invoice.currency)}
                    </TableCell>
                    <TableCell className="text-right text-sm tabular-nums text-[#64748B]">
                      {formatCurrency(invoice.balance, invoice.currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() =>
                            window.open(`/api/invoices/${invoice.id}/pdf?inline=1`, "_blank")
                          }
                          aria-label={`Ouvrir le PDF ${invoice.number}`}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        {invoice.status !== "PAID" &&
                        invoice.status !== "CANCELLED" ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openPayment(invoice)}
                            aria-label={`Enregistrer un paiement pour ${invoice.number}`}
                          >
                            <Wallet className="h-4 w-4" />
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(invoice)}
                          aria-label={`Modifier ${invoice.number}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setShareTarget(invoice)}
                          aria-label={`Partager ${invoice.number}`}
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-[#EF4444]"
                          onClick={() => setDeleteTarget(invoice)}
                          aria-label={`Supprimer ${invoice.number}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Modifier ${editing.number}` : "Nouveau document"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) =>
                    updateForm("type", (value ?? "INVOICE") as "INVOICE" | "QUOTE")
                  }
                  disabled={Boolean(editing)}
                >
                  <SelectTrigger className="w-full bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INVOICE">Facture</SelectItem>
                    <SelectItem value="QUOTE">Devis</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Client</Label>
                <Select
                  value={form.partyId || "NONE"}
                  onValueChange={(value) =>
                    updateForm("partyId", value === "NONE" ? "" : (value ?? ""))
                  }
                >
                  <SelectTrigger className="w-full bg-white">
                    <SelectValue placeholder="Aucun" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Aucun</SelectItem>
                    {parties.map((party) => (
                      <SelectItem key={party.id} value={party.id}>
                        {party.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Date d&apos;émission</Label>
                <Input
                  type="date"
                  required
                  value={form.issueDate}
                  onChange={(event) => updateForm("issueDate", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Échéance</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => updateForm("dueDate", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Devise</Label>
                <Input
                  value={form.currency}
                  onChange={(event) => updateForm("currency", event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Lignes</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateForm("lines", [...form.lines, emptyLine()])
                  }
                  className="border-[#E2E8F0] bg-white"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Ligne
                </Button>
              </div>

              <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-[#F8FAFC]">
                      <TableHead>Description</TableHead>
                      <TableHead className="w-20">Qté</TableHead>
                      <TableHead className="w-28">Prix</TableHead>
                      <TableHead className="w-20">TVA %</TableHead>
                      <TableHead className="w-24 text-right">Total</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.lines.map((line, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Input
                            required
                            value={line.description}
                            onChange={(event) =>
                              updateLine(index, { description: event.target.value })
                            }
                            placeholder="Prestation"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            step="0.001"
                            value={line.quantity}
                            onChange={(event) =>
                              updateLine(index, { quantity: event.target.value })
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.unitPrice}
                            onChange={(event) =>
                              updateLine(index, { unitPrice: event.target.value })
                            }
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={line.taxRate}
                            onChange={(event) =>
                              updateLine(index, { taxRate: event.target.value })
                            }
                          />
                        </TableCell>
                        <TableCell className="text-right text-sm tabular-nums">
                          {formatCurrency(
                            formTotals.lines[index]?.lineTotal ?? 0,
                            form.currency
                          )}
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={form.lines.length === 1}
                            onClick={() =>
                              updateForm(
                                "lines",
                                form.lines.filter((_, i) => i !== index)
                              )
                            }
                            aria-label="Supprimer la ligne"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col items-end gap-1 pt-1 text-sm">
                <div className="flex w-56 justify-between text-[#64748B]">
                  <span>Sous-total</span>
                  <span className="tabular-nums">
                    {formatCurrency(formTotals.subtotal, form.currency)}
                  </span>
                </div>
                <div className="flex w-56 justify-between text-[#64748B]">
                  <span>TVA</span>
                  <span className="tabular-nums">
                    {formatCurrency(formTotals.taxTotal, form.currency)}
                  </span>
                </div>
                <div className="flex w-56 justify-between border-t border-[#0F172A] pt-1 font-semibold text-[#0F172A]">
                  <span>Total</span>
                  <span className="tabular-nums">
                    {formatCurrency(formTotals.total, form.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(event) => updateForm("notes", event.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#0066FF] text-white"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    Enregistrement…
                  </>
                ) : editing ? (
                  "Enregistrer"
                ) : (
                  "Créer"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(paymentTarget)}
        onOpenChange={(open) => !open && setPaymentTarget(null)}
      >
        <DialogContent className="bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Encaisser {paymentTarget?.number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-md bg-[#F8FAFC] px-3 py-2 text-sm">
              <span className="text-[#64748B]">Solde restant</span>
              <span className="font-medium tabular-nums text-[#0F172A]">
                {paymentTarget
                  ? formatCurrency(paymentTarget.balance, paymentTarget.currency)
                  : "—"}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="payment-amount">Montant</Label>
                <Input
                  id="payment-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payment-date">Date</Label>
                <Input
                  id="payment-date"
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="payment-ref">Référence</Label>
              <Input
                id="payment-ref"
                value={paymentReference}
                onChange={(event) => setPaymentReference(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                onClick={handlePayment}
                disabled={savingPayment}
                className="bg-[#0066FF] text-white"
              >
                {savingPayment ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="mr-1.5 h-4 w-4" />
                )}
                Enregistrer le paiement
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {shareTarget ? (
        <ShareDialog
          open={Boolean(shareTarget)}
          onOpenChange={(open) => !open && setShareTarget(null)}
          scope="INVOICE"
          entityId={shareTarget.id}
          entityLabel={shareTarget.number}
        />
      ) : null}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer {deleteTarget?.number} ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Les paiements liés resteront enregistrés mais ne seront plus
              rattachés à ce document.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-[#EF4444] text-white hover:bg-[#DC2626]"
            >
              Confirmer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageEnter>
  );
}
