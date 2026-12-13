import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const updateSchema = z.object({
  title: z.string().min(1).max(200).optional(),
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
    .optional(),
  dueDate: z.string().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  status: z.enum(["PENDING", "COMPLETED", "DISMISSED", "OVERDUE"]).optional(),
  notificationSettings: z
    .object({
      intervals: z.array(z.number().int().min(0).max(365)),
    })
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const existing = await prisma.reminder.findFirst({
    where: { id, companyId: company.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const d = parsed.data;

  let dueDate: Date | undefined;
  if (d.dueDate !== undefined) {
    const parsedDate = parseRequiredDate(d.dueDate, "dueDate");
    if (!parsedDate.ok) {
      return NextResponse.json({ error: parsedDate.error }, { status: 400 });
    }
    dueDate = parsedDate.date;
  }

  const updated = await prisma.reminder.update({
    where: { id: existing.id },
    data: {
      ...(d.title !== undefined ? { title: d.title.trim() } : {}),
      ...(d.description !== undefined ? { description: d.description || null } : {}),
      ...(d.category !== undefined ? { category: d.category } : {}),
      ...(dueDate !== undefined ? { dueDate } : {}),
      ...(d.priority !== undefined ? { priority: d.priority } : {}),
      ...(d.status !== undefined
        ? {
            status: d.status,
            completedAt: d.status === "COMPLETED" ? new Date() : null,
          }
        : {}),
      ...(d.notificationSettings !== undefined
        ? { notificationSettings: d.notificationSettings }
        : {}),
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "REMINDER_UPDATED",
    entityType: "Reminder",
    entityId: updated.id,
    summary: `Rappel mis à jour : ${updated.title} (${updated.status})`,
  });

  return NextResponse.json({ reminder: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const deleted = await prisma.reminder.deleteMany({
    where: { id, companyId: company.id },
  });
  if (deleted.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ success: true });
}
