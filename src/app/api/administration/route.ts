import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { parseDateInput, parseRequiredDate } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const adminRequestSchema = z.object({
  reference: z.string().max(120).optional().nullable(),
  title: z.string().min(1).max(200),
  type: z.string().min(1).max(100),
  description: z.string().max(2000).optional().nullable(),
  requestDate: z.string().min(1),
  decisionDate: z.string().optional().nullable(),
  status: z
    .enum(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "REJECTED", "CANCELLED"])
    .default("DRAFT"),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET() {
  const session = await requireApiAuth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const requests = await prisma.administrativeRequest.findMany({
    where: { companyId: company.id },
    orderBy: { requestDate: "desc" },
  });

  return NextResponse.json({ requests });
}

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = adminRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation error" }, { status: 400 });
  }

  const d = parsed.data;
  const requestDate = parseRequiredDate(d.requestDate, "requestDate");
  if (!requestDate.ok) {
    return NextResponse.json({ error: requestDate.error }, { status: 400 });
  }
  const decisionDate = parseDateInput(d.decisionDate, "decisionDate");
  if (!decisionDate.ok) {
    return NextResponse.json({ error: decisionDate.error }, { status: 400 });
  }

  const created = await prisma.administrativeRequest.create({
    data: {
      companyId: company.id,
      reference: d.reference?.trim() || null,
      title: d.title.trim(),
      type: d.type.trim(),
      description: d.description?.trim() || null,
      requestDate: requestDate.date,
      decisionDate: decisionDate.date,
      status: d.status,
      notes: d.notes?.trim() || null,
    },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "ADMIN_REQUEST_CREATED",
    entityType: "AdministrativeRequest",
    entityId: created.id,
    summary: `Demande administrative enregistrée : ${created.title}`,
  });

  return NextResponse.json({ request: created }, { status: 201 });
}
