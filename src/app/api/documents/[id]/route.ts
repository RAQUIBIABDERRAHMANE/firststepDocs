import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isCategoryOwned, isFolderOwned } from "@/lib/db/tenancy";
import { deletePrivateFile } from "@/lib/storage/adapter";
import { documentListSelect } from "@/lib/documents/query";
import { upsertTags } from "@/lib/db/tags";
import { parseDateInput } from "@/lib/validation/dates";
import { logActivity } from "@/services/activity-log";

const updateDocSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  folderId: z.string().optional().nullable(),
  issueDate: z.string().optional().nullable(),
  expirationDate: z.string().optional().nullable(),
  warningDays: z.number().int().min(0).max(365).optional(),
  verificationStatus: z.enum(["UNVERIFIED", "VERIFIED", "PENDING_REVIEW"]).optional(),
  tags: z.array(z.string()).optional(),
  restore: z.boolean().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const company = await getActiveCompany(session.user.id);

  const document = await prisma.document.findFirst({
    where: { id, companyId: company.id },
    select: documentListSelect,
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({ document });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;

  const existing = await prisma.document.findFirst({
    where: { id, companyId: company.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = updateDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const d = parsed.data;

  if (d.categoryId && !(await isCategoryOwned(company.id, d.categoryId))) {
    return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
  }
  if (d.folderId && !(await isFolderOwned(company.id, d.folderId))) {
    return NextResponse.json({ error: "Invalid folderId" }, { status: 400 });
  }

  // M9: a malformed date is a 400, never an Invalid Date passed to Prisma.
  let issueDate: Date | null | undefined;
  if (d.issueDate !== undefined) {
    const value = parseDateInput(d.issueDate, "issueDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    issueDate = value.date;
  }

  let expirationDate: Date | null | undefined;
  if (d.expirationDate !== undefined) {
    const value = parseDateInput(d.expirationDate, "expirationDate");
    if (!value.ok) return NextResponse.json({ error: value.error }, { status: 400 });
    expirationDate = value.date;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const doc = await tx.document.update({
      where: { id: existing.id },
      data: {
        ...(d.title !== undefined ? { title: d.title.trim() } : {}),
        ...(d.description !== undefined ? { description: d.description } : {}),
        ...(d.categoryId !== undefined ? { categoryId: d.categoryId || null } : {}),
        ...(d.folderId !== undefined ? { folderId: d.folderId || null } : {}),
        ...(issueDate !== undefined ? { issueDate } : {}),
        ...(expirationDate !== undefined ? { expirationDate } : {}),
        ...(d.warningDays !== undefined ? { warningDays: d.warningDays } : {}),
        ...(d.verificationStatus !== undefined
          ? { verificationStatus: d.verificationStatus }
          : {}),
        ...(d.restore ? { deletedAt: null } : {}),
      },
    });

    if (d.tags !== undefined) {
      await tx.documentTag.deleteMany({ where: { documentId: doc.id } });
      await upsertTags(tx, company.id, doc.id, d.tags);
    }

    return doc;
  });

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: d.restore ? "DOCUMENT_RESTORED" : "DOCUMENT_UPDATED",
    entityType: "Document",
    entityId: updated.id,
    summary: d.restore
      ? `Document restauré : ${updated.title}`
      : `Métadonnées mises à jour : ${updated.title}`,
  });

  return NextResponse.json({ document: updated });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const { searchParams } = new URL(req.url);
  const permanent = searchParams.get("permanent") === "true";

  // Trashing is a normal operation; permanently destroying a file is not.
  const auth = await guard(session.user.id, permanent ? ADMIN_ROLES : WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { company } = auth.ctx;

  const existing = await prisma.document.findFirst({
    where: { id, companyId: company.id },
    include: { versions: { select: { storageKey: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (permanent) {
    // M1: remove the rows first, then the files. A failed DB delete must not
    // leave rows pointing at files we already unlinked.
    const storageKeys = existing.versions.map((v) => v.storageKey);
    storageKeys.push(existing.storageKey);
    await prisma.document.delete({ where: { id: existing.id } });

    for (const key of new Set(storageKeys)) {
      await deletePrivateFile(key).catch((err) => {
        console.error("Failed to delete document file:", key, err);
      });
    }

    await logActivity({
      userId: session.user.id,
      companyId: company.id,
      action: "DOCUMENT_DELETED_PERMANENTLY",
      entityType: "Document",
      entityId: existing.id,
      summary: `Document supprimé définitivement : ${existing.title}`,
    });
  } else {
    await prisma.document.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
    await logActivity({
      userId: session.user.id,
      companyId: company.id,
      action: "DOCUMENT_TRASHED",
      entityType: "Document",
      entityId: existing.id,
      summary: `Document déplacé vers la corbeille : ${existing.title}`,
    });
  }

  return NextResponse.json({ success: true });
}
