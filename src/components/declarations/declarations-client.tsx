"use client";

import React, { useState } from "react";
import { toast } from "@/lib/toast";
import {
  Plus,
  Search,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Loader2,
  Paperclip,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

export interface DeclarationItem {
  id: string;
  title: string;
  type: string;
  year: number;
  period: string;
  reference: string | null;
  declarationDate: string | null;
  dueDate: string | null;
  declaredAmount: number | null;
  paidAmount: number | null;
  currency: string;
  status: string;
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
  initialDeclarations: DeclarationItem[];
  documents: DocOption[];
  initialAttachments: AttachmentItem[];
  defaultCurrency: string;
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  NOT_STARTED: { label: "Non démarrée", className: "bg-[#F1F5F9] text-[#64748B]" },
  PREPARED: { label: "Préparée", className: "bg-[#06B6D4]/10 text-[#06B6D4]" },
  SUBMITTED: { label: "Soumise", className: "bg-[#0066FF]/10 text-[#0066FF]" },
  PAID: { label: "Payée", className: "bg-[#10B981]/10 text-[#10B981]" },
  PARTIALLY_PAID: { label: "Partiellement payée", className: "bg-[#F59E0B]/10 text-[#F59E0B]" },
  OVERDUE: { label: "En retard", className: "bg-[#EF4444]/10 text-[#EF4444]" },
  CANCELLED: { label: "Annulée", className: "bg-[#F1F5F9] text-[#64748B]" },
};

export function DeclarationsClient({
  initialDeclarations,
  documents,
  initialAttachments,
  defaultCurrency,
}: Props) {
  const [items, setItems] = useState<DeclarationItem[]>(initialDeclarations);
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialAttachments);
  const [viewTab, setViewTab] = useState("ALL");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeclarationItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeclarationItem | null>(null);
  const [docLinkId, setDocLinkId] = useState("");

  const [form, setForm] = useState({
    title: "",
    type: "TVA",
    year: new Date().getFullYear(),
    period: "T1",
    reference: "",
    declarationDate: "",
    dueDate: "",
    declaredAmount: "",
    paidAmount: "",
    currency: defaultCurrency,
    status: "NOT_STARTED",
    notes: "",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      title: "",
      type: "TVA",
      year: new Date().getFullYear(),
      period: "T1",
      reference: "",
      declarationDate: "",
      dueDate: "",
      declaredAmount: "",
      paidAmount: "",
      currency: defaultCurrency,
      status: "NOT_STARTED",
      notes: "",
    });
    setDialogOpen(true);
  }

  function openEdit(item: DeclarationItem) {
    setEditing(item);
    setForm({
      title: item.title,
      type: item.type,
      year: item.year,
      period: item.period,
      reference: item.reference ?? "",
      declarationDate: item.declarationDate ? item.declarationDate.slice(0, 10) : "",
      dueDate: item.dueDate ? item.dueDate.slice(0, 10) : "",
      declaredAmount: item.declaredAmount !== null ? String(item.declaredAmount) : "",
      paidAmount: item.paidAmount !== null ? String(item.paidAmount) : "",
      currency: item.currency,
      status: item.status,
      notes: item.notes ?? "",
    });
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        year: Number(form.year),
        declaredAmount: form.declaredAmount ? Number(form.declaredAmount) : null,
        paidAmount: form.paidAmount ? Number(form.paidAmount) : null,
        declarationDate: form.declarationDate || null,
        dueDate: form.dueDate || null,
      };
      const url = editing ? `/api/declarations/${editing.id}` : "/api/declarations";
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
        setItems((prev) => prev.map((i) => (i.id === editing.id ? data.declaration : i)));
        toast.success("Déclaration mise à jour.");
      } else {
        setItems((prev) => [data.declaration, ...prev]);
        toast.success("Déclaration enregistrée.");
      }
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/declarations/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Déclaration supprimée.");
      setDeleteTarget(null);
    }
  }

  async function handleAttachDoc(declarationId: string) {
    if (!docLinkId) return;
    const res = await fetch("/api/attachments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documentId: docLinkId,
        entityType: "DECLARATION",
        entityId: declarationId,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setAttachments((prev) => [
        ...prev.filter((a) => a.id !== data.attachment.id),
        { id: data.attachment.id, entityId: declarationId, document: data.attachment.document },
      ]);
      setDocLinkId("");
      toast.success("Justificatif lié.");
    }
  }

  const years = Array.from(new Set(items.map((i) => String(i.year)))).sort().reverse();
  const types = Array.from(new Set(items.map((i) => i.type)));

  const filtered = items.filter((item) => {
    if (viewTab === "UPCOMING" && !["NOT_STARTED", "PREPARED"].includes(item.status))
      return false;
    if (
      viewTab === "PENDING" &&
      !["NOT_STARTED", "PREPARED", "SUBMITTED", "PARTIALLY_PAID"].includes(item.status)
    )
      return false;
    if (viewTab === "PAID" && item.status !== "PAID") return false;
    if (viewTab === "OVERDUE" && item.status !== "OVERDUE") return false;
    if (yearFilter !== "ALL" && String(item.year) !== yearFilter) return false;
    if (typeFilter !== "ALL" && item.type !== typeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (
        !item.title.toLowerCase().includes(q) &&
        !(item.reference ?? "").toLowerCase().includes(q) &&
        !item.period.toLowerCase().includes(q)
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
            Impôts & Déclarations
          </h1>
          <p className="text-sm text-[#64748B]">
            Suivi manuel et archive de vos déclarations fiscales et sociales (TVA, IS, IR, CNSS, TP)
          </p>
        </div>
        <Button onClick={openCreate} className="bg-[#0066FF] hover:bg-[#0052CC] text-white">
          <Plus className="mr-1.5 h-4 w-4" />
          Nouvelle déclaration
        </Button>
      </div>

      <Tabs value={viewTab} onValueChange={setViewTab}>
        <TabsList className="bg-white border border-[#E2E8F0]">
          <TabsTrigger value="ALL">Toutes ({items.length})</TabsTrigger>
          <TabsTrigger value="UPCOMING">À préparer</TabsTrigger>
          <TabsTrigger value="PENDING">En attente</TabsTrigger>
          <TabsTrigger value="PAID">Payées</TabsTrigger>
          <TabsTrigger value="OVERDUE">En retard</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card className="border-[#E2E8F0] bg-white shadow-none">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
            <Input
              placeholder="Rechercher titre, référence..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9"
            />
          </div>
          <Select value={yearFilter} onValueChange={(v) => setYearFilter(v ?? "ALL")}>
            <SelectTrigger className="w-36 h-9 bg-white">
              <SelectValue placeholder="Année" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Toutes années</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v ?? "ALL")}>
            <SelectTrigger className="w-44 h-9 bg-white">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tous types</SelectItem>
              {types.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <FileSpreadsheet className="h-10 w-10 text-[#64748B]/40 mb-3" />
            <p className="text-sm font-medium text-[#0F172A]">
              Aucune déclaration enregistrée
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Ajoutez vos déclarations pour conserver leur historique et lier vos justificatifs.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-[#E2E8F0] bg-white shadow-none overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F8FAFC]">
                <TableHead>Déclaration</TableHead>
                <TableHead>Type / Période</TableHead>
                <TableHead>Échéance</TableHead>
                <TableHead>Montant déclaré</TableHead>
                <TableHead>Payé</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead>Pièces</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => {
                const st = STATUS_LABELS[item.status] ?? STATUS_LABELS.NOT_STARTED;
                const linkedDocs = attachments.filter((a) => a.entityId === item.id);
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">{item.title}</p>
                      {item.reference && (
                        <p className="text-xs font-mono text-[#64748B]">
                          Réf: {item.reference}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#0F172A]">
                      {item.type} — {item.period} {item.year}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {formatDate(item.dueDate)}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {formatCurrency(item.declaredAmount, item.currency)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-[#10B981]">
                      {formatCurrency(item.paidAmount, item.currency)}
                    </TableCell>
                    <TableCell>
                      <Badge className={`${st.className} border-0`}>{st.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {linkedDocs.map((ld) => (
                          <a
                            key={ld.id}
                            href={`/api/documents/${ld.document.id}/download`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#0066FF] hover:underline"
                          >
                            <Paperclip className="h-3 w-3" />
                            {ld.document.title}
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(item)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-[#EF4444]"
                          onClick={() => setDeleteTarget(item)}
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

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifier la déclaration" : "Nouvelle déclaration"}
            </DialogTitle>
            <DialogDescription>
              Enregistrez les montants et dates vérifiés manuellement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="space-y-1">
              <Label>Titre *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Ex: Déclaration TVA T1 2026"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Type</Label>
                <Input
                  required
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  placeholder="TVA, IS, IR, CNSS..."
                />
              </div>
              <div className="space-y-1">
                <Label>Année</Label>
                <Input
                  type="number"
                  required
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Période</Label>
                <Input
                  required
                  value={form.period}
                  onChange={(e) => setForm({ ...form, period: e.target.value })}
                  placeholder="T1, Janvier, Annuel..."
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Référence</Label>
                <Input
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Statut</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v ?? "NOT_STARTED" })}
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
              <div className="space-y-1">
                <Label>Date de déclaration</Label>
                <Input
                  type="date"
                  value={form.declarationDate}
                  onChange={(e) => setForm({ ...form, declarationDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Date d&apos;échéance</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Montant déclaré ({form.currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.declaredAmount}
                  onChange={(e) => setForm({ ...form, declaredAmount: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Montant payé ({form.currency})</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.paidAmount}
                  onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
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

            {editing && (
              <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                <Label className="text-xs text-[#64748B]">Lier un document justificatif</Label>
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
                    onClick={() => handleAttachDoc(editing.id)}
                  >
                    Lier
                  </Button>
                </div>
              </div>
            )}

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
            <AlertDialogTitle>Supprimer cette déclaration ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action supprimera définitivement l&apos;enregistrement de la déclaration.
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
