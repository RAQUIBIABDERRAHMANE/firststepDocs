import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { scanDueReminders } from "@/services/reminders/scan";

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);

  // Materialise notifications for reminders that have crossed an interval.
  await scanDueReminders({ companyId: company.id, userId: session.user.id });

  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  // Feeds the always-on island: its idle face shows the unread badge and the
  // nearest deadline without a second request.
  const nextReminder = await prisma.reminder.findFirst({
    where: {
      companyId: company.id,
      status: { in: ["PENDING", "OVERDUE"] },
    },
    orderBy: { dueDate: "asc" },
    select: { id: true, title: true, dueDate: true, priority: true },
  });

  return NextResponse.json({ notifications, unreadCount, nextReminder });
}

export async function PATCH(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id : null;

  if (id) {
    await prisma.notification.updateMany({
      where: { id, userId: session.user.id },
      data: { readAt: new Date() },
    });
  } else {
    await prisma.notification.updateMany({
      where: { userId: session.user.id, readAt: null },
      data: { readAt: new Date() },
    });
  }

  return NextResponse.json({ success: true });
}
