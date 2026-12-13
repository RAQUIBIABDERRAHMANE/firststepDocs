"use client";

import React, { useEffect, useState } from "react";
import { toast } from "@/lib/toast";
import { Copy, Link2, Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate } from "@/lib/utils/format";
import { island } from "@/lib/island";

export type ShareScopeValue =
  | "DOCUMENT"
  | "INVOICE"
  | "DECLARATION"
  | "PARTY_STATEMENT";

interface ShareRecord {
  id: string;
  token: string;
  scope: ShareScopeValue;
  entityId: string;
  label: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  lastAccessedAt: string | null;
  accessCount: number;
  createdAt: string;
}

export function ShareDialog({
  open,
  onOpenChange,
  scope,
  entityId,
  entityLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: ShareScopeValue;
  entityId: string;
  entityLabel: string;
}) {
  const [shares, setShares] = useState<ShareRecord[]>([]);
  const [creating, setCreating] = useState(false);
  const [expiry, setExpiry] = useState("7");
  const [label, setLabel] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    void (async () => {
      const res = await fetch("/api/shares");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      if (cancelled) return;
      setShares(
        (data.shares as ShareRecord[]).filter(
          (share) => share.scope === scope && share.entityId === entityId
        )
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [open, scope, entityId]);

  async function writeClipboard(token: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/share/${token}`
      );
      return true;
    } catch {
      return false;
    }
  }

  async function createShare() {
    setCreating(true);
    try {
      const res = await fetch("/api/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          entityId,
          label: label.trim() || null,
          expiresInDays: expiry === "never" ? null : Number(expiry),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        island.error({
          title: data.error ?? "Création du lien impossible.",
        });
        return;
      }

      const share = data.share as ShareRecord;
      setShares((prev) => [share, ...prev]);
      setLabel("");

      const copied = await writeClipboard(share.token);
      island.success({
        title: "Lien de partage créé",
        description: copied
          ? "Copié dans le presse-papiers. Envoyez-le vous-même : aucun email n'est envoyé."
          : "Copiez-le avec le bouton ci-dessous.",
        button: {
          title: "Copier le lien",
          onClick: () => {
            void writeClipboard(share.token).then((ok) => {
              if (!ok) {
                toast.info(
                  `Lien : ${window.location.origin}/share/${share.token}`
                );
              }
            });
          },
        },
      });
    } finally {
      setCreating(false);
    }
  }

  async function copyLink(token: string) {
    const copied = await writeClipboard(token);
    if (copied) {
      toast.success("Lien copié. Envoyez-le vous-même : aucun email n'est envoyé.");
    } else {
      toast.info(`Lien : ${window.location.origin}/share/${token}`);
    }
  }

  async function revoke(id: string) {
    const res = await fetch(`/api/shares/${id}`, { method: "DELETE" });
    if (!res.ok) {
      island.error({ title: "Révocation impossible." });
      return;
    }
    setShares((prev) =>
      prev.map((share) =>
        share.id === id ? { ...share, revokedAt: new Date().toISOString() } : share
      )
    );
    island.warning({
      title: "Lien révoqué",
      description: "Il ne donne plus accès au document partagé.",
    });
  }

  const activeShares = shares.filter((share) => !share.revokedAt);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-[#0066FF]" />
            Partager « {entityLabel} »
          </DialogTitle>
          <DialogDescription>
            Un lien privé, sans compte. Aucun email n&apos;est envoyé : copiez-le
            et transmettez-le vous-même.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <div className="space-y-1.5">
              <Label htmlFor="share-label">Libellé (optionnel)</Label>
              <Input
                id="share-label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Comptable, client…"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Expiration</Label>
              <Select value={expiry} onValueChange={(value) => setExpiry(value ?? "7")}>
                <SelectTrigger className="w-full bg-white sm:w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">7 jours</SelectItem>
                  <SelectItem value="30">30 jours</SelectItem>
                  <SelectItem value="90">90 jours</SelectItem>
                  <SelectItem value="never">Jamais</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            onClick={createShare}
            disabled={creating}
            className="w-full bg-[#0066FF] text-white"
          >
            {creating ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Link2 className="mr-1.5 h-4 w-4" />
            )}
            Créer et copier le lien
          </Button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
            Liens existants
          </p>
          {activeShares.length === 0 ? (
            <p className="text-sm text-[#64748B]">Aucun lien actif.</p>
          ) : (
            <ul className="space-y-2">
              {activeShares.map((share) => (
                <li
                  key={share.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm text-[#0F172A]">
                      {share.label || "Sans libellé"}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {share.expiresAt
                        ? `Expire le ${formatDate(share.expiresAt)}`
                        : "Sans expiration"}{" "}
                      · {share.accessCount} ouverture(s)
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => copyLink(share.token)}
                      aria-label="Copier le lien"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[#EF4444]"
                      onClick={() => revoke(share.id)}
                      aria-label="Révoquer le lien"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
