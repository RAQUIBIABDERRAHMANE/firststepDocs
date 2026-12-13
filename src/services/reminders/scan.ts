import { differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/database/prisma";

/**
 * Reminder scan — the single implementation of "which reminders are due, and
 * which notifications should exist for them".
 *
 * Extracted from GET /api/notifications so the web inbox, the mobile inbox and
 * the push cron all agree. Idempotent: at most one notification per reminder
 * per user per calendar day, and status only moves forward to OVERDUE.
 */

export interface ScanArgs {
  companyId: string;
  userId: string;
  now?: Date;
}

export interface ScannedNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: Date;
}

export async function scanDueReminders({
  companyId,
  userId,
  now = new Date(),
}: ScanArgs): Promise<ScannedNotification[]> {
  const pending = await prisma.reminder.findMany({
    where: { companyId, status: { in: ["PENDING", "OVERDUE"] } },
  });

  const created: ScannedNotification[] = [];
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  for (const rem of pending) {
    const daysLeft = differenceInCalendarDays(rem.dueDate, now);
    const settings = (rem.notificationSettings as { intervals?: number[] } | null) ?? {
      intervals: [30, 15, 7, 3, 0],
    };
    const intervals = settings.intervals ?? [30, 15, 7, 3, 0];

    if (daysLeft < 0 && rem.status === "PENDING") {
      await prisma.reminder.update({
        where: { id: rem.id },
        data: { status: "OVERDUE" },
      });
    }

    const shouldNotify =
      daysLeft < 0 || intervals.some((d) => daysLeft <= d && daysLeft >= 0);
    if (!shouldNotify) continue;

    const existing = await prisma.notification.findFirst({
      where: {
        userId,
        entityType: "Reminder",
        entityId: rem.id,
        createdAt: { gte: startOfDay },
      },
    });
    if (existing) continue;

    const notification = await prisma.notification.create({
      data: {
        userId,
        companyId,
        title:
          daysLeft < 0
            ? `Échéance dépassée : ${rem.title}`
            : daysLeft === 0
              ? `Échéance aujourd'hui : ${rem.title}`
              : `Échéance dans ${daysLeft} jour(s) : ${rem.title}`,
        message: rem.description || `Catégorie : ${rem.category}`,
        type: daysLeft <= 3 ? "WARNING" : "INFO",
        entityType: "Reminder",
        entityId: rem.id,
      },
    });
    created.push(notification);
  }

  return created;
}
