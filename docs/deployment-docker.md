# Docker deployment

The production image runs the Next.js standalone server; PostgreSQL and a
one-shot migration job are defined in `docker-compose.yml`. The Flutter app in
`mobile/` is excluded from the build context and never ships in the image.

## 1. Configure

```bash
cp .env.example .env
```

Set at least:

```dotenv
POSTGRES_PASSWORD="a-strong-password"
AUTH_SECRET="output-of: openssl rand -base64 32"
AUTH_URL="https://your-domain.example"   # the public URL
CRON_SECRET="another-random-secret"      # only if you enable the cron profile
```

`APP_PORT` (host port, default 3000) and `POSTGRES_PORT` (default 5433) are
optional. PostgreSQL is published on `127.0.0.1` only.

## 2. Run

```bash
docker compose up -d --build
docker compose ps        # app becomes healthy after migrations
```

`docker compose` builds two targets from the same Dockerfile: `migrator`
(`prisma migrate deploy`, runs once and exits) and `runner` (the web server).
The app waits for the database healthcheck and for the migration to complete.

## 3. Reminder cron (optional)

```bash
docker compose --profile cron up -d
```

The `cron` container calls `POST /api/cron/reminders` every 15 minutes with
`Authorization: Bearer $CRON_SECRET`. Without `CRON_SECRET`, the endpoint
returns 401 and the loop is a no-op.

## Files and data

| Volume | Mount | Holds |
|---|---|---|
| `company_hub_pgdata` | `/var/lib/postgresql/data` | PostgreSQL |
| `company_hub_storage` | `/app/storage` | private uploaded documents |

Back up the database with `docker compose exec db pg_dump -U company_hub company_hub > backup.sql`
and the documents by archiving the storage volume.

## Behind a reverse proxy

Terminate TLS in Nginx/Caddy and proxy to `127.0.0.1:${APP_PORT}`. Keep
`AUTH_TRUST_HOST=true` (compose sets it) and set `AUTH_URL` to the public
`https://` origin. Forward `Host`, `X-Forwarded-Proto` and `X-Forwarded-For`.

## Rebuilding after changes

```bash
docker compose build app migrate
docker compose up -d
```

The builder needs network access for `npm ci` and for Google Fonts
(`next/font`), so build with internet available.
