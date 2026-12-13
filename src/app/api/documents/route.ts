import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isCategoryOwned, isFolderOwned } from "@/lib/db/tenancy";
import {
  commitStagedFile,
  deletePrivateFile,
  stagePrivateFile,
  validateUploadFile,
  type StagedFile,
} from "@/lib/storage/adapter";
import {
  clampDocumentLimit,
  documentListSelect,
  listDocuments,
} from "@/lib/documents/query";
import { parseDateInput } from "@/lib/validation/dates";
import { upsertTags } from "@/lib/db/tags";
import { logActivity } from "@/services/activity-log";
import { createNotification } from "@/services/notifications/create";

export async function GET(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const company = await getActiveCompany(session.user.id);
  const { searchParams } = new URL(req.url);

  const page = await listDocuments({
    companyId: company.id,
    trash: searchParams.get("trash") === "true",
    categoryId: searchParams.get("categoryId"),
    folderId: searchParams.get("folderId"),
    q: searchParams.get("q")?.trim() || null,
    cursor: searchParams.get("cursor"),
    limit: clampDocumentLimit(searchParams.get("limit")),
  });

  return NextResponse.json(page);
}

export async function POST(req: Request) {
  const session = await requireApiAuth(req);
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const staged: StagedFile[] = [];

  try {
    const { company } = auth.ctx;
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;
    const uploadFiles = files.length > 0 ? files : singleFile ? [singleFile] : [];

    if (uploadFiles.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    // M10: validate every file before writing anything, so a bad file in the
    // batch cannot leave earlier files committed behind a 400 response.
    for (const file of uploadFiles) {
      const validation = validateUploadFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (!validation.valid) {
        return NextResponse.json(
          { error: `${file.name}: ${validation.error}` },
          { status: 400 }
        );
      }
    }

    const titleOverride = (formData.get("title") as string | null)?.trim();
    const description = (formData.get("description") as string | null)?.trim() || null;
    const categoryId = (formData.get("categoryId") as string | null)?.trim() || null;
    const folderId = (formData.get("folderId") as string | null)?.trim() || null;

    if (categoryId && !(await isCategoryOwned(company.id, categoryId))) {
      return NextResponse.json({ error: "Invalid categoryId" }, { status: 400 });
    }
    if (folderId && !(await isFolderOwned(company.id, folderId))) {
      return NextResponse.json({ error: "Invalid folderId" }, { status: 400 });
    }

    const issueDate = parseDateInput(formData.get("issueDate"), "issueDate");
    if (!issueDate.ok) {
      return NextResponse.json({ error: issueDate.error }, { status: 400 });
    }
    const expirationDate = parseDateInput(
      formData.get("expirationDate"),
      "expirationDate"
    );
    if (!expirationDate.ok) {
      return NextResponse.json({ error: expirationDate.error }, { status: 400 });
    }

    const warningDaysRaw = Number(formData.get("warningDays") ?? company.defaultWarningDays ?? 30);
    const warningDays = Number.isFinite(warningDaysRaw) && warningDaysRaw >= 0 ? warningDaysRaw : 30;
    const tagsRaw = (formData.get("tags") as string | null) ?? "";
    const tagNames = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    // Stage every file first (M1). Nothing is visible at its final key until
    // all uploads have been read successfully.
    for (const file of uploadFiles) {
      const buffer = Buffer.from(await file.arrayBuffer());
      staged.push(await stagePrivateFile(company.id, file.name, buffer));
    }

    // Move staged files into place before touching the database. If the DB
    // transaction below fails we delete these files, so a committed row can
    // never point at a missing file. A crash between the two steps leaves
    // orphans, which `npm run storage:gc` reports and can delete.
    for (const file of staged) {
      await commitStagedFile(file);
    }

    const createdDocs = await prisma.$transaction(async (tx) => {
      const docs = [];

      for (let i = 0; i < uploadFiles.length; i += 1) {
        const file = uploadFiles[i];
        const storageKey = staged[i].storageKey;

        const docTitle =
          uploadFiles.length === 1 && titleOverride
            ? titleOverride
            : file.name.replace(/\.[^/.]+$/, "");

        const created = await tx.document.create({
          data: {
            companyId: company.id,
            categoryId: categoryId || null,
            folderId: folderId || null,
            title: docTitle,
            description,
            originalFilename: file.name,
            storageKey,
            mimeType: file.type || "application/octet-stream",
            fileSize: file.size,
            issueDate: issueDate.date,
            expirationDate: expirationDate.date,
            warningDays,
            currentVersion: 1,
          },
          select: documentListSelect,
        });

        await tx.documentVersion.create({
          data: {
            documentId: created.id,
            storageKey,
            originalFilename: file.name,
            mimeType: file.type || "application/octet-stream",
            versionNumber: 1,
            fileSize: file.size,
            uploadedById: session.user.id,
          },
        });

        if (tagNames.length > 0) {
          await upsertTags(tx, company.id, created.id, tagNames);
        }

        docs.push(created);
      }

      return docs;
    });

    for (const doc of createdDocs) {
      await logActivity({
        userId: session.user.id,
        companyId: company.id,
        action: "DOCUMENT_UPLOADED",
        entityType: "Document",
        entityId: doc.id,
        summary: `Document importé : ${doc.title} (${doc.originalFilename})`,
      });
      await createNotification({
        userId: session.user.id,
        companyId: company.id,
        title: "Document importé",
        message: doc.title,
        type: "SUCCESS",
        entityType: "Document",
        entityId: doc.id,
      });
    }

    return NextResponse.json({ documents: createdDocs }, { status: 201 });
  } catch (error) {
    // Roll back everything this request wrote: staged files that were never
    // moved, and files already moved into place before the failure.
    for (const file of staged) {
      await deletePrivateFile(file.stagingKey).catch(() => undefined);
      await deletePrivateFile(file.storageKey).catch(() => undefined);
    }
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Failed to upload document" }, { status: 500 });
  }
}
