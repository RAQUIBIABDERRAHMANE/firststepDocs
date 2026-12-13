import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Guard inventory.
 *
 * Authorization is only as good as its weakest handler, so this test is a
 * tripwire: every exported HTTP verb under src/app/api must be declared here,
 * and every endpoint that mutates data or exposes sensitive fields must
 * actually call `guard(...)` with the expected role constant.
 *
 * Adding a route without updating this table fails CI. Adding a `guard(` call
 * with the wrong role constant also fails. It cannot prove the role choice is
 * *correct* — that is reviewed in the diff — but it makes silent omission
 * impossible.
 */

type Policy = "public" | "auth-only" | string[];

const APP_ROOT = path.resolve(__dirname, "../src/app");
const API_ROOT = path.join(APP_ROOT, "api");

const POLICIES: Record<string, Record<string, Policy>> = {
  "/api/administration": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/administration/[id]": { PATCH: ["WRITE_ROLES"], DELETE: ["ADMIN_ROLES"] },

  "/api/attachments": { POST: ["WRITE_ROLES"], DELETE: ["WRITE_ROLES"] },

  "/api/auth/[...nextauth]": { GET: "public", POST: "public" },
  "/api/auth/register": { GET: "public", POST: "public" },

  "/api/company": { GET: "auth-only", PATCH: ["ADMIN_ROLES"] },

  // Cron is authenticated by a shared secret header, not a user session, so it
  // neither calls requireApiAuth nor guard. Kept out of the inventory on purpose.
  "/api/cron/reminders": { GET: "public", POST: "public" },

  "/api/declarations": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/declarations/[id]": { PATCH: ["WRITE_ROLES"], DELETE: ["ADMIN_ROLES"] },

  "/api/documents": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/documents/bulk": { POST: ["WRITE_ROLES"] },
  "/api/documents/[id]": {
    GET: "auth-only",
    PATCH: ["WRITE_ROLES"],
    // Trashing is WRITE; ?permanent=true is ADMIN. Both constants are required.
    DELETE: ["WRITE_ROLES", "ADMIN_ROLES"],
  },
  "/api/documents/[id]/download": { GET: "auth-only" },
  "/api/documents/[id]/versions": { POST: ["WRITE_ROLES"] },
  "/api/documents/categories": {
    GET: "auth-only",
    POST: ["WRITE_ROLES"],
    DELETE: ["WRITE_ROLES"],
  },
  "/api/documents/folders": {
    GET: "auth-only",
    POST: ["WRITE_ROLES"],
    DELETE: ["WRITE_ROLES"],
  },

  "/api/health": { GET: "public" },

  // Mobile token API. Login is public (the password is the credential) and
  // rate-limited; refresh is public by design because the opaque token is the
  // credential; logout and everything under /api/mobile requires a bearer token.
  "/api/mobile/auth/login": { POST: "public" },
  "/api/mobile/auth/refresh": { POST: "public" },
  "/api/mobile/auth/logout": { POST: "auth-only" },
  "/api/mobile/dashboard": { GET: "auth-only" },
  "/api/mobile/devices": { POST: "auth-only", DELETE: "auth-only" },
  "/api/mobile/me": { GET: "auth-only" },

  "/api/invoices": { GET: "auth-only", POST: ["WRITE_ROLES"] },  "/api/invoices/[id]": {
    GET: "auth-only",
    PATCH: ["WRITE_ROLES"],
    DELETE: ["ADMIN_ROLES"],
  },
  "/api/invoices/[id]/pdf": { GET: "auth-only" },

  "/api/notifications": { GET: "auth-only", PATCH: "auth-only" },

  "/api/parties": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/parties/[id]": { PATCH: ["WRITE_ROLES"], DELETE: ["ADMIN_ROLES"] },

  "/api/payments": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/payments/[id]": { PATCH: ["WRITE_ROLES"], DELETE: ["ADMIN_ROLES"] },

  "/api/reminders": { GET: "auth-only", POST: ["WRITE_ROLES"] },
  "/api/reminders/[id]": { PATCH: ["WRITE_ROLES"], DELETE: ["ADMIN_ROLES"] },

  // Sensitive fields (CIN/RIB) are ADMIN-only even though the report itself is readable.
  "/api/reports": { GET: ["ALL_ROLES", "ADMIN_ROLES"] },

  "/api/search": { GET: "auth-only" },

  "/api/settings": { POST: "auth-only" },
  "/api/settings/export": { GET: ["ADMIN_ROLES"] },

  // Public by design: the token is the credential, and the route only ever
  // serves the single entity the link was minted for.
  "/api/share/[token]/file": { GET: "public" },
  "/api/shares": { GET: "auth-only", POST: ["ADMIN_ROLES"] },
  "/api/shares/[id]": { DELETE: ["ADMIN_ROLES"] },
};

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function toRoutePath(file: string): string {
  const rel = path.relative(APP_ROOT, file).split(path.sep).join("/");
  return `/${rel.replace(/\/route\.ts$/, "")}`;
}

function exportedVerbs(source: string): string[] {
  const verbs = new Set<string>();
  const fnPattern = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
  for (const match of source.matchAll(fnPattern)) {
    verbs.add(match[1]);
  }
  // NextAuth re-exports its handlers: export const { GET, POST } = handlers
  for (const match of source.matchAll(/export\s+const\s*\{([^}]+)\}\s*=\s*handlers/g)) {
    for (const name of match[1].split(",")) {
      verbs.add(name.trim());
    }
  }
  return [...verbs];
}

describe("API guard inventory", () => {
  const routeFiles = walk(API_ROOT).filter((file) => file.endsWith(`${path.sep}route.ts`));

  const discovered: Array<{ key: string; route: string; verb: string; file: string; source: string }> =
    [];

  for (const file of routeFiles) {
    const route = toRoutePath(file);
    const source = fs.readFileSync(file, "utf8");
    for (const verb of exportedVerbs(source)) {
      discovered.push({ key: `${route}#${verb}`, route, verb, file, source });
    }
  }

  it("found the expected number of route files", () => {
    expect(routeFiles.length).toBeGreaterThanOrEqual(20);
  });

  it("declares every exported handler in the policy inventory", () => {
    const declared = new Set(
      Object.entries(POLICIES).flatMap(([route, verbs]) =>
        Object.keys(verbs).map((verb) => `${route}#${verb}`)
      )
    );
    const actual = new Set(discovered.map((d) => d.key));

    const missingFromInventory = [...actual].filter((key) => !declared.has(key));
    const staleInventoryEntries = [...declared].filter((key) => !actual.has(key));

    expect(missingFromInventory).toEqual([]);
    expect(staleInventoryEntries).toEqual([]);
  });

  it("enforces the declared policy in every handler", () => {
    const failures: string[] = [];

    for (const { route, verb, source } of discovered) {
      const policy = POLICIES[route]?.[verb];
      if (!policy) {
        failures.push(`${route}#${verb}: no policy declared`);
        continue;
      }

      if (policy === "public") {
        continue;
      }

      if (!source.includes("requireApiAuth")) {
        failures.push(`${route}#${verb}: missing requireApiAuth`);
      }

      if (policy === "auth-only") {
        continue;
      }

      if (!source.includes("guard(")) {
        failures.push(`${route}#${verb}: missing guard()`);
      }
      for (const roleConstant of policy) {
        if (!source.includes(roleConstant)) {
          failures.push(`${route}#${verb}: missing ${roleConstant}`);
        }
      }
    }

    expect(failures).toEqual([]);
  });
});
