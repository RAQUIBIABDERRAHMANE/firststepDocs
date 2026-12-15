"use client";

import React, { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  OTPInput,
  REGEXP_ONLY_DIGITS,
  SlotProps,
} from "@animate-ui/react/primitives/input-otp";
import { Lock, Mail, ShieldCheck, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageEnter } from "@/components/motion/premium";
import { cn } from "@/lib/utils";
import { isCompleteTotpCode, normalizeTotpCode } from "@/lib/auth/totp-code";

function OtpSlot(props: SlotProps) {
  return (
    <div
      data-slot="input-otp-slot"
      data-active={props.isActive ? "true" : "false"}
      className={cn(
        "relative flex h-11 w-10 items-center justify-center border border-[#E2E8F0] bg-white text-base font-semibold text-[#0F172A] rounded-md transition-all",
        props.isActive && "border-[#0066FF] ring-2 ring-[#0066FF]/20"
      )}
    >
      {props.char ?? ""}
      {props.hasFakeCaret && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-5 w-px animate-pulse bg-[#0066FF]" />
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [setupRequired, setSetupRequired] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/register")
      .then((res) => res.json())
      .then((data) => setSetupRequired(Boolean(data.setupRequired)))
      .catch(() => setSetupRequired(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        // Normalise again at the boundary: the six slots may hold localised
        // digits typed before the input normaliser ran.
        totpCode: requires2FA ? normalizeTotpCode(totpCode) : undefined,
        redirect: false,
      });

      if (result?.error) {
        if (result.code === "2FA_REQUIRED") {
          setRequires2FA(true);
          toast.info("Veuillez saisir votre code d'authentification à deux facteurs.");
        } else if (result.code === "INVALID_2FA") {
          setError("Code 2FA invalide. Veuillez réessayer.");
        } else if (result.code === "RATE_LIMITED") {
          setError("Trop de tentatives. Veuillez patienter quelques minutes.");
        } else {
          setError("Email ou mot de passe incorrect.");
        }
        setLoading(false);
        return;
      }

      toast.success("Connexion réussie");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Une erreur est survenue lors de la connexion.");
      setLoading(false);
    }
  }

  async function handleInitialSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, companyName }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Impossible de créer le compte.");
        setLoading(false);
        return;
      }

      const signInRes = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (signInRes?.error) {
        setSetupRequired(false);
        setLoading(false);
        toast.success("Compte créé. Veuillez vous connecter.");
        return;
      }

      toast.success("Espace Company Hub initialisé avec succès");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Erreur lors de l'initialisation.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <PageEnter className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/brand/logo.png"
            alt="First Step"
            width={56}
            height={56}
            priority
            className="h-14 w-14 object-contain"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            First Step
          </h1>
          <p className="text-sm text-[#64748B]">
            Système privé de gestion administrative, documentaire et financière
          </p>
        </div>

        <Card className="border-[#E2E8F0] shadow-sm bg-white">
          <CardHeader className="space-y-1">
            <CardTitle className="text-lg font-semibold text-[#0F172A]">
              {setupRequired
                ? "Initialiser votre espace"
                : requires2FA
                ? "Vérification en deux étapes"
                : "Connexion sécurisée"}
            </CardTitle>
            <CardDescription className="text-[#64748B]">
              {setupRequired
                ? "Créez le compte propriétaire initial pour démarrer Company Hub."
                : requires2FA
                ? "Saisissez le code à 6 chiffres généré par votre application d'authentification."
                : "Accédez à votre espace centralisé d'entreprise."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 rounded-md border border-[#EF4444]/30 bg-[#EF4444]/5 px-3 py-2 text-sm text-[#EF4444]">
                {error}
              </div>
            )}

            {setupRequired === null ? (
              <div className="flex items-center justify-center py-8 text-sm text-[#64748B]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Chargement...
              </div>
            ) : setupRequired ? (
              <form onSubmit={handleInitialSetup} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="setup-name">Nom complet</Label>
                  <Input
                    id="setup-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: Ahmed Benali"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="setup-company">Nom de l&apos;entreprise</Label>
                  <Input
                    id="setup-company"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Ex: Atlas Solutions SARL"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="setup-email">Email professionnel</Label>
                  <Input
                    id="setup-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@entreprise.ma"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="setup-password">Mot de passe (8+ caractères)</Label>
                  <Input
                    id="setup-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#0066FF] hover:bg-[#0052CC] text-white"
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Créer le compte propriétaire
                </Button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                {!requires2FA ? (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="email">Adresse email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                        <Input
                          id="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nom@entreprise.ma"
                          className="pl-9"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="password">Mot de passe</Label>
                        <Link
                          href="/forgot-password"
                          className="text-xs font-medium text-[#0066FF] hover:underline"
                        >
                          Mot de passe oublié ?
                        </Link>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                        <Input
                          id="password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="pl-9"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4 py-2">
                    <div className="flex items-center gap-2 text-sm text-[#0F172A]">
                      <ShieldCheck className="h-4 w-4 text-[#0066FF]" />
                      <span>Code TOTP à 6 chiffres</span>
                    </div>
                    <div className="flex justify-center">
                      <OTPInput
                        maxLength={6}
                        value={totpCode}
                        onChange={setTotpCode}
                        // The page renders RTL for Arabic, but a TOTP code is
                        // always LTR ASCII digits. Without this the input is
                        // mirrored and Android keyboards insert Arabic-Indic
                        // digits (٠–٩), which the server then could not read.
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        // The field must never hold anything but six digits.
                        // Without this, letters and localised digits reach the
                        // server and fail there as "invalid 2FA".
                        pattern={REGEXP_ONLY_DIGITS}
                        aria-invalid={totpCode.length > 0 && !isCompleteTotpCode(totpCode)}
                        // Normalise pasted/typed localised digits immediately so
                        // the six slots always show what will be sent.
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
                    </div>
                    {!isCompleteTotpCode(totpCode) && totpCode.length > 0 ? (
                      <p
                        role="alert"
                        className="text-center text-xs text-[#EF4444]"
                      >
                        Saisissez les 6 chiffres affichés par votre application.
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-[#64748B]"
                      onClick={() => {
                        setRequires2FA(false);
                        setTotpCode("");
                        setError(null);
                      }}
                    >
                      <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                      Retour à la connexion
                    </Button>
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={loading || (requires2FA && !isCompleteTotpCode(totpCode))}
                  className="w-full bg-[#0066FF] hover:bg-[#0052CC] text-white"
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {requires2FA ? "Vérifier et se connecter" : "Se connecter"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[#64748B]">
          Accès privé réservé aux membres autorisés. Toutes les actions sont journalisées.
        </p>
      </PageEnter>
    </div>
  );
}
