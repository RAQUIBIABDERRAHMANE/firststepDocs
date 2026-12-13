"use client";

import React, { useMemo, useState } from "react";
import { toast } from "@/lib/toast";
import {
  Plus,
  Search,
  CreditCard,
  Pencil,
  Trash2,
  Loader2,
  Paperclip,
  ExternalLink,
  Receipt,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { formatCurrency, formatDate } from "@/lib/utils/format";

export interface PaymentItem {
  id: string;
  reference: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  paymentDate: string;
  paymentMethod: string;
  status: string;
  declarationId: string | null;
  declaration: { id: string; title: string } | null;
  partyId: string | null;
  party: { id: string; name: string } | null;
  invoice: { id: string; number: string } | null;
  invoiceReference: string | null;
  notes: string | null;
}

interface DocOption {
  id: string;
  title: string;
  originalFilename: string;
}

interface AttachmentItem {
  id: string;
  entityId: string;
  document: DocOption;
}

interface Props {
  initialPayments: PaymentItem[];
  declarations: Array<{ id: string; title: string }>;
  parties: Array<{ id: string; name: string }>;
  documents: DocOption[];
  initialAttachments: AttachmentItem[];
  defaultCurrency: string;
}

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: "Virement bancaire",
  BANK_CARD: "Carte bancaire",
  CASH: "Espèces",
  ONLINE_PAYMENT: "Paiement en ligne",
  OTHER: "Autre",
};

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  PAID: { label: "Payé", className: "bg-[#10B981]/10 text-[#10B981]" },
  PENDING: { label: "En attente", className: "bg-[#F59E0B]/10 text-[#F59E0B]" },
  FAILED: { label: "Échoué", className: "bg-[#EF4444]/10 text-[#EF4444]" },
  REFUNDED: { label: "Remboursé", className: "bg-[#06B6D4]/10 text-[#06B6D4]" },
  CANCELLED: { label: "Annulé", className: "bg-[#F1F5F9] text-[#64748B]" },
};

