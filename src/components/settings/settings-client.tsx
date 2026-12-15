"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { toast } from "@/lib/toast";
import {
  OTPInput,
  REGEXP_ONLY_DIGITS,
  SlotProps,
} from "@animate-ui/react/primitives/input-otp";
import {
  Globe,
  User as UserIcon,
  ShieldCheck,
  HardDrive,
  Download,
  Loader2,
  Save,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { isCompleteTotpCode, normalizeTotpCode } from "@/lib/auth/totp-code";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { formatDate, formatFileSize } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

function OtpSlot(props: SlotProps) {
  return (
    <div
      data-slot="input-otp-slot"
      data-active={props.isActive ? "true" : "false"}
      className={cn(
        "relative flex h-10 w-9 items-center justify-center border border-[#E2E8F0] bg-white text-sm font-semibold text-[#0F172A] rounded-md",
        props.isActive && "border-[#0066FF] ring-2 ring-[#0066FF]/20"
      )}
    >
      {props.char ?? ""}
    </div>
  );
}

interface Props {
  user: {
    id: string;
    name: string;
    email: string;
    language: string;
    dateFormat: string;
    currency: string;
    timezone: string;
    twoFactorEnabled: boolean;
  };
  loginHistory: Array<{
    id: string;
    success: boolean;
    reason: string | null;
    createdAt: string;
  }>;
  storageStats: {
    documentCount: number;
    totalBytes: number;
    categoriesCount: number;
  };
}

export function SettingsClient({ user, loginHistory, storageStats }: Props) {
  const router = useRouter();
  const { update: updateSession } = useSession();

  const [name, setName] = useState(user.name);
  const [language, setLanguage] = useState(user.language);
  const [dateFormat, setDateFormat] = useState(user.dateFormat);
  const [currency, setCurrency] = useState(user.currency);
  const [timezone, setTimezone] = useState(user.timezone);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(user.twoFactorEnabled);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [loading2FA, setLoading2FA] = useState(false);

  async function savePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_preferences",
          name,
          language,
          dateFormat,
          currency,
          timezone,
        }),
      });
      if (!res.ok) {
        toast.error("Impossible d'enregistrer les préférences.");
        return;
      }
      await updateSession({ name, language, dateFormat, currency, timezone });
      toast.success("Préférences enregistrées.");
      router.refresh();
    } finally {
      setSavingPrefs(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change_password",
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Erreur lors du changement de mot de passe.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Mot de passe modifié avec succès.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function start2FASetup() {
    setLoading2FA(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setup_2fa" }),
      });
      const data = await res.json();
      if (res.ok) {
        setQrDataUrl(data.qrDataUrl);
        setTotpSecret(data.secret);
      }
    } finally {
      setLoading2FA(false);
    }
  }

  async function confirmEnable2FA() {
    if (!totpSecret || !isCompleteTotpCode(totpCode)) return;
    setLoading2FA(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enable_2fa",
          secret: totpSecret,
          code: normalizeTotpCode(totpCode),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Code invalide.");
        return;
      }
      setTwoFactorEnabled(true);
      setQrDataUrl(null);
      setTotpSecret(null);
      setTotpCode("");
      toast.success("Authentification à deux facteurs activée.");
    } finally {
      setLoading2FA(false);
    }
  }

  async function handleDisable2FA(e: React.FormEvent) {
    e.preventDefault();
    setLoading2FA(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disable_2fa",
          password: disablePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Mot de passe incorrect.");
        return;
      }
      setTwoFactorEnabled(false);
      setDisablePassword("");
      toast.success("2FA désactivée.");
    } finally {
      setLoading2FA(false);
    }
  }

  const quotaBytes = 5 * 1024 * 1024 * 1024; // 5 GB reference
  const usagePercent = Math.min(100, Math.round((storageStats.totalBytes / quotaBytes) * 100));

  return (
    <PageEnter className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Paramètres
        </h1>
        <p className="text-sm text-[#64748B]">
          Préférences régionales, compte utilisateur, sécurité 2FA et stockage
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="bg-white border border-[#E2E8F0]">
          <TabsTrigger value="general" className="gap-1.5 text-xs">
            <Globe className="h-3.5 w-3.5" /> Général
          </TabsTrigger>
          <TabsTrigger value="account" className="gap-1.5 text-xs">
            <UserIcon className="h-3.5 w-3.5" /> Compte & Mot de passe
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5" /> Sécurité & Sauvegarde
          </TabsTrigger>
          <TabsTrigger value="storage" className="gap-1.5 text-xs">
            <HardDrive className="h-3.5 w-3.5" /> Stockage
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Préférences générales</CardTitle>
              <CardDescription>
                Par défaut : Maroc, MAD, Africa/Casablanca, Français
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={savePreferences} className="space-y-4 max-w-xl">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Langue de l&apos;interface</Label>
                    <Select value={language} onValueChange={(v) => setLanguage(v ?? "fr")}>
                      <SelectTrigger className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fr">Français</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="ar">العربية (RTL)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Format de date</Label>
                    <Select value={dateFormat} onValueChange={(v) => setDateFormat(v ?? "dd/MM/yyyy")}>
                      <SelectTrigger className="bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dd/MM/yyyy">JJ/MM/AAAA (31/12/2026)</SelectItem>
                        <SelectItem value="yyyy-MM-dd">AAAA-MM-JJ (2026-12-31)</SelectItem>
                        <SelectItem value="MM/dd/yyyy">MM/JJ/AAAA (12/31/2026)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Devise par défaut</Label>
                    <Input
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      placeholder="MAD"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Fuseau horaire</Label>
                    <Input
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      placeholder="Africa/Casablanca"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  disabled={savingPrefs}
                  className="bg-[#0066FF] hover:bg-[#0052CC] text-white"
                >
                  {savingPrefs ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Enregistrer
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="space-y-4">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Informations du compte</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={savePreferences} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label>Nom complet</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input value={user.email} disabled className="bg-[#F8FAFC]" />
                </div>
                <Button type="submit" disabled={savingPrefs} className="bg-[#0066FF] text-white">
                  Mettre à jour le profil
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Changer le mot de passe</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={changePassword} className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <Label>Mot de passe actuel</Label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nouveau mot de passe (8+ caractères)</Label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={savingPassword} variant="outline">
                  <KeyRound className="mr-2 h-4 w-4" />
                  Modifier le mot de passe
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Authentification à deux facteurs (2FA / TOTP)</span>
                {twoFactorEnabled ? (
                  <Badge className="bg-[#10B981]/10 text-[#10B981] border-0">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Activée
                  </Badge>
                ) : (
                  <Badge variant="outline">Désactivée</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Protégez votre accès avec Google Authenticator, Authy ou 1Password.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!twoFactorEnabled && !qrDataUrl && (
                <Button
                  type="button"
                  onClick={start2FASetup}
                  disabled={loading2FA}
                  className="bg-[#0066FF] text-white"
                >
                  Configurer la 2FA
                </Button>
              )}

              {qrDataUrl && (
                <div className="space-y-4 max-w-md rounded-md border border-[#E2E8F0] p-4">
                  <p className="text-xs text-[#64748B]">
                    1. Scannez ce QR code avec votre application d&apos;authentification :
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt="QR Code 2FA"
                    className="h-44 w-44 rounded border border-[#E2E8F0]"
                  />
                  <p className="text-xs text-[#64748B]">
                    2. Saisissez le code à 6 chiffres pour confirmer :
                  </p>
                  <OTPInput
                    maxLength={6}
                    value={totpCode}
                    onChange={setTotpCode}
                    // The card is rendered in the page's direction; a TOTP is
                    // always LTR digits. The pattern keeps letters and
                    // localised digits out of the field entirely.
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern={REGEXP_ONLY_DIGITS}
                    pasteTransformer={(pasted) => normalizeTotpCode(pasted)}
                    onChangeCapture={(event) => {
                      const target = event.target as HTMLInputElement;
                      const normalized = normalizeTotpCode(target.value);
                      if (normalized !== target.value) {
                        target.value = normalized;
                        setTotpCode(normalized);
                      }
                    }}
                    render={({ slots }) => (
                      <div className="flex items-center gap-2">
                        {slots.map((slot, idx) => (
                          <OtpSlot key={idx} {...slot} />
                        ))}
                      </div>
                    )}
                  />
                  {!isCompleteTotpCode(totpCode) && totpCode.length > 0 ? (
                    <p role="alert" className="text-xs text-[#EF4444]">
                      Saisissez les 6 chiffres affichés par votre application.
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    onClick={confirmEnable2FA}
                    disabled={loading2FA || !isCompleteTotpCode(totpCode)}
                    className="bg-[#0066FF] text-white"
                  >
                    Activer la 2FA
                  </Button>
                </div>
              )}

              {twoFactorEnabled && (
                <form onSubmit={handleDisable2FA} className="space-y-3 max-w-sm">
                  <Label className="text-xs text-[#64748B]">
                    Saisissez votre mot de passe pour désactiver la 2FA
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="Mot de passe"
                    />
                    <Button type="submit" variant="destructive" disabled={loading2FA}>
                      Désactiver
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Export & Sauvegarde des données</CardTitle>
              <CardDescription>
                Téléchargez une sauvegarde JSON complète de vos enregistrements Company Hub.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <a href="/api/settings/export">
                <Button variant="outline" className="border-[#E2E8F0]">
                  <Download className="mr-2 h-4 w-4" />
                  Exporter toutes les données (JSON)
                </Button>
              </a>
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Historique des connexions</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#F8FAFC]">
                    <TableHead>Date</TableHead>
                    <TableHead>Résultat</TableHead>
                    <TableHead>Détail</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loginHistory.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="text-xs">
                        {formatDate(h.createdAt, "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            h.success
                              ? "bg-[#10B981]/10 text-[#10B981] border-0"
                              : "bg-[#EF4444]/10 text-[#EF4444] border-0"
                          }
                        >
                          {h.success ? "Succès" : "Échec"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-[#64748B]">
                        {h.reason || "Connexion par mot de passe"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="storage">
          <Card className="border-[#E2E8F0] bg-white shadow-none">
            <CardHeader>
              <CardTitle className="text-base">Utilisation du stockage privé</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 max-w-lg">
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#64748B]">Espace utilisé</span>
                  <span className="font-medium text-[#0F172A]">
                    {formatFileSize(storageStats.totalBytes)} / 5 GB
                  </span>
                </div>
                <Progress value={usagePercent} />
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2 text-sm">
                <div className="rounded border border-[#E2E8F0] p-3">
                  <p className="text-xs text-[#64748B]">Documents actifs</p>
                  <p className="text-xl font-semibold text-[#0F172A]">
                    {storageStats.documentCount}
                  </p>
                </div>
                <div className="rounded border border-[#E2E8F0] p-3">
                  <p className="text-xs text-[#64748B]">Catégories</p>
                  <p className="text-xl font-semibold text-[#0F172A]">
                    {storageStats.categoriesCount}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </PageEnter>
  );
}
