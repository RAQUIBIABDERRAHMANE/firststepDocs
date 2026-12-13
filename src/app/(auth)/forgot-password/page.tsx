import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageEnter } from "@/components/motion/premium";

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <PageEnter className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <Image
            src="/brand/logo.png"
            alt="First Step"
            width={48}
            height={48}
            priority
            className="h-12 w-12 object-contain"
          />
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            First Step
          </h1>
        </div>

        <Card className="border-[#E2E8F0] shadow-sm bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg font-semibold text-[#0F172A]">
              <ShieldAlert className="h-5 w-5 text-[#F59E0B]" />
              Récupération d&apos;accès
            </CardTitle>
            <CardDescription className="text-[#64748B]">
              Procédure sécurisée de réinitialisation du mot de passe
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-[#0F172A]">
            <p className="text-[#64748B] leading-relaxed">
              Company Hub est un système privé auto-hébergé. Par mesure de sécurité, la réinitialisation de mot de passe ne s&apos;effectue pas via un lien public non vérifié sans fournisseur SMTP configuré.
            </p>
            <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B] space-y-1">
              <p className="font-medium text-[#0F172A]">Options de récupération :</p>
              <p>1. Contactez l&apos;administrateur système de votre instance.</p>
              <p>2. Ou utilisez la commande CLI serveur pour réinitialiser le mot de passe dans PostgreSQL.</p>
            </div>
            <Link href="/login" className="block">
              <Button variant="outline" className="w-full border-[#E2E8F0]">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Retour à la page de connexion
              </Button>
            </Link>
          </CardContent>
        </Card>
      </PageEnter>
    </div>
  );
}
