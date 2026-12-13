import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const reminderSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().nullable(),
  category: z
    .enum([
      "TAX_DECLARATION",
      "PAYMENT",
      "DOCUMENT_EXPIRATION",
      "CONTRACT_RENEWAL",
      "ADMINISTRATIVE_TASK",
      "CUSTOM",
    ])
    .default("CUSTOM"),
  dueDate: z.string().min(1),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  notificationSettings: z
    .object({
      intervals: z.array(z.number().int().min(0).max(365)).default([30, 15, 7, 3, 0]),
    })
    .optional(),
});

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const reminders = await prisma.reminder.findMany({
    where: { companyId: company.id },
    orderBy: { dueDate: "asc" },
  });

  return NextResponse.json({ reminders });
}

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = reminderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation error" }, { status: 400 });
  }

  const d = parsed.data;
  const dueDate = parseRequiredDate(d.dueDate, "dueDate");
  if (!dueDate.ok) {
    return NextResponse.json({ error: dueDate.error }, { status: 400 });
  }

  const created = await prisma.reminder.create({
    data: {
      companyId: company.id,
      title: d.title.trim(),
      description: d.description?.trim() || null,
      category: d.category,
      dueDate: dueDate.date,
      priority: d.priority,
      status: "PENDING",
      notificationSettings: d.notificationSettings ?? { intervals: [30, 15, 7, 3, 0] },
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "REMINDER_CREATED",
    entityType: "Reminder",
    entityId: created.id,
    summary: `Rappel créé : ${created.title}`,
  });

  return NextResponse.json({ reminder: created }, { status: 201 });
}
