"use client";

import React, { useMemo, useState } from "react";
import { toast } from "@/lib/toast";
import { Building2, Pencil, Plus, Search, Share2, Trash2 } from "lucide-react";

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

export type PartyTypeValue = "CLIENT" | "SUPPLIER" | "BOTH";

export interface PartyItem {
  id: string;
  type: PartyTypeValue;
  name: string;
  legalName: string | null;
  ice: string | null;
  taxIdentifier: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string;
  notes: string | null;
  isArchived: boolean;
  _count: { payments: number; declarations: number; invoices: number };
}

const TYPE_META: Record<
  PartyTypeValue,
  { label: string; variant: "info-light" | "warning-light" | "secondary" }
> = {
  CLIENT: { label: "Client", variant: "info-light" },
  SUPPLIER: { label: "Fournisseur", variant: "warning-light" },
  BOTH: { label: "Client & fournisseur", variant: "secondary" },
};

const EMPTY_FORM = {
  type: "CLIENT" as PartyTypeValue,
  name: "",
  legalName: "",
  ice: "",
  taxIdentifier: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "Morocco",
  notes: "",
};

type PartyForm = typeof EMPTY_FORM;

export function ClientsClient({ initialParties }: { initialParties: PartyItem[] }) {
  const [parties, setParties] = useState<PartyItem[]>(initialParties);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | PartyTypeValue>("ALL");
  const [showArchived, setShowArchived] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PartyItem | null>(null);
  const [form, setForm] = useState<PartyForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PartyItem | null>(null);
  const [shareTarget, setShareTarget] = useState<PartyItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parties.filter((party) => {
      if (party.isArchived !== showArchived) return false;
      if (typeFilter !== "ALL" && party.type !== typeFilter) return false;
      if (!q) return true;
      return [party.name, party.legalName, party.email, party.ice, party.city]
        .filter(Boolean)
        .some((value) => (value as string).toLowerCase().includes(q));
    });
  }, [parties, query, typeFilter, showArchived]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(party: PartyItem) {
    setEditing(party);
    setForm({
      type: party.type,
      name: party.name,
      legalName: party.legalName ?? "",
      ice: party.ice ?? "",
      taxIdentifier: party.taxIdentifier ?? "",
      email: party.email ?? "",
      phone: party.phone ?? "",
      address: party.address ?? "",
      city: party.city ?? "",
      country: party.country,
      notes: party.notes ?? "",
    });
    setDialogOpen(true);
  }

  function update<K extends keyof PartyForm>(key: K, value: PartyForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;

    setSaving(true);
    try {
      const url = editing ? `/api/parties/${editing.id}` : "/api/parties";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Enregistrement impossible.");
        return;
      }

      const party: PartyItem = {
        ...data.party,
        _count: editing?._count ?? {
          payments: 0,
          declarations: 0,
          invoices: 0,
        },
      };

      setParties((prev) =>
        editing
          ? prev.map((item) => (item.id === party.id ? party : item))
          : [...prev, party].sort((a, b) => a.name.localeCompare(b.name, "fr"))
      );
      setDialogOpen(false);
      toast.success(editing ? "Fiche mise à jour." : "Fiche créée.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const res = await fetch(`/api/parties/${target.id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Suppression impossible.");
      return;
    }
    const data = await res.json();

    if (data.archived) {
      setParties((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, isArchived: true } : item
        )
      );
      island.warning({
        title: "Fiche archivée",
        description: target.name,
        secondaryButton: {
          title: "Annuler",
          onClick: () => {
            void unarchive(target);
          },
        },
      });
    } else {
      setParties((prev) => prev.filter((item) => item.id !== target.id));
      toast.success("Fiche supprimée.");
    }
    setDeleteTarget(null);
  }

  async function unarchive(party: PartyItem) {
    const res = await fetch(`/api/parties/${party.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: false }),
    });
    if (res.ok) {
      setParties((prev) =>
        prev.map((item) =>
          item.id === party.id ? { ...item, isArchived: false } : item
        )
      );
      island.success({ title: "Fiche restaurée", description: party.name });
    } else {
      island.error({ title: "Restauration impossible." });
    }
  }

  return (
    <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Clients &amp; fournisseurs
          </h1>
          <p className="text-sm text-[#64748B]">
            Les tiers de l&apos;entreprise, reliés à ses documents, paiements et
            factures.
          </p>
        </div>
        <Button
          size="sm"
          onClick={openCreate}
          className="bg-[#0066FF] text-white hover:bg-[#0052CC]"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          Nouveau tiers
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un nom, un ICE, un email…"
            className="bg-white pl-8"
          />
        </div>
        <Select
          value={typeFilter}
          onValueChange={(value) =>
            setTypeFilter((value ?? "ALL") as "ALL" | PartyTypeValue)
          }
        >
          <SelectTrigger className="w-full bg-white sm:w-44">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Tous les types</SelectItem>
            <SelectItem value="CLIENT">Clients</SelectItem>
            <SelectItem value="SUPPLIER">Fournisseurs</SelectItem>
            <SelectItem value="BOTH">Les deux</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={showArchived ? "secondary" : "outline"}
          size="sm"
          onClick={() => setShowArchived((value) => !value)}
          className="border-[#E2E8F0] bg-white"
        >
          {showArchived ? "Voir les actifs" : "Voir les archivés"}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 text-center">
          <Building2 className="mx-auto mb-3 h-10 w-10 text-[#64748B]/40" />
          <p className="text-sm font-medium text-[#0F172A]">
            {showArchived ? "Aucun tiers archivé." : "Aucun tiers enregistré."}
          </p>
          {!showArchived && (
            <Button size="sm" onClick={openCreate} className="mt-4 bg-[#0066FF] text-white">
              Créer le premier tiers
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-[#F8FAFC]">
                <TableHead>Nom</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>ICE / IF</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead className="text-right">Références</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((party) => {
                const meta = TYPE_META[party.type];
                const references =
                  party._count.payments +
                  party._count.invoices +
                  party._count.declarations;
                return (
                  <TableRow key={party.id}>
                    <TableCell>
                      <p className="font-medium text-[#0F172A]">{party.name}</p>
                      <p className="text-xs text-[#64748B]">
                        {party.legalName || party.city || "—"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      {party.ice || "—"}
                      {party.taxIdentifier ? ` / ${party.taxIdentifier}` : ""}
                    </TableCell>
                    <TableCell className="text-xs text-[#64748B]">
                      <p>{party.email || "—"}</p>
                      <p>{party.phone || ""}</p>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums text-[#64748B]">
                      {references}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => setShareTarget(party)}
                          aria-label={`Partager le relevé de ${party.name}`}
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(party)}
                          aria-label={`Modifier ${party.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-[#EF4444]"
                          onClick={() => setDeleteTarget(party)}
                          aria-label={`Supprimer ${party.name}`}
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
        <DialogContent className="bg-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Modifier le tiers" : "Nouveau tiers"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="party-name">Nom *</Label>
                <Input
                  id="party-name"
                  required
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) =>
                    update("type", (value ?? "CLIENT") as PartyTypeValue)
                  }
                >
                  <SelectTrigger className="w-full bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CLIENT">Client</SelectItem>
                    <SelectItem value="SUPPLIER">Fournisseur</SelectItem>
                    <SelectItem value="BOTH">Client &amp; fournisseur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="party-legal">Raison sociale</Label>
              <Input
                id="party-legal"
                value={form.legalName}
                onChange={(event) => update("legalName", event.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="party-ice">ICE</Label>
                <Input
                  id="party-ice"
                  value={form.ice}
                  onChange={(event) => update("ice", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="party-if">Identifiant fiscal</Label>
                <Input
                  id="party-if"
                  value={form.taxIdentifier}
                  onChange={(event) => update("taxIdentifier", event.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="party-email">Email</Label>
                <Input
                  id="party-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => update("email", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="party-phone">Téléphone</Label>
                <Input
                  id="party-phone"
                  value={form.phone}
                  onChange={(event) => update("phone", event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="party-address">Adresse</Label>
              <Input
                id="party-address"
                value={form.address}
                onChange={(event) => update("address", event.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="party-city">Ville</Label>
                <Input
                  id="party-city"
                  value={form.city}
                  onChange={(event) => update("city", event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="party-country">Pays</Label>
                <Input
                  id="party-country"
                  value={form.country}
                  onChange={(event) => update("country", event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="party-notes">Notes</Label>
              <Textarea
                id="party-notes"
                rows={2}
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saving} className="bg-[#0066FF] text-white">
                {saving ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {shareTarget ? (
        <ShareDialog
          open={Boolean(shareTarget)}
          onOpenChange={(open) => !open && setShareTarget(null)}
          scope="PARTY_STATEMENT"
          entityId={shareTarget.id}
          entityLabel={shareTarget.name}
        />
      ) : null}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Supprimer « {deleteTarget?.name} » ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget &&
              deleteTarget._count.payments +
                deleteTarget._count.invoices +
                deleteTarget._count.declarations >
                0
                ? "Ce tiers est référencé : il sera archivé et restera lié à son historique."
                : "Aucun document ne le référence : il sera définitivement supprimé."}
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
