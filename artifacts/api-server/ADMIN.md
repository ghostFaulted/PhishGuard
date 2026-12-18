# PhishGuard scenario library administration

The scenario manager lives at `/admin` in the PhishGuard web app. It is intentionally not linked from public navigation. The API stores scenarios and short-lived admin sessions in PostgreSQL. Imported links, HTML-looking text, and attachment names remain inert strings; the manager renders email content as text and never follows imported links.

## Provision or rotate the admin password

1. Run `node artifacts/api-server/scripts/generate-phishguard-admin-hash.mjs` in an interactive terminal. Enter a unique passphrase of at least 20 characters; terminal input is not echoed.
2. Copy the printed `PHISHGUARD_ADMIN_PASSWORD_HASH` value into Replit Secrets under that exact key. Do not put the value in source, chat, an environment file, or logs.
3. Restart the API Server workflow. Login fails closed with a service-unavailable response if the hash is missing or malformed.
4. To rotate it, generate a new hash, replace the secret, and restart the API Server. Existing sessions expire within 12 hours; remove rows from `simulation_admin_sessions` through the database pane if immediate revocation of every session is needed.

The API also uses the existing `SESSION_SECRET` to derive per-source login-limit keys. Keep it stable across API instances and restarts. It must contain at least 32 characters.

## Database setup and starter data

`lib/db/drizzle/0000_nappy_dreaming_celestial.sql` is the checked-in Drizzle migration for scenario records, sessions, and shared rate counters.

For the development database, apply the current Drizzle schema and add the repeatable Polish examples:

```sh
pnpm --filter @workspace/db run push
pnpm --filter @workspace/db run seed:scenarios
```

The seed uses content hashes and can be run repeatedly without adding duplicates. PostgreSQL retains the scenarios, sessions, and rate counters across API restarts. For a Replit-managed production database, use the normal Publish schema-diff flow rather than running development migrations against production.

## Import and export

The admin page accepts JSON batches shaped as `{"scenarios":[...]}` and CSV files with a header row. The downloadable templates document the CSV columns and nested JSON fields. CSV nested values use JSON text in the `links`, `attachments`, `clues`, and `tips` columns. A batch can contain up to 500 records and the decoded JSON request body is limited to 5 MB. The preview identifies invalid fields and duplicate rows before a transactional import. Export downloads the current filtered library as JSON or CSV.

The server limits imports to three preview/import requests per minute per session and other authenticated writes to 60 per minute per session. Login failures are counted independently by source: five failures in 15 minutes cause a 15-minute cooldown, then one hour, then 24 hours on subsequent five-failure rounds. Requests during a cooldown do not extend it, and successful login clears that source's counter.

## Reverse proxy configuration

The server trusts no forwarded client address by default. When the API is behind a reverse proxy and source-based login throttling should use the original client address, set `TRUSTED_PROXY_CIDRS` to the exact proxy CIDR ranges, comma-separated. Do not use `*`, `true`, or a hop count when callers can reach the API directly; that would let clients spoof forwarded addresses and bypass per-source throttling. `req.ip` is used only after Express validates the forwarding chain against this allowlist.

The admin cookie is Secure, HttpOnly, SameSite=Strict, and scoped to `/api/admin`. Mutations also require a same-host `Origin`; production requires HTTPS. Keep the web app and API on the same site. Do not enable credentialed cross-origin access for admin routes.

