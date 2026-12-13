# Mobile API

The Flutter app in `mobile/` talks to the existing Next.js API. This document is
the contract: how to authenticate, which endpoints it uses, and which are new.

## Flow

```
POST /api/mobile/auth/login        email + password (+ totpCode)  ──▶ tokens
POST /api/mobile/auth/refresh      refreshToken (rotates)         ──▶ tokens
POST /api/mobile/auth/logout       refreshToken (revokes)         ──▶ 200
GET  /api/mobile/me                bearer                          ──▶ user + company + role
GET  /api/mobile/dashboard         bearer                          ──▶ home-screen aggregate
POST|DELETE /api/mobile/devices    bearer                          ──▶ register FCM identifier
```

Everything else is an **existing** endpoint, unchanged except that
`requireApiAuth(req)` now also accepts `Authorization: Bearer <access token>`:

- `GET/POST /api/documents`, `GET/PATCH/DELETE /api/documents/[id]`, `GET /api/documents/[id]/download`
- `GET /api/documents/categories`, `GET/POST/DELETE /api/documents/folders`,
  `POST /api/documents/[id]/versions`
- `GET/POST /api/reminders`, `PATCH/DELETE /api/reminders/[id]`
- `GET/PATCH /api/notifications`
- `GET/PATCH /api/company`
- `GET /api/search`
- `GET/POST /api/invoices`, `GET/PATCH/DELETE /api/invoices/[id]`,
  `GET /api/invoices/[id]/pdf`
- `GET/POST /api/payments`, `PATCH/DELETE /api/payments/[id]`
- `GET/POST /api/shares`, `DELETE /api/shares/[id]`
- `POST /api/settings` (preferences, password, 2FA)

The web session cookie is still tried first, so the browser is unaffected.
Roles continue to come from `CompanyMember` (`guard()`), never from the token.

## Tokens

| Credential | Format | Lifetime | Storage |
|---|---|---|---|
| Access token | HS256 JWT (`typ: "mobile-access"`, `sub: userId`) | 30 min | device keychain/keystore |
| Refresh token | 48 random bytes, base64url — opaque | 60 days, single-use | device keychain/keystore |

- Only `sha256(refreshToken)` is stored (`MobileSession.refreshTokenHash`).
- Every refresh **rotates**: the presented row is revoked and a new pair issued.
- Presenting an already-revoked refresh token is treated as a leak: **all**
  sessions for that user are revoked (`TOKEN_REUSE`).
- Concurrent refreshes are claimed atomically; only one wins.
- Access tokens are signed with `MOBILE_JWT_SECRET`, falling back to
  `AUTH_SECRET` when the dedicated secret is unset.

The client (`mobile/lib/common/api/api_client.dart`) attaches the bearer token
and, on a `401`, performs exactly one refresh and replays the request. A failed
refresh clears credentials and sends the app back to the login screen.

## Errors

`code` is machine-readable; the app branches on it, not on the message.

| HTTP | code | Meaning |
|---|---|---|
| 400 | `INVALID_INPUT` / `INVALID_REFRESH` | Malformed body |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 401 | `2FA_REQUIRED` | Password OK, send the same request plus `totpCode` |
| 401 | `INVALID_2FA` | Wrong TOTP code |
| 401 | `TOKEN_REUSE` / `INVALID_REFRESH` | Refresh token unusable → full re-login |
| 429 | `RATE_LIMITED` | Login: 10/5 min per email, 30/5 min per IP; refresh: 60/5 min per IP |

## Push

- The app registers its Firebase Installation ID via `POST /api/mobile/devices`.
- `POST`/`GET /api/cron/reminders` (header `Authorization: Bearer $CRON_SECRET`)
  fans out due reminders: it materialises `Notification` rows and pushes them
  with FCM HTTP v1 through `src/services/push/fcm.ts`.
- `scanDueReminders` (`src/services/reminders/scan.ts`) is shared with
  `GET /api/notifications`, so the inbox and push never disagree, and a retry
  never double-notifies.
- FCM is optional: without `FIREBASE_SERVICE_ACCOUNT_JSON` the cron still
  creates notifications and simply reports `pushesSent: 0`.

### Android Live Update (native island)

Independently of FCM, the app posts the nearest pending/overdue reminder as an
Android 16 Live Update (`mobile/lib/common/push/live_update_service.dart`):

- `ongoing`, `requestPromotedOngoing`, `shortCriticalText` (≤7 chars), category
  `progress`, quiet channel `firststep_live`.
- Requires `android.permission.POST_PROMOTED_NOTIFICATIONS`; without it the OS
  refuses promotion (`flags` lacks `PROMOTED_ONGOING`).
- HyperOS 3 (verified on OS3.0.302.0) supports it: the notification is added to
  `focus_notifs` and appears in the system island/status-bar chip, lock screen,
  and the top of the shade. Cancelled on sign-out or when nothing is due.

### Scheduling

Any scheduler that can send a header works. Examples:

```bash
# crontab / Hostinger cron / systemd timer (07:00 daily)
0 7 * * * curl -fsS -X POST https://app.example.com/api/cron/reminders \
  -H "Authorization: Bearer $CRON_SECRET" >/dev/null
```

Vercel Cron sends `GET` with the same header automatically when `CRON_SECRET`
is set, so `vercel.json` only needs:

```json
{ "crons": [{ "path": "/api/cron/reminders", "schedule": "0 7 * * *" }] }
```

## curl

```bash
BASE=http://localhost:3000

LOGIN=$(curl -s -X POST $BASE/api/mobile/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"you@company.ma","password":"…","platform":"android"}')

ACCESS=$(echo "$LOGIN" | jq -r .accessToken)
REFRESH=$(echo "$LOGIN" | jq -r .refreshToken)

curl -s $BASE/api/mobile/dashboard -H "Authorization: Bearer $ACCESS" | jq
curl -s "$BASE/api/documents?limit=10" -H "Authorization: Bearer $ACCESS" | jq

curl -s -X POST $BASE/api/mobile/auth/refresh \
  -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH\"}" | jq
```

## Environment

| Variable | Purpose |
|---|---|
| `MOBILE_JWT_SECRET` | Optional dedicated access-token secret |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Service account JSON (raw or base64) for push |
| `CRON_SECRET` | Shared secret for `/api/cron/reminders` |
| `API_BASE_URL` (Flutter `--dart-define`) | Backend origin used by the app |
