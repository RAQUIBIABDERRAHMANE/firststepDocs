import { NextResponse } from "next/server";
import { getActiveContext, type ActiveContext } from "@/lib/auth/session";
import { ALL_ROLES, isRoleAllowed, type AppRole } from "@/lib/auth/roles";

export {
  ADMIN_ROLES,
  ALL_ROLES,
  OWNER_ROLES,
  WRITE_ROLES,
  isRoleAllowed,
} from "@/lib/auth/roles";
export type { AppRole } from "@/lib/auth/roles";

/**
 * Role groups and the guard used by every mutating route handler. There is no
 * default-allow path: `guard()` with no roles means "any signed-in member",
 * which is only correct for truly self-scoped endpoints.
 */

export function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export type GuardResult =
  | { ok: true; ctx: ActiveContext }
  | { ok: false; response: NextResponse };

/**
 * Resolves the caller's workspace and enforces the role allowlist.
 *
 * Returns a discriminated union instead of throwing so route handlers keep the
 * existing early-return style:
 *
 *   const auth = await guard(session.user.id, WRITE_ROLES);
 *   if (!auth.ok) return auth.response;
 *   const { company } = auth.ctx;
 */
export async function guard(
  userId: string,
  allowed: readonly AppRole[] = ALL_ROLES
): Promise<GuardResult> {
  const ctx = await getActiveContext(userId);
  if (!isRoleAllowed(ctx.role, allowed)) {
    return { ok: false, response: forbidden() };
  }
  return { ok: true, ctx };
}
