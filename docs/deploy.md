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

## Production: `deploy/deploy.sh`

Run from your machine, in a clean checkout of the commit to deploy:

```sh
deploy/deploy.sh user@server --check     # checks only: SSH, Docker, ports 80/443, DNS
deploy/deploy.sh user@server             # deploy the current commit
deploy/deploy.sh user@server --logs      # follow API and Caddy logs
deploy/deploy.sh user@server --rollback  # back to the previous release
```

The script packs the committed code (`git archive`), uploads it to
`~/alphameros/releases/<commit>` on the server, points `~/alphameros/current` at
it, builds and starts the containers with `deploy/docker-compose.prod.yml`, and
waits for `/api/health`. The last 5 releases are kept. The database is in the
Docker volume `alphameros_api-data` and survives deploys and rollbacks. No
GitHub access is needed on the server. `DOMAIN` (default
`alphameros.undurable.com`) and `REMOTE_DIR` can be overridden by environment.

On the first run it asks for the settings and writes `~/alphameros/.env` on
the server (mode 600; secrets go over SSH stdin). `BETTER_AUTH_SECRET` is
generated. Mail: SMTP, or **test mode** (`MAILER=console` +
`ALLOW_CONSOLE_MAILER=true`): sign-in links are only written to the server log
(`--logs`), so only the owner can sign in. Switch to SMTP before inviting
anyone: edit `~/alphameros/.env`, then deploy again.

### Behind an existing reverse proxy (e.g. Nginx serving other sites)

When the server already runs a web server on 80/443 (the Undurable server:
Nginx + certbot in front of MultivRSS), Alphameros goes behind it:

```sh
BEHIND_PROXY=1 deploy/deploy.sh user@server --check
BEHIND_PROXY=1 deploy/deploy.sh user@server        # first deploy only
deploy/deploy.sh user@server                       # later deploys: mode read from .env
```

Caddy then listens on `127.0.0.1:8090` only (`PROXY_PORT` to change it, e.g.
if MultivRSS uses that port), in plain HTTP, and port 443 is not published. The
first deploy writes `BEHIND_PROXY=true`, `HTTP_PORT=127.0.0.1:8090` and
`TRUSTED_PROXIES=private_ranges` to the server's `.env`. Then configure Nginx
with `deploy/nginx/alphameros.conf` (instructions in the file) and get the
certificate with `certbot --nginx`. If Cloudflare proxies the domain (as for
the other Undurable sites), Nginx must take the visitor address from
`CF-Connecting-IP` (`real_ip_header` + Cloudflare ranges in
`set_real_ip_from`); the Undurable server already does, in
`/etc/nginx/conf.d/cloudflare-real-ip.conf`.

Client address: Nginx sends `X-Forwarded-For: <client>`; Caddy trusts it only
from private addresses (Docker's gateway, i.e. the host) and reads the chain
right to left, then passes exactly one address to the API, which rate-limits
sign-in links per client. Tested on 2026-12-03 with local Docker through a
fake `ssh`: first deploy, redeploy keeps the mode, pages in both languages,
per-client limit (6th request → 429, other client → 200, forged
`X-Forwarded-For` does not escape the limit), Italian sign-in email.

### Server preparation (once)

1. A Linux server with Docker Engine and the compose plugin
   (https://docs.docker.com/engine/install/), and nothing else on ports 80/443
   (or see "Behind an existing reverse proxy" above).
2. SSH key login for a user in the `docker` group
   (`ssh-copy-id user@server`; `sudo usermod -aG docker user`).
3. DNS: an `A` (and `AAAA` if IPv6) record for the domain pointing to the
   server, before the first deploy, so Caddy can obtain the certificate.
4. Firewall open on 22, 80, 443 (TCP) and 443 (UDP, HTTP/3).

Tested on 2026-11-30 against local Docker through a fake `ssh` (first deploy,
second deploy, rollback, data kept, HTTPS with a local certificate, test-mode
sign-in link in the log). Not yet run against a real server.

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
