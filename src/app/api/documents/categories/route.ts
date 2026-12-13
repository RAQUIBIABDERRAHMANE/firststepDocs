import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";

const createCategorySchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(300).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);
  const categories = await prisma.documentCategory.findMany({
    where: { companyId: company.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const body = await req.json();
  const parsed = createCategorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const slug = parsed.data.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const category = await prisma.documentCategory.create({
    data: {
      companyId: company.id,
      name: parsed.data.name.trim(),
      slug: `${slug}-${Date.now().toString(36)}`,
      description: parsed.data.description?.trim() || null,
      color: parsed.data.color ?? "#0066FF",
      isDefault: false,
      sortOrder: 99,
    },
  });

  return NextResponse.json({ category }, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing category id" }, { status: 400 });
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  await prisma.documentCategory.deleteMany({
    where: { id, companyId: company.id, isDefault: false },
  });

  return NextResponse.json({ success: true });
}
