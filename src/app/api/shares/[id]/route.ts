import { NextResponse } from "next/server";
import { prisma } from "@/lib/database/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { ADMIN_ROLES, guard, unauthorized } from "@/lib/auth/authorize";
import { logActivity } from "@/services/activity-log";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiAuth();
  if (!session) return unauthorized();

  const auth = await guard(session.user.id, ADMIN_ROLES);
  if (!auth.ok) return auth.response;
  const { company } = auth.ctx;

  const { id } = await context.params;
  const share = await prisma.shareLink.findFirst({
    where: { id, companyId: company.id },
    select: { id: true, revokedAt: true },
  });
  if (!share) {
    return NextResponse.json({ error: "Share link not found" }, { status: 404 });
  }

  if (!share.revokedAt) {
    await prisma.shareLink.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  await logActivity({
    userId: session.user.id,
    companyId: company.id,
    action: "REVOKE",
    entityType: "ShareLink",
    entityId: id,
    summary: "Lien de partage révoqué",
  });

  return NextResponse.json({ success: true });
}