export function PaymentsClient({
  initialPayments,
  declarations,
  parties,
  documents,
  initialAttachments,
  defaultCurrency,
}: Props) {
  const [payments, setPayments] = useState<PaymentItem[]>(initialPayments);
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialAttachments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const [selectedPayment, setSelectedPayment] = useState<PaymentItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PaymentItem | null>(null);
  const [docLinkId, setDocLinkId] = useState("");

  const [form, setForm] = useState({
    reference: "",
    title: "",
    category: "Fiscalité",
    amount: "",
    currency: defaultCurrency,
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "BANK_TRANSFER",
    status: "PAID",
    declarationId: "",
    partyId: "",
    invoiceReference: "",
    notes: "",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      reference: `PAY-${Date.now().toString().slice(-6)}`,
      title: "",
      category: "Fiscalité",
      amount: "",
      currency: defaultCurrency,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: "BANK_TRANSFER",
      status: "PAID",
      declarationId: "",
      partyId: "",
      invoiceReference: "",
      notes: "",
    });
    setDialogOpen(true);
  }

  function openEdit(p: PaymentItem) {
    setEditing(p);
    setForm({
      reference: p.reference,
      title: p.title,
      category: p.category,
      amount: String(p.amount),
      currency: p.currency,
      paymentDate: p.paymentDate.slice(0, 10),
      paymentMethod: p.paymentMethod,
      status: p.status,
      declarationId: p.declarationId ?? "",
      partyId: p.partyId ?? "",
      invoiceReference: p.invoiceReference ?? "",
      notes: p.notes ?? "",
    });
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        declarationId: form.declarationId || null,
        partyId: form.partyId || null,
      };
      const url = editing ? `/api/payments/${editing.id}` : "/api/payments";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erreur lors de l'enregistrement.");
        return;
      }

      if (editing) {
        setPayments((prev) => prev.map((i) => (i.id === editing.id ? data.payment : i)));
        toast.success("Paiement mis à jour.");
      } else {
        setPayments((prev) => [data.payment, ...prev]);
        toast.success("Paiement enregistré.");
      }
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/payments/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      setPayments((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Paiement supprimé.");
      setDeleteTarget(null);
      if (selectedPayment?.id === deleteTarget.id) setSelectedPayment(null);
    }
  }

  async function handleAttachReceipt(paymentId: string) {
    if (!docLinkId) return;
    const res = await fetch("/api/attachments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: docLinkId,
        entityType: "PAYMENT",
        entityId: paymentId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAttachments((prev) => [
        ...prev.filter((a) => a.id !== data.attachment.id),
        { id: data.attachment.id, entityId: paymentId, document: data.attachment.document },
      ]);
      setDocLinkId("");
      toast.success("Reçu lié au paiement.");
    }
  }

  const paidPayments = useMemo(
    () => payments.filter((p) => p.status === "PAID"),
    [payments]
  );

  const totalPaid = useMemo(
    () => paidPayments.reduce((acc, p) => acc + p.amount, 0),
    [paidPayments]
  );

  const currentYear = new Date().getFullYear();
  const paidThisYear = useMemo(
    () =>
      paidPayments
        .filter((p) => new Date(p.paymentDate).getFullYear() === currentYear)
        .reduce((acc, p) => acc + p.amount, 0),
    [paidPayments, currentYear]
  );

  const monthlyChartData = useMemo(() => {
    const months = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"];
    const totals = new Array(12).fill(0);
    for (const p of paidPayments) {
      const d = new Date(p.paymentDate);
      if (d.getFullYear() === currentYear) {
        totals[d.getMonth()] += p.amount;
      }
    }
    return months.map((name, idx) => ({ name, total: totals[idx] }));
  }, [paidPayments, currentYear]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of paidPayments) {
      map.set(p.category, (map.get(p.category) ?? 0) + p.amount);
    }
    return Array.from(map.entries()).map(([name, total]) => ({ name, total }));
  }, [paidPayments]);

  const categories = Array.from(new Set(payments.map((p) => p.category)));

  const filtered = payments.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !p.title.toLowerCase().includes(q) &&
        !p.reference.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      )
        return false;
    }
    return true;
  });

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Historique des paiements
          </h1>
          <p className="text-sm text-[#64748B]">
            Suivi financier, justificatifs et analytique des paiements enregistrés
          </p>
        </div>
        <Button onClick={openCreate} className="bg-[#0066FF] hover:bg-[#0052CC] text-white">
          <Plus className="mr-1.5 h-4 w-4" />
          Enregistrer un paiement
        </Button>
      </div>

      {/* Analytics */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-4">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#64748B]">
                Total des paiements réglés
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#0F172A]">
                {formatCurrency(totalPaid, defaultCurrency)}
              </div>
              <p className="text-xs text-[#64748B] mt-1">
                {paidPayments.length} transaction(s) réglée(s)
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium text-[#64748B]">
                Paiements {currentYear}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#0066FF]">
                {formatCurrency(paidThisYear, defaultCurrency)}
              </div>
              <div className="mt-3 space-y-1.5">
                {categoryBreakdown.slice(0, 4).map((c) => (
                  <div key={c.name} className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">{c.name}</span>
                    <span className="font-medium text-[#0F172A]">
                      {formatCurrency(c.total, defaultCurrency)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-8 border-[#E2E8F0] bg-white shadow-none">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#0F172A]">
              Historique mensuel ({currentYear})
            </CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                <RechartsTooltip />
                <Bar dataKey="total" fill="#0066FF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-[#E2E8F0] bg-white shadow-none">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
            <Input
              placeholder="Référence, libellé, catégorie..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? "ALL")}>
            <SelectTrigger className="w-40 h-9 bg-white">
              <SelectValue placeholder="Statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tous statuts</SelectItem>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "ALL")}>
            <SelectTrigger className="w-44 h-9 bg-white">
              <SelectValue placeholder="Catégorie" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Toutes catégories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      {filtered.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <CreditCard className="h-10 w-10 text-[#64748B]/40 mb-3" />
            <p className="text-sm font-medium text-[#0F172A]">Aucun paiement enregistré</p>
            <p className="text-xs text-[#64748B] mt-1">
              Enregistrez vos paiements fiscaux, cotisations ou factures pour suivre vos sorties.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-[#E2E8F0] bg-white shadow-none overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F8FAFC]">
                <TableHead>Référence</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Montant</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Reçu</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const st = STATUS_LABELS[p.status] ?? STATUS_LABELS.PAID;
                const receipts = attachments.filter((a) => a.entityId === p.id);
                return (
                  <TableRow
                    key={p.id}
                    className="cursor-pointer hover:bg-[#F8FAFC]"
                    onClick={() => setSelectedPayment(p)}
                  >
                    <TableCell className="font-mono text-xs font-medium">
                      {p.reference}
                    </TableCell>
                    <TableCell className="font-medium text-[#0F172A]">{p.title}</TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDate(p.paymentDate)}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">{p.category}</TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}
                    </TableCell>
                    <TableCell className="font-semibold text-[#0F172A]">
                      {formatCurrency(p.amount, p.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge className={`${st.className} border-0`}>{st.label}</Badge>
                    </TableCell>
                    <TableCell>
                      {receipts.length > 0 ? (
                        <Badge variant="outline" className="text-xs">
                          <Receipt className="mr-1 h-3 w-3" /> {receipts.length}
                        </Badge>
                      ) : (
                        <span className="text-xs text-[#64748B]">—</span>
                      )}
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[#EF4444]"
                          onClick={() => setDeleteTarget(p)}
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
        </Card>
      )}

      {/* Detail Side Panel */}
      <Sheet
        open={Boolean(selectedPayment)}
        onOpenChange={(o) => !o && setSelectedPayment(null)}
      >
        <SheetContent className="bg-white sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{selectedPayment?.title}</SheetTitle>
            <SheetDescription className="font-mono">
              Réf: {selectedPayment?.reference}
            </SheetDescription>
          </SheetHeader>
          {selectedPayment && (
            <div className="mt-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div>
                  <p className="text-xs text-[#64748B]">Montant</p>
                  <p className="text-lg font-semibold text-[#0F172A]">
                    {formatCurrency(selectedPayment.amount, selectedPayment.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Date</p>
                  <p className="font-medium text-[#0F172A]">
                    {formatDate(selectedPayment.paymentDate)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Catégorie</p>
                  <p className="font-medium text-[#0F172A]">{selectedPayment.category}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Mode</p>
                  <p className="font-medium text-[#0F172A]">
                    {METHOD_LABELS[selectedPayment.paymentMethod]}
                  </p>
                </div>
              </div>

              {selectedPayment.declaration && (
                <div>
                  <p className="text-xs text-[#64748B]">Déclaration liée</p>
                  <p className="font-medium text-[#0066FF]">
                    {selectedPayment.declaration.title}
                  </p>
                </div>
              )}

              {selectedPayment.notes && (
                <div>
                  <p className="text-xs text-[#64748B]">Notes</p>
                  <p className="text-[#0F172A] whitespace-pre-wrap">
                    {selectedPayment.notes}
                  </p>
                </div>
              )}

              <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
                <Label className="text-xs text-[#64748B]">Reçus / Justificatifs liés</Label>
                <div className="flex gap-2">
                  <Select value={docLinkId} onValueChange={(v) => setDocLinkId(v ?? "")}>
                    <SelectTrigger className="bg-white">
                      <SelectValue placeholder="Choisir un document..." />
                    </SelectTrigger>
                    <SelectContent>
                      {documents.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!docLinkId}
                    onClick={() => handleAttachReceipt(selectedPayment.id)}
                  >
                    Lier
                  </Button>
                </div>
                <div className="space-y-1.5 pt-2">
                  {attachments
                    .filter((a) => a.entityId === selectedPayment.id)
                    .map((att) => (
                      <a
                        key={att.id}
                        href={`/api/documents/${att.document.id}/download`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded border border-[#E2E8F0] px-3 py-2 text-xs text-[#0066FF] hover:bg-[#F8FAFC]"
                      >
                        <span className="flex items-center gap-1.5">
                          <Paperclip className="h-3.5 w-3.5" />
                          {att.document.title}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifier le paiement" : "Enregistrer un paiement"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Référence *</Label>
                <Input
                  required
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Date de paiement *</Label>
                <Input
                  type="date"
                  required
                  value={form.paymentDate}
                  onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Description / Libellé *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Catégorie *</Label>
                <Input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Montant *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Devise</Label>
                <Input
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Mode de paiement</Label>
                <Select
                  value={form.paymentMethod}
                  onValueChange={(v) => setForm({ ...form, paymentMethod: v ?? "BANK_TRANSFER" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(METHOD_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Statut</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v ?? "PAID" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {v.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Déclaration liée (optionnel)</Label>
                <Select
                  value={form.declarationId}
                  onValueChange={(v) => setForm({ ...form, declarationId: v ?? "" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Aucune" />
                  </SelectTrigger>
                  <SelectContent>
                    {declarations.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Client / fournisseur (optionnel)</Label>
                <Select
                  value={form.partyId}
                  onValueChange={(v) => setForm({ ...form, partyId: v ?? "" })}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Aucun" />
                  </SelectTrigger>
                  <SelectContent>
                    {parties.map((party) => (
                      <SelectItem key={party.id} value={party.id}>
                        {party.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Référence facture (optionnel)</Label>
                <Input
                  value={form.invoiceReference}
                  onChange={(e) => setForm({ ...form, invoiceReference: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notes</Label>
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={saving} className="bg-[#0066FF] text-white">
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce paiement ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action supprimera définitivement l&apos;enregistrement de paiement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-[#EF4444] text-white">
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageEnter>
  );
}
