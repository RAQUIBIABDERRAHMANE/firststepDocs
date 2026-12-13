import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isPartyOwned } from "@/lib/db/tenancy";
import { isUniqueConstraintError } from "@/lib/db/errors";
import { parseDateInput } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const declarationSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.string().min(1).max(100),
  year: z.number().int().min(1990).max(2100),
  period: z.string().min(1).max(100),
  partyId: z.string().optional().nullable(),
  reference: z.string().max(120).optional().nullable(),
  declarationDate: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  declaredAmount: z.number().nonnegative().optional().nullable(),
  paidAmount: z.number().nonnegative().optional().nullable(),
  currency: z.string().min(3).max(10).default("MAD"),
  status: z
    .enum([
      "NOT_STARTED",
      "PREPARED",
      "SUBMITTED",
      "PAID",
      "PARTIALLY_PAID",
      "OVERDUE",
      "CANCELLED",
    ])
    .default("NOT_STARTED"),
  notes: z.string().max(2000).optional().nullable(),
});

export async function GET() {
  const session = await requireApiAuth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);
  const declarations = await prisma.declaration.findMany({
    where: { companyId: company.id },
    orderBy: [{ year: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    declarations: declarations.map((d) => ({
      ...d,
      declaredAmount: d.declaredAmount ? Number(d.declaredAmount) : null,
      paidAmount: d.paidAmount ? Number(d.paidAmount) : null,
    })),
  });
}

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = declarationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  if (d.partyId && !(await isPartyOwned(company.id, d.partyId))) {
    return NextResponse.json({ error: "Invalid partyId" }, { status: 400 });
  }

  const declarationDate = parseDateInput(d.declarationDate, "declarationDate");
  if (!declarationDate.ok) {
    return NextResponse.json({ error: declarationDate.error }, { status: 400 });
  }
  const dueDate = parseDateInput(d.dueDate, "dueDate");
  if (!dueDate.ok) {
    return NextResponse.json({ error: dueDate.error }, { status: 400 });
  }

  let created;
  try {
    created = await prisma.declaration.create({
      data: {
        companyId: company.id,
        title: d.title.trim(),
        type: d.type.trim(),
        year: d.year,
        period: d.period.trim(),
        partyId: d.partyId || null,
        reference: d.reference?.trim() || null,
        declarationDate: declarationDate.date,
        dueDate: dueDate.date,
        declaredAmount: d.declaredAmount ?? null,
        paidAmount: d.paidAmount ?? null,
        currency: d.currency,
        status: d.status,
        notes: d.notes?.trim() || null,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        {
          error:
            "A declaration already exists for this type, year and period.",
        },
        { status: 409 }
      );
    }
    throw error;
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DECLARATION_CREATED",
    entityType: "Declaration",
    entityId: created.id,
    summary: `Déclaration ajoutée : ${created.title} (${created.period} ${created.year})`,
  });

  return NextResponse.json(
    {
      declaration: {
        ...created,
        declaredAmount: created.declaredAmount ? Number(created.declaredAmount) : null,
        paidAmount: created.paidAmount ? Number(created.paidAmount) : null,
      },
    },
    { status: 201 }
  );
}
