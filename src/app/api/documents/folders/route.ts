import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isFolderOwned } from "@/lib/db/tenancy";

const createFolderSchema = z.object({
  name: z.string().min(1).max(100),
  parentId: z.string().optional().nullable(),
});

/** Folder tree for the mobile app (the web page loads this server-side). */
export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);
  const folders = await prisma.folder.findMany({
    where: { companyId: company.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, parentId: true, createdAt: true },
  });

  return NextResponse.json({ folders });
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
  const parsed = createFolderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const parentId = parsed.data.parentId || null;
  if (parentId && !(await isFolderOwned(company.id, parentId))) {
    return NextResponse.json({ error: "Invalid parentId" }, { status: 400 });
  }

  const folder = await prisma.folder.create({
    data: {
      companyId: company.id,
      name: parsed.data.name.trim(),
      parentId,
    },
  });

  return NextResponse.json({ folder }, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing folder id" }, { status: 400 });
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  await prisma.folder.deleteMany({
    where: { id, companyId: company.id },
  });

  return NextResponse.json({ success: true });
}
