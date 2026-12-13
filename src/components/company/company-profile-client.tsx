"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import {
  Building2,
  User,
  Scale,
  Receipt,
  Shield,
  MapPin,
  Landmark,
  Phone,
  History,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  Paperclip,
  Trash2,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatDate, maskSensitiveValue } from "@/lib/utils/format";

interface DocumentOption {
  id: string;
  title: string;
  originalFilename: string;
}

interface AttachmentItem {
  id: string;
  entityId: string;
  document: DocumentOption;
}

interface ActivityItem {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  userName: string;
}

interface CompanyData {
  id: string;
  name: string;
  tradeName: string | null;
  description: string | null;
  legalForm: string | null;
  activity: string | null;
  status: string | null;
  registrationNumber: string | null;
  registrationDate: string | null;
  registrationStatus: string | null;
  country: string;
  region: string | null;
  city: string | null;
  address: string | null;
  postalCode: string | null;
  ownerName: string | null;
  ownerCIN: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  ownerNationality: string | null;
  ownerAddress: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  socialLinks: Record<string, string> | null;
  ice: string | null;
  taxIdentifier: string | null;
  professionalTaxNumber: string | null;
  taxStatus: string | null;
  taxNotes: string | null;
  cnssNumber: string | null;
  cnssStatus: string | null;
  cnssRegistrationDate: string | null;
  cnssNotes: string | null;
  bankName: string | null;
  bankAccountHolder: string | null;
  rib: string | null;
  bankAccountNumber: string | null;
  bankCurrency: string;
  bankNotes: string | null;
  logo: string | null;
  verifiedFields: Record<string, boolean> | null;
  sectionNotes: Record<string, string> | null;
  updatedAt: string;
}

interface Props {
  initialCompany: CompanyData;
  documents: DocumentOption[];
  initialAttachments: AttachmentItem[];
  activities: ActivityItem[];
}

