"use client";

import React, { useState } from "react";
import { toast } from "@/lib/toast";
import {
  Plus,
  Search,
  History,
  Pencil,
  Trash2,
  Loader2,
  List,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { formatDate } from "@/lib/utils/format";

export interface AdminRequestItem {
  id: string;
  reference: string | null;
  title: string;
  type: string;
  description: string | null;
  requestDate: string;
  decisionDate: string | null;
  status: string;
  notes: string | null;
}

export interface ActivityLogItem {
  id: string;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
  userName: string;
}

interface Props {
  initialRequests: AdminRequestItem[];
  activityLogs: ActivityLogItem[];
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Brouillon", className: "bg-[#F1F5F9] text-[#64748B]" },
  SUBMITTED: { label: "Soumise", className: "bg-[#0066FF]/10 text-[#0066FF]" },
  UNDER_REVIEW: { label: "En cours d'examen", className: "bg-[#F59E0B]/10 text-[#F59E0B]" },
  ACCEPTED: { label: "Acceptée", className: "bg-[#10B981]/10 text-[#10B981]" },
  REJECTED: { label: "Rejetée", className: "bg-[#EF4444]/10 text-[#EF4444]" },
  CANCELLED: { label: "Annulée", className: "bg-[#F1F5F9] text-[#64748B]" },
};

export function AdministrationClient({ initialRequests, activityLogs }: Props) {
  const [requests, setRequests] = useState<AdminRequestItem[]>(initialRequests);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"timeline" | "table">("timeline");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminRequestItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminRequestItem | null>(null);

  const [form, setForm] = useState({
    reference: "",
    title: "",
    type: "Modification RC",
    description: "",
    requestDate: new Date().toISOString().slice(0, 10),
    decisionDate: "",
    status: "DRAFT",
    notes: "",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      reference: "",
      title: "",
      type: "Modification RC",
      description: "",
      requestDate: new Date().toISOString().slice(0, 10),
      decisionDate: "",
      status: "DRAFT",
      notes: "",
    });
    setDialogOpen(true);
  }

  function openEdit(item: AdminRequestItem) {
    setEditing(item);
    setForm({
      reference: item.reference ?? "",
      title: item.title,
      type: item.type,
      description: item.description ?? "",
      requestDate: item.requestDate.slice(0, 10),
      decisionDate: item.decisionDate ? item.decisionDate.slice(0, 10) : "",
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
        decisionDate: form.decisionDate || null,
      };
      const url = editing ? `/api/administration/${editing.id}` : "/api/administration";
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
        setRequests((prev) => prev.map((r) => (r.id === editing.id ? data.request : r)));
        toast.success("Demande mise à jour.");
      } else {
        setRequests((prev) => [data.request, ...prev]);
        toast.success("Demande enregistrée.");
      }
      setDialogOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/administration/${deleteTarget.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setRequests((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      toast.success("Demande supprimée.");
      setDeleteTarget(null);
    }
  }

  const filtered = requests.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      (r.reference ?? "").toLowerCase().includes(q) ||
      r.type.toLowerCase().includes(q)
    );
  });

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Historique administratif
          </h1>
          <p className="text-sm text-[#64748B]">
            Suivi des demandes administratives officielles et journal interne d&apos;activité
          </p>
        </div>
        <Button onClick={openCreate} className="bg-[#0066FF] hover:bg-[#0052CC] text-white">
          <Plus className="mr-1.5 h-4 w-4" />
          Nouvelle demande
        </Button>
      </div>

      <Tabs defaultValue="requests" className="space-y-4">
        <TabsList className="bg-white border border-[#E2E8F0]">
          <TabsTrigger value="requests">Demandes administratives ({requests.length})</TabsTrigger>
          <TabsTrigger value="activity">Journal interne d&apos;activité ({activityLogs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="space-y-4">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[#64748B]" />
                <Input
                  placeholder="Rechercher par titre, référence, type..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
              <div className="flex items-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
                <Button
                  variant={viewMode === "timeline" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setViewMode("timeline")}
                >
                  <Clock className="mr-1 h-3.5 w-3.5" /> Chronologie
                </Button>
                <Button
                  variant={viewMode === "table" ? "secondary" : "ghost"}
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setViewMode("table")}
                >
                  <List className="mr-1 h-3.5 w-3.5" /> Tableau
                </Button>
              </div>
            </CardContent>
          </Card>

          {filtered.length === 0 ? (
            <Card className="border-[#E2E8F0] bg-white shadow-none">
              <CardContent className="flex flex-col items-center justify-center py-14 text-center">
                <History className="h-10 w-10 text-[#64748B]/40 mb-3" />
                <p className="text-sm font-medium text-[#0F172A]">
                  Aucune demande administrative enregistrée
                </p>
              </CardContent>
            </Card>
          ) : viewMode === "timeline" ? (
            <div className="space-y-3 border-l-2 border-[#E2E8F0] ml-3 pl-5">
              {filtered.map((item) => {
                const st = STATUS_LABELS[item.status] ?? STATUS_LABELS.DRAFT;
                return (
                  <Card key={item.id} className="border-[#E2E8F0] bg-white shadow-none">
                    <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#0F172A]">
                            {item.title}
                          </span>
                          <Badge className={`${st.className} border-0`}>{st.label}</Badge>
                          {item.reference && (
                            <span className="text-xs font-mono text-[#64748B]">
                              #{item.reference}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {item.type} • Demande : {formatDate(item.requestDate)}
                          {item.decisionDate ? ` • Décision : ${formatDate(item.decisionDate)}` : ""}
                        </p>
                        {item.description && (
                          <p className="text-xs text-[#0F172A] pt-1">{item.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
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
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card className="border-[#E2E8F0] bg-white shadow-none overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#F8FAFC]">
                    <TableHead>Référence</TableHead>
                    <TableHead>Titre</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Date demande</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => {
                    const st = STATUS_LABELS[item.status] ?? STATUS_LABELS.DRAFT;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs">
                          {item.reference || "—"}
                        </TableCell>
                        <TableCell className="font-medium">{item.title}</TableCell>
                        <TableCell className="text-xs text-[#64748B]">{item.type}</TableCell>
                        <TableCell className="text-xs text-[#64748B]">
                          {formatDate(item.requestDate)}
                        </TableCell>
                        <TableCell>
                          <Badge className={`${st.className} border-0`}>{st.label}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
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
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="activity">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardContent className="p-4 divide-y divide-[#E2E8F0]">
              {activityLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  Aucune activité enregistrée.
                </p>
              ) : (
                activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-[11px] font-mono">
                        {log.entityType}
                      </Badge>
                      <span className="text-[#0F172A]">{log.summary}</span>
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {log.userName} • {formatDate(log.createdAt, "dd/MM/yyyy HH:mm")}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifier la demande" : "Nouvelle demande administrative"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Référence</Label>
                <Input
                  value={form.reference}
                  onChange={(e) => setForm({ ...form, reference: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Type *</Label>
                <Input
                  required
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Titre *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Date demande *</Label>
                <Input
                  type="date"
                  required
                  value={form.requestDate}
                  onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Date décision</Label>
                <Input
                  type="date"
                  value={form.decisionDate}
                  onChange={(e) => setForm({ ...form, decisionDate: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Statut</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v ?? "DRAFT" })}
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
            <div className="space-y-1">
              <Label>Description</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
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
            <AlertDialogTitle>Supprimer cette demande ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action supprimera définitivement l&apos;enregistrement.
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
