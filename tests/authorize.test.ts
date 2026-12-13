import { describe, expect, it } from "vitest";
import {
  ADMIN_ROLES,
  ALL_ROLES,
  WRITE_ROLES,
  isRoleAllowed,
  type AppRole,
} from "../src/lib/auth/roles";

/**
 * The permission matrix, asserted as pure logic. Route-level wiring is covered
 * by authz-inventory.test.ts; this file pins down what each role group means.
 */

describe("authorization matrix", () => {
  it("lets a viewer read but never write", () => {
    expect(isRoleAllowed("VIEWER", ALL_ROLES)).toBe(true);
    expect(isRoleAllowed("VIEWER", WRITE_ROLES)).toBe(false);
    expect(isRoleAllowed("VIEWER", ADMIN_ROLES)).toBe(false);
  });

  it("lets a member create records but not delete them", () => {
    expect(isRoleAllowed("MEMBER", WRITE_ROLES)).toBe(true);
    expect(isRoleAllowed("MEMBER", ADMIN_ROLES)).toBe(false);
  });

  it("lets an admin do anything except owner-only actions", () => {
    expect(isRoleAllowed("ADMIN", WRITE_ROLES)).toBe(true);
    expect(isRoleAllowed("ADMIN", ADMIN_ROLES)).toBe(true);
    expect(isRoleAllowed("ADMIN", ["OWNER"])).toBe(false);
  });

  it("gives the owner every group", () => {
    expect(isRoleAllowed("OWNER", WRITE_ROLES)).toBe(true);
    expect(isRoleAllowed("OWNER", ADMIN_ROLES)).toBe(true);
    expect(isRoleAllowed("OWNER", ["OWNER"])).toBe(true);
  });

  it("denies by default when the allowlist is empty", () => {
    for (const role of ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as AppRole[]) {
      expect(isRoleAllowed(role, [])).toBe(false);
    }
  });
});
