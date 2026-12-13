import { prisma } from "@/lib/database/prisma";
import { requireAuth, getActiveCompany } from "@/lib/auth/session";
import { RemindersClient } from "@/components/reminders/reminders-client";

export default async function RemindersPage() {
  const session = await requireAuth();
  const company = await getActiveCompany(session.user.id);

  const reminders = await prisma.reminder.findMany({
    where: { companyId: company.id },
    orderBy: { dueDate: "asc" },
  });

  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

  return (
    <RemindersClient
      initialReminders={reminders.map((r) => ({
        ...r,
        dueDate: r.dueDate.toISOString(),
        notificationSettings:
          (r.notificationSettings as { intervals?: number[] } | null) ?? null,
      }))}
      smtpConfigured={smtpConfigured}
    />
  );
}
