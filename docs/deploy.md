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

### Server preparation (once)

1. A Linux server with Docker Engine and the compose plugin
   (https://docs.docker.com/engine/install/), and nothing else on ports 80/443.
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
