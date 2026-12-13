import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isFolderOwned } from "@/lib/db/tenancy";
import { upsertTags } from "@/lib/db/tags";
import { logActivity } from "@/services/activity-log";

const bulkSchema = z
  .object({
    action: z.enum(["move", "tag", "delete"]),
    ids: z.array(z.string().min(1)).min(1).max(200),
    folderId: z.string().optional().nullable(),
    tags: z.array(z.string().min(1).max(50)).max(20).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.action === "tag" && (!value.tags || value.tags.length === 0)) {
      ctx.addIssue({
        code: "custom",
        message: "tags are required for a tag action",
        path: ["tags"],
      });
    }
    if (value.action === "move" && value.folderId === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "folderId is required for a move action",
        path: ["folderId"],
      });
    }
  });

const ACTION_SUMMARY = {
  move: "Déplacement groupé",
  tag: "Étiquetage groupé",
  delete: "Mise à la corbeille groupée",
} as const;

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const body = await req.json();
  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { action, tags } = parsed.data;
  const ids = [...new Set(parsed.data.ids)];

  // Every id must be an active document of this company — a client-supplied
  // id from another tenant must never be touched.
  const owned = await prisma.document.count({
    where: { companyId: company.id, id: { in: ids }, deletedAt: null },
  });
  if (owned !== ids.length) {
    return NextResponse.json(
      { error: "One or more documents were not found" },
      { status: 400 }
    );
  }

  if (action === "move") {
    const folderId = parsed.data.folderId || null;
    if (folderId && !(await isFolderOwned(company.id, folderId))) {
      return NextResponse.json({ error: "Invalid folderId" }, { status: 400 });
    }
    await prisma.document.updateMany({
      where: { companyId: company.id, id: { in: ids }, deletedAt: null },
      data: { folderId },
    });
  } else if (action === "tag") {
    await prisma.$transaction(async (tx) => {
      for (const id of ids) {
        await upsertTags(tx, company.id, id, tags ?? []);
      }
    });
  } else {
    await prisma.document.updateMany({
      where: { companyId: company.id, id: { in: ids }, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: `DOCUMENT_BULK_${action.toUpperCase()}`,
    entityType: "Document",
    entityId: null,
    summary: `${ACTION_SUMMARY[action]} : ${ids.length} document(s)`,
    metadata: { action, documentIds: ids },
  });

  return NextResponse.json({ updated: ids.length });
}
