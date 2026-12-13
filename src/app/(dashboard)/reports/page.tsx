import { requireAuth } from "@/lib/auth/session";
import { ReportsClient } from "@/components/reports/reports-client";

export default async function ReportsPage() {
  const session = await requireAuth();
  const defaultLang = session.user.language === "en" ? "en" : "fr";
  return <ReportsClient defaultLang={defaultLang} />;
}
