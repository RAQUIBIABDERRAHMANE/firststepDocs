import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { guard, unauthorized, WRITE_ROLES } from "@/lib/auth/authorize";
import { isAttachmentEntityOwned } from "@/lib/db/tenancy";
import { logActivity } from "@/services/activity-log";

const attachSchema = z.object({
  documentId: z.string().min(1),
  entityType: z.enum([
    "COMPANY_FIELD",
    "DECLARATION",
    "PAYMENT",
    "ADMINISTRATIVE_REQUEST",
    "REMINDER",
    "BUSINESS_PARTY",
    "INVOICE",
  ]),
  entityId: z.string().min(1),
  label: z.string().max(150).optional(),
});

export async function POST(req: Request) {
  const session = await requireApiAuth();
  if (!session) {
    return unauthorized();
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  try {
    const { company } = auth.ctx;
    const body = await req.json();
    const parsed = attachSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const doc = await prisma.document.findFirst({
      where: {
        id: parsed.data.documentId,
        companyId: company.id,
        deletedAt: null,
      },
    });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const entityOwned = await isAttachmentEntityOwned(
      company.id,
      parsed.data.entityType,
      parsed.data.entityId
    );
    if (!entityOwned) {
      return NextResponse.json(
        { error: "Invalid attachment target" },
        { status: 400 }
      );
    }

    const attachment = await prisma.attachment.upsert({
      where: {
        documentId_entityType_entityId: {
          documentId: doc.id,
          entityType: parsed.data.entityType,
          entityId: parsed.data.entityId,
        },
      },
      update: { label: parsed.data.label ?? null },
      create: {
        companyId: company.id,
        documentId: doc.id,
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId,
        label: parsed.data.label ?? null,
      },
      include: {
        document: {
          select: {
            id: true,
            title: true,
            originalFilename: true,
            mimeType: true,
          },
        },
      },
    });

    await logActivity({
      userId: session.user.id,
      companyId: company.id,
      action: "DOCUMENT_LINKED",
      entityType: parsed.data.entityType,
      entityId: parsed.data.entityId,
      summary: `Document "${doc.title}" lié à ${parsed.data.entityType}`,
    });

    return NextResponse.json({ attachment }, { status: 201 });
  } catch (error) {
    console.error("Attachment error:", error);
    return NextResponse.json(
      { error: "Failed to link document" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await requireApiAuth();
  if (!session) {
    return unauthorized();
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing attachment id" }, { status: 400 });
  }

  const auth = await guard(session.user.id, WRITE_ROLES);
  if (!auth.ok) return auth.response;

  const { company } = auth.ctx;
  const removed = await prisma.attachment.deleteMany({
    where: { id, companyId: company.id },
  });

  if (removed.count > 0) {
    await logActivity({
      userId: session.user.id,
      companyId: company.id,
      action: "DOCUMENT_UNLINKED",
      entityType: "Attachment",
      entityId: id,
      summary: "Lien entre un document et un enregistrement supprimé",
    });
  }

  return NextResponse.json({ success: true });
}
