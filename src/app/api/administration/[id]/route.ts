import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { parseDateInput, parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const updateSchema = z.object({
  reference: z.string().max(120).optional().nullable(),
  title: z.string().min(1).max(200).optional(),
  type: z.string().min(1).max(100).optional(),
  description: z.string().max(2000).optional().nullable(),
  requestDate: z.string().optional(),
  decisionDate: z.string().optional().nullable(),
  status: z
    .enum(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "REJECTED", "CANCELLED"])
    .optional(),
  notes: z.string().max(2000).optional().nullable(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const existing = await prisma.administrativeRequest.findFirst({
    where: { id, companyId: company.id },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const d = parsed.data;

  let requestDate: Date | undefined;
  if (d.requestDate !== undefined) {
    const value = parseRequiredDate(d.requestDate, "requestDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    requestDate = value.date;
  }

  let decisionDate: Date | null | undefined;
  if (d.decisionDate !== undefined) {
    const value = parseDateInput(d.decisionDate, "decisionDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    decisionDate = value.date;
  }

  const updated = await prisma.administrativeRequest.update({
    where: { id: existing.id },
    data: {
      ...(d.reference !== undefined ? { reference: d.reference || null } : {}),
      ...(d.title !== undefined ? { title: d.title.trim() } : {}),
      ...(d.type !== undefined ? { type: d.type.trim() } : {}),
      ...(d.description !== undefined ? { description: d.description || null } : {}),
      ...(requestDate !== undefined ? { requestDate } : {}),
      ...(decisionDate !== undefined ? { decisionDate } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "ADMIN_REQUEST_UPDATED",
    entityType: "AdministrativeRequest",
    entityId: updated.id,
    summary: `Demande administrative mise à jour : ${updated.title} (${updated.status})`,
  });

  return NextResponse.json({ request: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;
  const deleted = await prisma.administrativeRequest.deleteMany({
    where: { id, companyId: company.id },
  });
  if (deleted.count === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "ADMIN_REQUEST_DELETED",
    entityType: "AdministrativeRequest",
    entityId: id,
    summary: `Demande administrative supprimée (${id})`,
  });

  return NextResponse.json({ success: true });
}
