import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth, getActiveCompany } from "@/lib/auth/session";
import { readPrivateFile } from "@/lib/storage/adapter";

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
  const { searchParams } = new URL(req.url);
  const inline = searchParams.get("inline") === "1";
  const versionParam = searchParams.get("version");

  const document = await prisma.document.findFirst({
    where: { id, companyId: company.id },
    include: { versions: true },
  });

  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  let storageKey = document.storageKey;
  let mimeType = document.mimeType;
  let filename = document.originalFilename;

  if (versionParam) {
    const vNum = Number(versionParam);
    const v = document.versions.find((ver) => ver.versionNumber === vNum);
    if (v) {
      storageKey = v.storageKey;
      mimeType = v.mimeType;
      filename = v.originalFilename;
    }
  }

  try {
    const buffer = await readPrivateFile(storageKey);
    const safeFilename = encodeURIComponent(filename);
    const disposition = inline ? "inline" : "attachment";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename*=UTF-8''${safeFilename}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found in private storage" }, { status: 404 });
  }
}
