"use client";

import React, { useState } from "react";
import { FileText, Download, Eye, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const REPORT_OPTIONS = [
  { value: "complete_profile", label: "1. Profil complet de l'entreprise" },
  { value: "identification_summary", label: "2. Fiche d'identification (ICE, IF, TP, RC, CNSS)" },
  { value: "document_inventory", label: "3. Inventaire des documents" },
  { value: "payment_history", label: "4. Historique des paiements" },
  { value: "tax_declarations", label: "5. Historique des impôts et déclarations" },
  { value: "administrative_history", label: "6. Historique administratif" },
  { value: "upcoming_deadlines", label: "7. Échéances à venir" },
  { value: "annual_summary", label: "8. Synthèse annuelle d'activité" },
];

export function ReportsClient({ defaultLang }: { defaultLang: "fr" | "en" }) {
  const [reportType, setReportType] = useState("complete_profile");
  const [language, setLanguage] = useState<"fr" | "en">(defaultLang);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [includeSensitive, setIncludeSensitive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  function buildUrl(inline: boolean) {
    const params = new URLSearchParams({
      type: reportType,
      lang: language,
      sensitive: String(includeSensitive),
      inline: inline ? "1" : "0",
    });
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    return `/api/reports?${params.toString()}`;
  }

  return (
    <PageEnter className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Rapports & Export PDF
        </h1>
        <p className="text-sm text-[#64748B]">
          Générez des dossiers PDF professionnels à partir de vos données vérifiées
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 border-[#E2E8F0] bg-white shadow-none h-fit">
          <CardHeader>
            <CardTitle className="text-base">Configuration du rapport</CardTitle>
            <CardDescription>
              Personnalisez le contenu, la période et la confidentialité
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Type de rapport</Label>
              <Select value={reportType} onValueChange={(v) => setReportType(v ?? "complete_profile")}>
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Langue du document</Label>
              <Select
                value={language}
                onValueChange={(v) => setLanguage((v as "fr" | "en") ?? "fr")}
              >
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Date de début</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Date de fin</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="sensitive-toggle" className="text-xs font-medium cursor-pointer">
                  Inclure les données sensibles (RIB, CIN)
                </Label>
                <Switch
                  id="sensitive-toggle"
                  checked={includeSensitive}
                  onCheckedChange={setIncludeSensitive}
                />
              </div>
              <p className="text-[11px] text-[#64748B] flex items-start gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                Par défaut, les informations bancaires et pièces d&apos;identité sont exclues.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewUrl(buildUrl(true))}
                className="flex-1 border-[#E2E8F0]"
              >
                <Eye className="mr-1.5 h-4 w-4" />
                Aperçu
              </Button>
              <a href={buildUrl(false)} className="flex-1">
                <Button
                  type="button"
                  className="w-full bg-[#0066FF] hover:bg-[#0052CC] text-white"
                >
                  <Download className="mr-1.5 h-4 w-4" />
                  Télécharger PDF
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-[#E2E8F0] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base">Aperçu du document PDF</CardTitle>
          </CardHeader>
          <CardContent>
            {previewUrl ? (
              <div className="h-[68vh] w-full overflow-hidden rounded-md border border-[#E2E8F0] bg-[#F8FAFC]">
                <iframe
                  key={previewUrl}
                  src={previewUrl}
                  className="h-full w-full"
                  title="Aperçu PDF"
                />
              </div>
            ) : (
              <div className="flex h-[50vh] flex-col items-center justify-center rounded-md border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-center p-6">
                <FileText className="h-10 w-10 text-[#64748B]/40 mb-3" />
                <p className="text-sm font-medium text-[#0F172A]">
                  Aucun aperçu chargé
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Cliquez sur « Aperçu » pour visualiser votre rapport PDF avant de l&apos;exporter.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageEnter>
  );
}
