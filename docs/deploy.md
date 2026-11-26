# Deploy

Nothing is provisioned or deployed yet. This is the plan for a single EU
Linux VPS running Docker Compose: Caddy serves the static site and proxies
`/api` to the Node API; SQLite lives on a Docker volume.

## Local

```sh
docker compose up --build    # http://localhost:8080
docker compose logs -f api   # sign-in links are printed here (MAILER=console)
docker compose down          # keep data
docker compose down -v       # also delete the database volume
```

Without Docker: `npm run dev:api` (port 8787) and `npm run dev` (port 4321,
proxies `/api` to 8787).

## Production (outline)

1. DNS: `A`/`AAAA` record for e.g. `alphameros.undurable.com` → VPS.
   Cloudflare may proxy, but nothing depends on it.
2. On the server, create `.env` next to `docker-compose.yml`:

   ```sh
   SITE_ADDRESS=alphameros.undurable.com
   PUBLIC_ORIGIN=https://alphameros.undurable.com
   HTTP_PORT=80
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   MAILER=smtp
   SMTP_URL=smtps://user:password@smtp.provider.eu:465
   MAIL_FROM=Alphameros <no-reply@undurable.com>
   ```

   The API refuses to start on an https origin without a real secret and SMTP.

   and a `docker-compose.override.yml` that also publishes `443:443`
   (and `443:443/udp` for HTTP/3) on the `web` service. Caddy then obtains
   certificates automatically.

3. `docker compose up -d --build`. Migrations run at API startup.

## Server hardening (before any real user)

- Unattended security updates (`unattended-upgrades` on Debian/Ubuntu).
- Firewall: allow 22, 80, 443 only (`ufw` or nftables).
- SSH: keys only, `PermitRootLogin no`, `PasswordAuthentication no`.
- `fail2ban` (or equivalent) on SSH.
- Docker log rotation (`/etc/docker/daemon.json`: `max-size`, `max-file`).

## Backups (required before any real user)

Plan, to be implemented and **tested** before launch:

- Nightly consistent snapshot with SQLite's online backup
  (`sqlite3 /data/alphameros.db ".backup /backup/alphameros-$(date +%F).db"`,
  run in a one-off container sharing the `api-data` volume), or Litestream for
  continuous replication.
- Encrypt (`age` or `restic`) and copy off the server (object storage in the
  EU or another host). Keep 7 daily + 4 weekly + 6 monthly.
- Restore procedure: stop `api`, replace the database file in the volume,
  remove stale `-wal`/`-shm` files, start `api`, check `/api/health`. Run a
  restore drill and note the date here.
