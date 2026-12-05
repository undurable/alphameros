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

A checklist to run by hand on the server (Debian/Ubuntu, as a sudo user).
`deploy/deploy.sh user@server --check` verifies each item read-only and warns
about what is missing; it changes nothing.

The production server already runs Nginx and other sites: check each step
against what is there before applying it, and keep a second SSH session open
while changing SSH or the firewall.

1. **Automatic security updates**

   ```sh
   sudo apt install unattended-upgrades
   sudo dpkg-reconfigure -plow unattended-upgrades   # answer Yes
   ```

2. **Firewall**: SSH, HTTP and HTTPS only. Behind Nginx, the Alphameros port
   (`127.0.0.1:8090`) is loopback only and needs no rule.

   ```sh
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 443/udp          # HTTP/3, only if Caddy does HTTPS itself
   sudo ufw enable
   sudo ufw status verbose
   ```

   Docker publishes ports past ufw. That is why `docker-compose.yml` binds
   the web port to `127.0.0.1` behind a proxy: check `ss -ltn` shows no
   unexpected `0.0.0.0` listeners.

3. **SSH: keys only, no root login.** In `/etc/ssh/sshd_config.d/10-hardening.conf`:

   ```
   PasswordAuthentication no
   KbdInteractiveAuthentication no
   PermitRootLogin no
   ```

   Then `sudo sshd -t && sudo systemctl reload ssh`, and test a new login from
   another terminal before closing the current one.

4. **fail2ban** on SSH (the Debian package enables the `sshd` jail by default):

   ```sh
   sudo apt install fail2ban
   sudo fail2ban-client status sshd
   ```

5. **Docker log rotation**: already set per container in
   `deploy/docker-compose.prod.yml` (10 MB × 5).

6. **External monitoring**: a free uptime check on
   `https://alphameros.undurable.com/api/health` (any uptime service), and the
   backup heartbeat below. Neither receives learner data.

Last checked on the production server: _not yet_.

## Backups (required before any real user)

`deploy/backup.sh` runs nightly on the server. The API container writes a
consistent copy of the database (`VACUUM INTO`, safe while the app runs) and
checks it. The copy is streamed into [restic](https://restic.net), which
encrypts it and stores it off the server in Cloudflare R2, the same account as
the MultivRSS backups. Retention: 7 daily, 4 weekly, 6 monthly. Nothing is
written unencrypted on the host. `deploy/restore.sh` restores, and runs drills
that do not touch the live database.

### Setup (once)

1. **R2 bucket**: in the Cloudflare dashboard create a bucket
   `alphameros-backups` (EU jurisdiction if offered), then R2 → Manage API
   tokens → a token with _Object Read & Write_ on that bucket only. Note the
   access key, the secret and the account id.
2. **restic on the server**: `sudo apt install restic`.
3. **Settings**, readable only by the deploy user:

   ```sh
   sudo install -m 600 -o "$USER" /dev/null /etc/alphameros-backup.env
   sudo editor /etc/alphameros-backup.env
   ```

   ```sh
   RESTIC_REPOSITORY=s3:https://<account-id>.r2.cloudflarestorage.com/alphameros-backups
   RESTIC_PASSWORD=<openssl rand -base64 32>
   AWS_ACCESS_KEY_ID=<R2 access key>
   AWS_SECRET_ACCESS_KEY=<R2 secret>
   # Optional heartbeat (e.g. a healthchecks.io check, daily, 2 h grace):
   HEALTHCHECK_URL=https://hc-ping.com/<uuid>
   ```

   **Store `RESTIC_PASSWORD` in a password manager as well.** The backups are
   useless without it, and if the server is lost its copy is lost too.

4. **Create the repository and take a first backup:**

   ```sh
   ~/alphameros/current/deploy/backup.sh --init
   ~/alphameros/current/deploy/backup.sh
   ```

5. **Cron**, `/etc/cron.d/alphameros-backup` (replace `<user>`):

   ```
   30 3 * * * <user> /home/<user>/alphameros/current/deploy/backup.sh >> /home/<user>/alphameros/backup.log 2>&1
   ```

   `current` follows each deploy, so the script is always the deployed one.
   Each success writes `~/alphameros/last-backup`; `deploy.sh --check` warns
   when it is older than 26 hours. If `HEALTHCHECK_URL` is set, a missed or
   failed backup also sends an alert.

### Restore

```sh
deploy/restore.sh --list            # snapshots
deploy/restore.sh --drill           # fetch latest, check it, live database untouched
deploy/restore.sh                   # replace the live database with latest (asks to confirm)
deploy/restore.sh <snapshot-id>     # a specific snapshot
```

A real restore checks the backup, stops the API, moves the current database
to `pre-restore-<time>/` inside the volume, puts the backup in place, removes
stale WAL files, starts the API and waits until it is healthy. Pending
migrations run at startup, so an older backup works with newer code.

If the server is gone, on any machine with restic and the same settings:
`restic dump latest alphameros.db > alphameros.db`, then deploy to the new
server and copy the file into the `alphameros_api-data` volume (or run
`restore.sh` there).

### Drills

Run `restore.sh --drill` after the first backup and then every 3 months; note
the date here.

- 2026-12-05: full cycle tested locally against the Docker stack and a local
  restic repository (init, backup, list, drill, real restore with data added
  after the backup, failure exits). Not yet on the production server.