export function CompanyProfileClient({
  initialCompany,
  documents,
  initialAttachments,
  activities,
}: Props) {
  const router = useRouter();
  const [form, setForm] = useState<CompanyData>(initialCompany);
  const [saving, setSaving] = useState(false);
  const [showSensitiveBank, setShowSensitiveBank] = useState(false);
  const [attachments, setAttachments] = useState<AttachmentItem[]>(initialAttachments);
  const [selectedDocBySection, setSelectedDocBySection] = useState<Record<string, string>>({});

  const verified = form.verifiedFields ?? {};
  const notes = form.sectionNotes ?? {};
  const socials = form.socialLinks ?? {};

  function updateField<K extends keyof CompanyData>(key: K, value: CompanyData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleVerified(sectionKey: string, val: boolean) {
    setForm((prev) => ({
      ...prev,
      verifiedFields: { ...(prev.verifiedFields ?? {}), [sectionKey]: val },
    }));
  }

  function updateSectionNote(sectionKey: string, val: string) {
    setForm((prev) => ({
      ...prev,
      sectionNotes: { ...(prev.sectionNotes ?? {}), [sectionKey]: val },
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("La raison sociale est obligatoire.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erreur lors de l'enregistrement.");
        return;
      }
      toast.success("Profil de l'entreprise enregistré.");
      router.refresh();
    } catch {
      toast.error("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAttachDocument(sectionKey: string) {
    const docId = selectedDocBySection[sectionKey];
    if (!docId) return;
    try {
      const res = await fetch("/api/attachments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: docId,
          entityType: "COMPANY_FIELD",
          entityId: sectionKey,
          label: sectionKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Impossible de lier le document.");
        return;
      }
      setAttachments((prev) => {
        const filtered = prev.filter((a) => a.id !== data.attachment.id);
        return [...filtered, { id: data.attachment.id, entityId: sectionKey, document: data.attachment.document }];
      });
      setSelectedDocBySection((prev) => ({ ...prev, [sectionKey]: "" }));
      toast.success("Document justificatif lié.");
    } catch {
      toast.error("Erreur lors de la liaison du document.");
    }
  }

  async function handleRemoveAttachment(id: string) {
    await fetch(`/api/attachments?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    toast.success("Liaison supprimée.");
  }

  const renderSectionFooter = (sectionKey: string) => {
    const sectionAttachments = attachments.filter((a) => a.entityId === sectionKey);
    return (
      <div className="mt-6 pt-4 border-t border-[#E2E8F0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Switch
              checked={Boolean(verified[sectionKey])}
              onCheckedChange={(val) => toggleVerified(sectionKey, val)}
              id={`verify-${sectionKey}`}
            />
            <Label htmlFor={`verify-${sectionKey}`} className="text-xs font-medium text-[#0F172A] cursor-pointer">
              Marquer cette section comme vérifiée
            </Label>
            {verified[sectionKey] && (
              <Badge className="bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20 hover:bg-[#10B981]/10">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Vérifié
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-[#64748B]">Notes internes de la section</Label>
          <Textarea
            rows={2}
            value={notes[sectionKey] ?? ""}
            onChange={(e) => updateSectionNote(sectionKey, e.target.value)}
            placeholder="Notes internes, rappels de vérification..."
            className="text-sm"
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-[#64748B] flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5" />
            Documents justificatifs liés
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedDocBySection[sectionKey] ?? ""}
              onValueChange={(val) =>
                setSelectedDocBySection((prev) => ({ ...prev, [sectionKey]: val ?? "" }))
              }
            >
              <SelectTrigger className="w-full sm:w-72 bg-white">
                <SelectValue placeholder="Sélectionner un document..." />
              </SelectTrigger>
              <SelectContent>
                {documents.length === 0 ? (
                  <div className="p-2 text-xs text-[#64748B]">
                    Aucun document archivé disponible
                  </div>
                ) : (
                  documents.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.title} ({d.originalFilename})
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!selectedDocBySection[sectionKey]}
              onClick={() => handleAttachDocument(sectionKey)}
            >
              Lier
            </Button>
          </div>
          {sectionAttachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {sectionAttachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs"
                >
                  <a
                    href={`/api/documents/${att.document.id}/download`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#0066FF] hover:underline inline-flex items-center gap-1"
                  >
                    {att.document.title}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="text-[#64748B] hover:text-[#EF4444]"
                    aria-label="Retirer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={handleSave}>
      <PageEnter className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Profil de l&apos;entreprise
          </h1>
          <p className="text-sm text-[#64748B]">
            Dernière modification : {formatDate(form.updatedAt, "dd/MM/yyyy HH:mm")}
          </p>
        </div>
        <Button
          type="submit"
          disabled={saving}
          className="bg-[#0066FF] hover:bg-[#0052CC] text-white"
        >
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Enregistrer les modifications
        </Button>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1 bg-white border border-[#E2E8F0] p-1">
          <TabsTrigger value="general" className="gap-1.5 text-xs">
            <Building2 className="h-3.5 w-3.5" /> Général
          </TabsTrigger>
          <TabsTrigger value="owner" className="gap-1.5 text-xs">
            <User className="h-3.5 w-3.5" /> Dirigeant
          </TabsTrigger>
          <TabsTrigger value="legal" className="gap-1.5 text-xs">
            <Scale className="h-3.5 w-3.5" /> Juridique
          </TabsTrigger>
          <TabsTrigger value="tax" className="gap-1.5 text-xs">
            <Receipt className="h-3.5 w-3.5" /> Fiscalité
          </TabsTrigger>
          <TabsTrigger value="cnss" className="gap-1.5 text-xs">
            <Shield className="h-3.5 w-3.5" /> CNSS
          </TabsTrigger>
          <TabsTrigger value="address" className="gap-1.5 text-xs">
            <MapPin className="h-3.5 w-3.5" /> Adresse
          </TabsTrigger>
          <TabsTrigger value="banking" className="gap-1.5 text-xs">
            <Landmark className="h-3.5 w-3.5" /> Banque
          </TabsTrigger>
          <TabsTrigger value="contact" className="gap-1.5 text-xs">
            <Phone className="h-3.5 w-3.5" /> Contact
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5 text-xs">
            <History className="h-3.5 w-3.5" /> Historique
          </TabsTrigger>
        </TabsList>

        {/* A. General */}
        <TabsContent value="general">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">A. Informations générales</CardTitle>
              <CardDescription>Identité commerciale et activité principale</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Raison sociale *</Label>
                  <Input
                    id="name"
                    required
                    value={form.name}
                    onChange={(e) => updateField("name", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tradeName">Nom commercial / Enseigne</Label>
                  <Input
                    id="tradeName"
                    value={form.tradeName ?? ""}
                    onChange={(e) => updateField("tradeName", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="legalForm">Forme juridique</Label>
                  <Input
                    id="legalForm"
                    placeholder="Ex: SARL, SARL AU, SA, Auto-entrepreneur"
                    value={form.legalForm ?? ""}
                    onChange={(e) => updateField("legalForm", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="status">Statut de l&apos;entreprise</Label>
                  <Input
                    id="status"
                    placeholder="Ex: Active, En cours de création"
                    value={form.status ?? ""}
                    onChange={(e) => updateField("status", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="activity">Activité principale</Label>
                  <Input
                    id="activity"
                    value={form.activity ?? ""}
                    onChange={(e) => updateField("activity", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="registrationDate">Date de création / immatriculation</Label>
                  <Input
                    id="registrationDate"
                    type="date"
                    value={form.registrationDate ? form.registrationDate.slice(0, 10) : ""}
                    onChange={(e) => updateField("registrationDate", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Description de l&apos;entreprise</Label>
                <Textarea
                  id="description"
                  rows={3}
                  value={form.description ?? ""}
                  onChange={(e) => updateField("description", e.target.value)}
                />
              </div>
              {renderSectionFooter("general")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* B. Owner */}
        <TabsContent value="owner">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">B. Informations du dirigeant / propriétaire</CardTitle>
              <CardDescription>Représentant légal de l&apos;entreprise</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ownerName">Nom complet</Label>
                  <Input
                    id="ownerName"
                    value={form.ownerName ?? ""}
                    onChange={(e) => updateField("ownerName", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ownerCIN">CIN / Passeport</Label>
                  <Input
                    id="ownerCIN"
                    value={form.ownerCIN ?? ""}
                    onChange={(e) => updateField("ownerCIN", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ownerEmail">Email personnel / dirigeant</Label>
                  <Input
                    id="ownerEmail"
                    type="email"
                    value={form.ownerEmail ?? ""}
                    onChange={(e) => updateField("ownerEmail", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ownerPhone">Téléphone</Label>
                  <Input
                    id="ownerPhone"
                    value={form.ownerPhone ?? ""}
                    onChange={(e) => updateField("ownerPhone", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ownerNationality">Nationalité</Label>
                  <Input
                    id="ownerNationality"
                    value={form.ownerNationality ?? ""}
                    onChange={(e) => updateField("ownerNationality", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ownerAddress">Adresse personnelle</Label>
                  <Input
                    id="ownerAddress"
                    value={form.ownerAddress ?? ""}
                    onChange={(e) => updateField("ownerAddress", e.target.value)}
                  />
                </div>
              </div>
              {renderSectionFooter("owner")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* C. Legal */}
        <TabsContent value="legal">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">C. Informations juridiques</CardTitle>
              <CardDescription>Registre de commerce et identifiants légaux (Maroc)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ice">ICE (Identifiant Commun de l&apos;Entreprise)</Label>
                  <Input
                    id="ice"
                    className="font-mono"
                    value={form.ice ?? ""}
                    onChange={(e) => updateField("ice", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="registrationNumber">Numéro RC (Registre de Commerce)</Label>
                  <Input
                    id="registrationNumber"
                    className="font-mono"
                    value={form.registrationNumber ?? ""}
                    onChange={(e) => updateField("registrationNumber", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="registrationStatus">Statut d&apos;immatriculation</Label>
                  <Input
                    id="registrationStatus"
                    value={form.registrationStatus ?? ""}
                    onChange={(e) => updateField("registrationStatus", e.target.value)}
                  />
                </div>
              </div>
              {renderSectionFooter("legal")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* D. Tax */}
        <TabsContent value="tax">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">D. Informations fiscales</CardTitle>
              <CardDescription>Identifiant Fiscal (IF) et Taxe Professionnelle (TP)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="taxIdentifier">Identifiant Fiscal (IF)</Label>
                  <Input
                    id="taxIdentifier"
                    className="font-mono"
                    value={form.taxIdentifier ?? ""}
                    onChange={(e) => updateField("taxIdentifier", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="professionalTaxNumber">Taxe Professionnelle (TP)</Label>
                  <Input
                    id="professionalTaxNumber"
                    className="font-mono"
                    value={form.professionalTaxNumber ?? ""}
                    onChange={(e) => updateField("professionalTaxNumber", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="taxStatus">Statut fiscal</Label>
                  <Input
                    id="taxStatus"
                    value={form.taxStatus ?? ""}
                    onChange={(e) => updateField("taxStatus", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxNotes">Notes fiscales</Label>
                <Textarea
                  id="taxNotes"
                  rows={3}
                  value={form.taxNotes ?? ""}
                  onChange={(e) => updateField("taxNotes", e.target.value)}
                />
              </div>
              {renderSectionFooter("tax")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* E. CNSS */}
        <TabsContent value="cnss">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">E. Informations CNSS (Optionnel)</CardTitle>
              <CardDescription>Affiliation sociale selon la situation de l&apos;entreprise</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cnssStatus">Statut CNSS</Label>
                  <Input
                    id="cnssStatus"
                    placeholder="Ex: Affiliée, Non applicable"
                    value={form.cnssStatus ?? ""}
                    onChange={(e) => updateField("cnssStatus", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cnssNumber">Numéro d&apos;affiliation CNSS</Label>
                  <Input
                    id="cnssNumber"
                    className="font-mono"
                    value={form.cnssNumber ?? ""}
                    onChange={(e) => updateField("cnssNumber", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cnssRegistrationDate">Date d&apos;affiliation</Label>
                  <Input
                    id="cnssRegistrationDate"
                    type="date"
                    value={form.cnssRegistrationDate ? form.cnssRegistrationDate.slice(0, 10) : ""}
                    onChange={(e) => updateField("cnssRegistrationDate", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cnssNotes">Notes CNSS</Label>
                <Textarea
                  id="cnssNotes"
                  rows={2}
                  value={form.cnssNotes ?? ""}
                  onChange={(e) => updateField("cnssNotes", e.target.value)}
                />
              </div>
              {renderSectionFooter("cnss")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* F. Address */}
        <TabsContent value="address">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">F. Adresse du siège social</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="country">Pays</Label>
                  <Input
                    id="country"
                    value={form.country}
                    onChange={(e) => updateField("country", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="region">Région</Label>
                  <Input
                    id="region"
                    value={form.region ?? ""}
                    onChange={(e) => updateField("region", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="city">Ville</Label>
                  <Input
                    id="city"
                    value={form.city ?? ""}
                    onChange={(e) => updateField("city", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="postalCode">Code postal</Label>
                  <Input
                    id="postalCode"
                    value={form.postalCode ?? ""}
                    onChange={(e) => updateField("postalCode", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">Adresse complète</Label>
                <Input
                  id="address"
                  value={form.address ?? ""}
                  onChange={(e) => updateField("address", e.target.value)}
                />
              </div>
              {renderSectionFooter("address")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* G. Banking */}
        <TabsContent value="banking">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">G. Coordonnées bancaires (Données sensibles)</CardTitle>
                <CardDescription>
                  Masquées par défaut pour prévenir toute exposition accidentelle
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSensitiveBank((s) => !s)}
              >
                {showSensitiveBank ? (
                  <>
                    <EyeOff className="mr-1.5 h-4 w-4" /> Masquer
                  </>
                ) : (
                  <>
                    <Eye className="mr-1.5 h-4 w-4" /> Afficher
                  </>
                )}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="bankName">Banque</Label>
                  <Input
                    id="bankName"
                    value={form.bankName ?? ""}
                    onChange={(e) => updateField("bankName", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bankAccountHolder">Titulaire du compte</Label>
                  <Input
                    id="bankAccountHolder"
                    value={form.bankAccountHolder ?? ""}
                    onChange={(e) => updateField("bankAccountHolder", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rib">RIB (24 chiffres)</Label>
                  {showSensitiveBank ? (
                    <Input
                      id="rib"
                      className="font-mono"
                      value={form.rib ?? ""}
                      onChange={(e) => updateField("rib", e.target.value)}
                    />
                  ) : (
                    <Input
                      readOnly
                      value={maskSensitiveValue(form.rib)}
                      className="font-mono bg-[#F8FAFC] text-[#64748B]"
                    />
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bankAccountNumber">Numéro de compte</Label>
                  {showSensitiveBank ? (
                    <Input
                      id="bankAccountNumber"
                      className="font-mono"
                      value={form.bankAccountNumber ?? ""}
                      onChange={(e) => updateField("bankAccountNumber", e.target.value)}
                    />
                  ) : (
                    <Input
                      readOnly
                      value={maskSensitiveValue(form.bankAccountNumber)}
                      className="font-mono bg-[#F8FAFC] text-[#64748B]"
                    />
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="bankCurrency">Devise</Label>
                  <Input
                    id="bankCurrency"
                    value={form.bankCurrency}
                    onChange={(e) => updateField("bankCurrency", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bankNotes">Notes bancaires</Label>
                <Textarea
                  id="bankNotes"
                  rows={2}
                  value={form.bankNotes ?? ""}
                  onChange={(e) => updateField("bankNotes", e.target.value)}
                />
              </div>
              {renderSectionFooter("banking")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* H. Contact */}
        <TabsContent value="contact">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">H. Coordonnées de contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email professionnel</Label>
                  <Input
                    id="email"
                    type="email"
                    value={form.email ?? ""}
                    onChange={(e) => updateField("email", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Téléphone professionnel</Label>
                  <Input
                    id="phone"
                    value={form.phone ?? ""}
                    onChange={(e) => updateField("phone", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="website">Site web</Label>
                  <Input
                    id="website"
                    placeholder="https://..."
                    value={form.website ?? ""}
                    onChange={(e) => updateField("website", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="linkedin">LinkedIn</Label>
                  <Input
                    id="linkedin"
                    placeholder="https://linkedin.com/company/..."
                    value={socials.linkedin ?? ""}
                    onChange={(e) =>
                      updateField("socialLinks", { ...socials, linkedin: e.target.value })
                    }
                  />
                </div>
              </div>
              {renderSectionFooter("contact")}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Modification History */}
        <TabsContent value="history">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Historique des modifications</CardTitle>
              <CardDescription>Journal des mises à jour du profil de l&apos;entreprise</CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  Aucune modification enregistrée.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {activities.map((a) => (
                    <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-[#0F172A]">{a.summary}</p>
                        <p className="text-xs text-[#64748B]">{a.userName}</p>
                      </div>
                      <span className="text-xs text-[#64748B]">
                        {formatDate(a.createdAt, "dd/MM/yyyy HH:mm")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </PageEnter>
    </form>
  );
}
