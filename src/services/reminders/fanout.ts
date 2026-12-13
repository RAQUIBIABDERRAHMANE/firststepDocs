import { prisma } from "@/lib/database/prisma";
import { scanDueReminders } from "@/services/reminders/scan";
import { sendPushToUser } from "@/services/push/fcm";

/**
 * Reminder fan-out shared by the cron route.
 *
 * For every real (non-demo) workspace: materialise due notifications for each
 * member, then push the ones created on this run. Idempotent — scanDueReminders
 * only creates a notification once per reminder per user per day, so a retry
 * after a partial failure sends nothing twice.
 */
export async function runReminderFanout() {
  const companies = await prisma.company.findMany({
    where: { isDemo: false },
    select: { id: true, members: { select: { userId: true } } },
  });

  let notificationsCreated = 0;
  let pushesSent = 0;
  let tokensPruned = 0;

  for (const company of companies) {
    for (const member of company.members) {
      const created = await scanDueReminders({
        companyId: company.id,
        userId: member.userId,
      });
      notificationsCreated += created.length;

      for (const notification of created) {
        const result = await sendPushToUser(
          member.userId,
          notification.title,
          notification.message,
          {
            type: "REMINDER",
            entityId: notification.entityId ?? "",
          }
        );
        pushesSent += result.sent;
        tokensPruned += result.pruned;
      }
    }
  }

  return {
    ok: true,
    companies: companies.length,
    notificationsCreated,
    pushesSent,
    tokensPruned,
  };
}
