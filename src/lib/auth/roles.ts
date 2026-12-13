/**
 * Pure authorization policy — no database, no framework imports.
 *
 * Kept separate from `session.ts` and `authorize.ts` so the matrix can be unit
 * tested without booting NextAuth, and so role groups have one definition that
 * both the guards and the tests read.
 */

export type AppRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

/**
 * VIEWER  read-only
 * MEMBER  create/update operational records; no deletions, no exports
 * ADMIN   everything except owner-only actions
 * OWNER   ADMIN + ownership transfer
 */

export const ALL_ROLES: readonly AppRole[] = ["OWNER", "ADMIN", "MEMBER", "VIEWER"];
export const WRITE_ROLES: readonly AppRole[] = ["OWNER", "ADMIN", "MEMBER"];
export const ADMIN_ROLES: readonly AppRole[] = ["OWNER", "ADMIN"];
export const OWNER_ROLES: readonly AppRole[] = ["OWNER"];

export function isRoleAllowed(role: AppRole, allowed: readonly AppRole[]): boolean {
  return allowed.includes(role);
}
