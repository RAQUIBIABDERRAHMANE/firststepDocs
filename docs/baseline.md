# Baseline — P0 safety net

Recorded before any functional change, so later failures are attributable.

- Date: 2026-12-12
- Node: see `node --version`; Next.js 16.5.1, Prisma 7.10.1, PostgreSQL 16 (docker `company_hub_db`, port 5433)
- Commit at start: `6a7ffbc` (only the Create Next App commit; the application code was uncommitted)

## Command results

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | **pass** (exit 0) | strict mode |
| `npm run test` | **fail** (1/10) | `bcrypt` test hit the 5 s default timeout |
| `npm run build` | **pass** | all routes compiled |

### Pre-existing failure and its fix

`tests/core.test.ts > hashes and verifies passwords securely` timed out at 5 s. Measured directly, bcrypt cost 12 hashes in **431 ms** and verifies in **415 ms**, so the algorithm is not the problem: the first test pays a large cold module-import cost on this machine (the run reported ~60 s of "import" time).

Fix: `vitest.config.ts` now sets `testTimeout: 20_000` and `hookTimeout: 30_000`. Tests pass (10/10) and the run takes ~13 s.

## Database baseline

`prisma migrate status` reported *"The current database is not managed by Prisma Migrate"* — the schema had been created with `db push`, and `prisma migrate diff --from-config-datasource --to-schema` reported **"No difference detected"**, confirming the live schema matched `prisma/schema.prisma` exactly.

Baseline performed without touching data:

1. `prisma migrate diff --from-empty --to-schema=prisma/schema.prisma --script` → `prisma/migrations/20261212000000_init/` (18 `CREATE TABLE` statements, 507 lines).
2. `prisma migrate resolve --applied 20261212000000_init` → marked as applied, no DDL executed.
3. `prisma migrate status` → *"Database schema is up to date!"*.

Existing contents at baseline: **1 user** (`contact@firststepco.com`) and **1 real company** ("First Step", `isDemo = false`). No demo workspace was present.

## Migrations after P0

| Migration | Purpose |
|---|---|
| `20261212000000_init` | Baseline of the pre-existing schema (resolved, not executed) |
| `20261212165245_add_company_is_demo` | `Company.isDemo` — separates seeded demo data from real workspaces |
| `20261212172000_flag_legacy_demo_workspace` | Backfills `isDemo = true` for workspaces created by the old demo seed |

## P0 changes

- `Company.isDemo` (default `false`) + Prisma client regenerated.
- `prisma/seed.ts` rewritten: requires `SEED_DEMO=1`, refuses when `NODE_ENV=production`, refuses when a real workspace or any user exists, and never hardcodes a password (env or one-time generated).
- `/api/auth/register` decides setup state from **real (non-demo) workspaces** instead of `user.count()`, so a seeded demo database can no longer lock the real owner out.
- `GET /api/health` — DB + storage writability, 200/503, no internal details leaked.
- `checkStorageWritable()` in the storage adapter (probe file, removed immediately).
- Scripts: `verify` (typecheck + test + build) and `db:migrate:deploy`.

## Verification

- `npm run typecheck` → 0
- `npm run test` → 10/10 pass
- `npm run build` → pass
- `npm run db:seed` (no env) → *"Skipped. Set SEED_DEMO=1…"*, exit 0
- `SEED_DEMO=1 npm run db:seed` → *"Refusing to seed: this database already contains a real (non-demo) workspace."*, exit 1
- `next start -p 3100` → `GET /api/health` **200** `{"status":"ok","checks":{"database":true,"storage":true}}`; `GET /login` **200**

## Mobile phase (2026-12-13)

Token API + Flutter companion under `mobile/`. Contract: `docs/mobile-api.md`.

| Command | Result | Notes |
|---|---|---|
| `npm run typecheck` | **pass** | `requireApiAuth(req?)` bearer fallback |
| `npm run test` | **pass** (69/69) | + `tests/mobile-token.test.ts`; guard inventory covers `/api/mobile/*` and `/api/cron/reminders` |
| `npm run build` | **pass** | all routes compiled |
| `flutter analyze` | **0 errors / 0 warnings** | 7 style infos |
| `flutter test` | **pass** (15/15) | refresh rotation, retry, DTOs, formatters, FR/AR login |
| `flutter build apk --debug` | **pass** | `app-debug.apk` (~176 MB); needs `compileSdk 37` + core-library desugaring
| `prisma migrate dev` | **applied** | `20261213123603_mobile_auth_push` (`MobileSession`, `DeviceToken`) |

End-to-end smoke (temporary user, removed afterwards):

- login → `{accessToken, refreshToken, tokenType: Bearer}`; `GET /api/mobile/me` returns user/company/role.
- existing `GET /api/documents` works with the bearer token and returns **401** without it.
- refresh rotates; replaying the old token returns `TOKEN_REUSE` and revokes the family.
- `POST /api/cron/reminders` → **401** without/with a wrong `CRON_SECRET`, runs the fan-out with the correct one.
- `GET /api/notifications` delegates to `scanDueReminders` (marks OVERDUE, one notification per reminder per day).
- DB left clean: 0 smoke users/companies/sessions/devices.

## Native island (2026-12-13, HyperOS 3)

Device: Redmi 14C (2409BRN2CY), Android 16 / API 36, HyperOS `OS3.0.302.0.WGTIDXM`.

- SystemUI declares `miui.island_support_liveupdate=true`; no public Xiaomi
  island API exists. The native integration is Android 16 **Live Updates**.
- `POST_PROMOTED_NOTIFICATIONS` (protectionLevel `normal|appop`) is required.
  Without it the posted notification lacked the `PROMOTED_ONGOING` flag and
  HyperOS logged `requestIslandPromotedHeadsUp: false`.
- With the permission declared and granted: flags include `PROMOTED_ONGOING`,
  `focus_notifs`/`updatable_focus_notifs` contain the notification key,
  `shortCriticalText=J-3`, and the HyperOS island capsule renders the launcher
  icon + `J-3` on the home screen; the shade shows the full Live Update card.
- The custom in-app island was removed; `inboxSyncProvider` + `liveUpdateSyncProvider`
  keep the native notification current and cancel it on sign-out/completion.
- Brand icons + native splash generated with `flutter_launcher_icons` /
  `flutter_native_splash` from `public/brand/logo.png`.

## Mobile increment 2 (2026-12-13)

Settings parity, Finances, document management, scanner/offline/security.

| Check | Result |
|---|---|
| `npm run typecheck` / `npm run test` | pass / **74/74** |
| `npm run build` | pass |
| `flutter analyze` | **0 errors / 0 warnings** (13 style infos) |
| `flutter test` | **pass** (23/23) |
| `flutter run` on device | installed and launched; no runtime exceptions in the log |
| UI | bottom bar now shows Home · Documents · Reminders · **Finances** · Alerts; native island unchanged |

New pieces: bearer support on invoices/payments/shares/versions/folders;
`GET /api/documents/folders` + inventory entry; settings (name/password/2FA/
preferences/biometric lock); Finances (invoices/quotes/payments, PDF, record
payment); document folders/tags/trash/versions/share/multi-upload + ML Kit
scanner; offline reminder queue; `FLAG_SECURE` via `MainActivity` (which now
extends `FlutterFragmentActivity` for local_auth).

Not verified interactively on-device: MIUI blocks shell input injection
(`INJECT_EVENTS`), so taps could not be scripted; the checks above are compile,
unit/widget, launch, and visual (screenshots).
