import React from "react";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { AppShell } from "@/components/navigation/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  return (
    <AppShell
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        language: session.user.language,
        role: session.user.role,
      }}
      company={{
        id: company.id,
        name: company.name,
        status: company.status,
      }}
    >
      {children}
    </AppShell>
  );
}
