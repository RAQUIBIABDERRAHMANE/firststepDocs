import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import {
  commitStagedFile,
  deletePrivateFile,
  stagePrivateFile,
  validateUploadFile,
} from "@/lib/storage/adapter";
import { documentListSelect } from "@/lib/documents/query";
import { logActivity } from "@/services/activity-log";

export async function POST(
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
    where: { id, companyId: company.id, deletedAt: null },
  });
  if (!existing) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const validation = validateUploadFile({
    name: file.name,
    type: file.type,
    size: file.size,
  });
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const staged = await stagePrivateFile(company.id, file.name, buffer);

  let updated;
  let nextVersion: number;

  try {
    // Move the bytes into place first; if the transaction fails we delete them.
    await commitStagedFile(staged);

    const result = await prisma.$transaction(async (tx) => {
      // M11: allocate the version number with an atomic increment *inside* the
      // transaction. Two concurrent uploads now serialize on the row lock
      // instead of both computing `currentVersion + 1` from a stale read.
      const rows = await tx.$queryRaw<{ currentVersion: number }[]>`
        UPDATE "Document"
        SET "currentVersion" = "currentVersion" + 1
        WHERE "id" = ${existing.id}
        RETURNING "currentVersion"
      `;

      const allocated = rows[0]?.currentVersion;
      if (typeof allocated !== "number") {
        throw new Error("Failed to allocate document version");
      }

      await tx.documentVersion.create({
        data: {
          documentId: existing.id,
          storageKey: staged.storageKey,
          originalFilename: file.name,
          mimeType: file.type || "application/octet-stream",
          versionNumber: allocated,
          fileSize: file.size,
          uploadedById: session.user.id,
        },
      });

      const doc = await tx.document.update({
        where: { id: existing.id },
        data: {
          storageKey: staged.storageKey,
          originalFilename: file.name,
          mimeType: file.type || "application/octet-stream",
          fileSize: file.size,
        },
        select: documentListSelect,
      });

      return { doc, allocated };
    });

    updated = result.doc;
    nextVersion = result.allocated;
  } catch (error) {
    await deletePrivateFile(staged.storageKey).catch(() => undefined);
    await deletePrivateFile(staged.stagingKey).catch(() => undefined);
    console.error("Version upload error:", error);
    return NextResponse.json({ error: "Failed to upload version" }, { status: 500 });
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "DOCUMENT_VERSION_UPLOADED",
    entityType: "Document",
    entityId: existing.id,
    summary: `Nouvelle version v${nextVersion} importée pour "${existing.title}"`,
  });

  return NextResponse.json({ document: updated }, { status: 201 });
}
