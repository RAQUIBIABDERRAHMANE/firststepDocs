import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { logActivity } from "@/services/activity-log";

const optionalText = (max: number) =>
  z.string().max(max).optional().nullable();

const partySchema = z.object({
  type: z.enum(["CLIENT", "SUPPLIER", "BOTH"]).default("CLIENT"),
  name: z.string().min(1).max(200),
  legalName: optionalText(200),
  ice: optionalText(50),
  taxIdentifier: optionalText(50),
  email: z.string().email().max(200).optional().nullable(),
  phone: optionalText(50),
  address: optionalText(300),
  city: optionalText(100),
  country: z.string().min(1).max(100).default("Morocco"),
  notes: optionalText(2000),
});

function emptyToNull<T extends Record<string, unknown>>(value: T): T {
  const out: Record<string, unknown> = { ...value };
  for (const key of Object.keys(out)) {
    if (out[key] === "") out[key] = null;
  }
  return out as T;
}

export async function GET(req: Request) {
  const session = await requireApiAuth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const company = await getActiveCompany(session.user.id);
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const q = searchParams.get("q")?.trim();
  const includeArchived = searchParams.get("archived") === "true";

  const parties = await prisma.businessParty.findMany({
    where: {
      companyId: company.id,
      ...(includeArchived ? {} : { isArchived: false }),
      ...(type === "CLIENT" || type === "SUPPLIER" || type === "BOTH"
        ? { type }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { legalName: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { ice: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { payments: true, declarations: true, invoices: true },
      },
    },
  });

  return NextResponse.json({ parties });
}

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = partySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const data = emptyToNull(parsed.data);
  const party = await prisma.businessParty.create({
    data: { companyId: company.id, ...data },
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "CREATE",
    entityType: "BusinessParty",
    entityId: party.id,
    summary: `Client/fournisseur créé : ${party.name}`,
  });

  return NextResponse.json({ party }, { status: 201 });
}
