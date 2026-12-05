#!/usr/bin/env bash
# Deploy Alphameros to a Linux server over SSH, from your machine.
#
#   deploy/deploy.sh user@server            deploy the current commit
#   deploy/deploy.sh user@server --check    only check the server, change nothing
#   deploy/deploy.sh user@server --rollback go back to the previous release
#   deploy/deploy.sh user@server --logs     follow the API log (sign-in links in test mode)
#
# Two ways to reach the site, chosen on the first deploy and kept in the server's .env:
#   - Caddy does HTTPS itself on ports 80/443 (the server runs nothing else there).
#   - Behind a reverse proxy already on the server (e.g. Nginx serving other sites):
#     Caddy listens on 127.0.0.1:$PROXY_PORT only and that proxy does HTTPS.
#     Start the first deploy with BEHIND_PROXY=1; see deploy/nginx/alphameros.conf.
#
# What it does:
#   1. Packs the committed code (git archive: no node_modules, no local .env, no data).
#   2. Uploads it to $REMOTE_DIR/releases/<commit> on the server and points
#      $REMOTE_DIR/current at it. The last 5 releases are kept for rollback.
#   3. On the first run, asks for the settings and writes $REMOTE_DIR/.env on the
#      server (mode 600). Secrets travel over SSH stdin, never on a command line.
#   4. Builds and starts the containers (docker compose), then waits for /api/health.
#
# The database lives in a Docker volume (project "alphameros"): it survives
# deploys and rollbacks. The server needs Docker with the compose plugin, and
# the SSH user must be allowed to run docker (member of the "docker" group).
set -euo pipefail

DOMAIN="${DOMAIN:-alphameros.undurable.com}"
REMOTE_DIR="${REMOTE_DIR:-alphameros}" # relative to the SSH user's home
BEHIND_PROXY="${BEHIND_PROXY:-}"         # 1 = behind a reverse proxy on the server (first deploy)
PROXY_PORT="${PROXY_PORT:-8090}"         # loopback port for that proxy (first deploy)
PROJECT="alphameros"
KEEP_RELEASES=5

die() { printf '\n✗ %s\n' "$*" >&2; exit 1; }
step() { printf '\n▸ %s\n' "$*"; }
ok() { printf '  ✓ %s\n' "$*"; }
warn() { printf '  ! %s\n' "$*"; }

usage() { sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

[[ $# -ge 1 ]] || usage
TARGET="$1"
MODE="${2:-deploy}"
case "$MODE" in deploy | --check | --rollback | --logs) ;; *) usage ;; esac
[[ "$TARGET" != -* ]] || usage

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"

# Run a script on the server. Extra args become $1, $2… there.
remote() { local script="$1"; shift; ssh -o BatchMode=yes "$TARGET" bash -s -- "$@" <<<"$script"; }

# Evaluated on the server: 443 is published only when Caddy does HTTPS itself.
compose_cmd="docker compose -p $PROJECT --env-file \"\$HOME/$REMOTE_DIR/.env\" -f docker-compose.yml -f deploy/docker-compose.prod.yml \$(grep -qx 'BEHIND_PROXY=true' \"\$HOME/$REMOTE_DIR/.env\" || echo '-f deploy/docker-compose.tls.yml')"

# Settings already on the server win over the environment (they describe what runs).
detect_mode() {
  local saved
  saved="$(remote "grep -E '^(BEHIND_PROXY|HTTP_PORT)=' \"\$HOME/$REMOTE_DIR/.env\" 2>/dev/null || true")"
  if grep -qx 'BEHIND_PROXY=true' <<<"$saved"; then
    BEHIND_PROXY=1
    PROXY_PORT="$(sed -n 's/^HTTP_PORT=127\.0\.0\.1://p' <<<"$saved")"
  elif grep -q '^HTTP_PORT=' <<<"$saved"; then
    BEHIND_PROXY=""
  fi
  [[ "$BEHIND_PROXY" =~ ^(1|true|yes)$ ]] && BEHIND_PROXY=1 || BEHIND_PROXY=""
  [[ "$PROXY_PORT" =~ ^[0-9]+$ ]] || die "PROXY_PORT must be a port number."
}

check_server() {
  step "Checking $TARGET"
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$TARGET" true 2>/dev/null ||
    die "Cannot SSH to $TARGET without a password. Set up key login first: ssh-copy-id $TARGET"
  ok "SSH works"
  detect_mode
  local ports="80 443"
  if [[ -n "$BEHIND_PROXY" ]]; then
    ports="$PROXY_PORT"
    ok "Mode: behind the server's reverse proxy, on 127.0.0.1:$PROXY_PORT"
  else
    ok "Mode: Caddy does HTTPS on ports 80/443"
  fi

  local out
  out="$(remote '
    set -e
    command -v docker >/dev/null || { echo "MISSING docker"; exit 0; }
    docker compose version >/dev/null 2>&1 || { echo "MISSING compose"; exit 0; }
    docker info >/dev/null 2>&1 || { echo "NOPERM"; exit 0; }
    echo "DOCKER $(docker --version | cut -d" " -f3 | tr -d ,) COMPOSE $(docker compose version --short)"
    for p in "$@"; do
      if command -v ss >/dev/null && ss -ltnH "sport = :$p" | grep -q .; then
        if docker ps --format "{{.Names}} {{.Ports}}" | grep -q "^'"$PROJECT"'-web.*:$p->"; then :; else echo "PORT $p"; fi
      fi
    done
    echo "ARCH $(uname -m)"
    command -v nginx >/dev/null && echo "NGINX"
    true
  ' $ports)" || die "Server check failed"

  grep -q '^MISSING docker' <<<"$out" && die "Docker is not installed on the server. Install it: https://docs.docker.com/engine/install/"
  grep -q '^MISSING compose' <<<"$out" && die "The docker compose plugin is missing on the server (package docker-compose-plugin)."
  grep -q '^NOPERM' <<<"$out" && die "The SSH user cannot run docker. On the server: sudo usermod -aG docker \$USER, then log in again."
  ok "$(grep '^DOCKER' <<<"$out")"
  ok "Architecture: $(grep '^ARCH' <<<"$out" | cut -d' ' -f2)"
  if grep -q '^PORT' <<<"$out"; then
    warn "Port(s) $(grep '^PORT' <<<"$out" | cut -d' ' -f2 | xargs) already in use by something else on the server."
    if [[ -n "$BEHIND_PROXY" ]]; then
      warn "Choose another loopback port: PROXY_PORT=<port> BEHIND_PROXY=1 deploy/deploy.sh $TARGET"
    else
      warn "Caddy needs 80 and 443 for HTTPS. If a web server (e.g. Nginx) already serves other"
      warn "sites there, put Alphameros behind it: BEHIND_PROXY=1 deploy/deploy.sh $TARGET"
    fi
    [[ "$MODE" == "--check" ]] || die "Ports busy."
  else
    ok "Port(s) $(xargs <<<"$ports") free (or already ours)"
  fi
  if [[ -n "$BEHIND_PROXY" ]] && ! grep -q '^NGINX' <<<"$out"; then
    warn "No nginx on the server: whichever proxy you use must forward $DOMAIN to 127.0.0.1:$PROXY_PORT."
  fi

  local host ip_domain ip_server
  host="$(ssh -G "$TARGET" | awk '/^hostname /{print $2}')"
  # getent fails when a name does not resolve: that is a warning below, not an error.
  ip_server="$(getent ahostsv4 "$host" 2>/dev/null | awk 'NR==1{print $1}' || true)"
  ip_domain="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}' || true)"
  if [[ -z "$ip_domain" ]]; then
    warn "$DOMAIN does not resolve yet. Add an A record pointing to ${ip_server:-the server}; HTTPS needs it."
  elif [[ -n "$ip_server" && "$ip_domain" != "$ip_server" ]]; then
    warn "$DOMAIN points to $ip_domain, the server is $ip_server (fine if a proxy such as Cloudflare is in front)."
  else
    ok "$DOMAIN points to the server ($ip_domain)"
  fi
  check_hardening
}

# Read-only checks of the checklist in docs/deploy.md. Warnings only: test
# deploys work without them, real learners need them.
check_hardening() {
  step "Server hardening and backups (docs/deploy.md)"
  local out line
  out="$(remote '
    say() { if eval "$2"; then echo "OK $1"; else echo "WARN $1"; fi; }
    say "automatic security updates (unattended-upgrades)" \
      "dpkg -s unattended-upgrades 2>/dev/null | grep -q \"^Status: install ok installed\""
    say "firewall enabled (ufw or nftables)" \
      "grep -qx \"ENABLED=yes\" /etc/ufw/ufw.conf 2>/dev/null || systemctl is-active --quiet nftables"
    # First match wins in sshd; drop-ins are included before the main file on Debian/Ubuntu.
    sshd_opt() { if out=$(sudo -n /usr/sbin/sshd -T 2>/dev/null); then grep -i "^$1 " <<<"$out" | awk "{print \$2}"; else
      cat /etc/ssh/sshd_config.d/*.conf /etc/ssh/sshd_config 2>/dev/null | grep -iE "^[[:space:]]*$1[[:space:]]" | head -n1 | awk "{print \$2}"; fi; }
    say "SSH password login off (PasswordAuthentication no)" "[ \"\$(sshd_opt passwordauthentication)\" = no ]"
    say "SSH root login off (PermitRootLogin no)" "[ \"\$(sshd_opt permitrootlogin)\" = no ]"
    say "fail2ban running" "systemctl is-active --quiet fail2ban"
    say "restic installed" "command -v restic >/dev/null"
    say "backup settings (/etc/alphameros-backup.env)" "[ -r /etc/alphameros-backup.env ]"
    say "backup cron job (/etc/cron.d/alphameros-backup)" "[ -f /etc/cron.d/alphameros-backup ]"
    last=$(cat "$HOME/'"$REMOTE_DIR"'/last-backup" 2>/dev/null || echo 0)
    age=$(( ($(date -u +%s) - last) / 3600 ))
    if [ "$last" = 0 ]; then echo "WARN no successful backup yet";
    elif [ "$age" -gt 26 ]; then echo "WARN last successful backup ${age}h ago";
    else echo "OK last successful backup ${age}h ago"; fi
  ')" || { warn "Could not run the checks."; return; }
  while IFS= read -r line; do
    case "$line" in
      OK\ *) ok "${line#OK }" ;;
      WARN\ *) warn "${line#WARN }" ;;
    esac
  done <<<"$out"
}

ensure_env() {
  if remote "test -f \"\$HOME/$REMOTE_DIR/.env\"" 2>/dev/null; then
    ok "Server settings found ($REMOTE_DIR/.env)"
    return
  fi
  step "First deploy: settings (stored only on the server, in $REMOTE_DIR/.env)"
  local mailer smtp_url="" mail_from allow_console=false secret
  echo "  Sign-in works with email links. How should the server send them?"
  echo "    1) SMTP (real email, needed before inviting anyone)"
  echo "    2) Test mode: links are written to the server log only (deploy.sh --logs)"
  read -r -p "  Choice [1/2]: " choice
  if [[ "$choice" == "1" ]]; then
    mailer=smtp
    read -r -p "  SMTP URL (e.g. smtps://user:password@smtp.provider.eu:465): " -s smtp_url; echo
    [[ "$smtp_url" == smtp*://* ]] || die "That does not look like an SMTP URL."
    [[ "$smtp_url" != *"'"* ]] || die "The SMTP URL cannot contain a single quote (')."
  else
    mailer=console; allow_console=true
  fi
  read -r -p "  Sender [Alphameros <no-reply@undurable.com>]: " mail_from
  mail_from="${mail_from:-Alphameros <no-reply@undurable.com>}"
  [[ "$mail_from" != *"'"* ]] || die "The sender cannot contain a single quote (')."
  secret="$(openssl rand -base64 32)"
  local site_address="$DOMAIN" http_port=80 trusted=127.0.0.1/32 behind=false
  if [[ -n "$BEHIND_PROXY" ]]; then
    # Plain HTTP on loopback; the server's proxy does HTTPS and sends X-Forwarded-For.
    site_address=":80" http_port="127.0.0.1:$PROXY_PORT" trusted=private_ranges behind=true
  fi

  ssh -o BatchMode=yes "$TARGET" "umask 077; mkdir -p \"\$HOME/$REMOTE_DIR\" && cat > \"\$HOME/$REMOTE_DIR/.env\"" <<ENV
# Alphameros production settings. Written by deploy.sh on $(date -u +%F). Keep private.
SITE_ADDRESS=$site_address
PUBLIC_ORIGIN=https://$DOMAIN
HTTP_PORT=$http_port
BEHIND_PROXY=$behind
TRUSTED_PROXIES=$trusted
BETTER_AUTH_SECRET=$secret
MAILER=$mailer
SMTP_URL='$smtp_url'
MAIL_FROM='$mail_from'
ALLOW_CONSOLE_MAILER=$allow_console
ENV
  ok "Settings written (mode 600). Edit them later on the server: $REMOTE_DIR/.env"
}

upload() {
  local sha="$1"
  step "Uploading $sha"
  remote "mkdir -p \"\$HOME/$REMOTE_DIR/releases/$sha\""
  git archive --format=tar "$sha" | ssh -o BatchMode=yes "$TARGET" "tar -x -C \"\$HOME/$REMOTE_DIR/releases/$sha\""
  remote "cd \"\$HOME/$REMOTE_DIR\" && ln -sfn \"releases/$sha\" current.new && mv -T current.new current"
  ok "Release $sha is current"
}

start() {
  step "Building and starting (first build takes a few minutes)"
  remote "set -e; cd \"\$HOME/$REMOTE_DIR/current\"; $compose_cmd up -d --build --remove-orphans"
  step "Waiting for the API"
  local healthy=false
  for _ in $(seq 1 40); do
    if remote "cd \"\$HOME/$REMOTE_DIR/current\"; $compose_cmd exec -T api wget -qO- http://127.0.0.1:8787/api/health" 2>/dev/null | grep -q '"ok"'; then
      healthy=true
      break
    fi
    sleep 3
  done
  if [[ "$healthy" == true ]]; then
    ok "API healthy"
  else
    remote "cd \"\$HOME/$REMOTE_DIR/current\"; $compose_cmd logs --tail=40 api" || true
    die "The API did not become healthy in 2 minutes (log above). Previous release: deploy.sh $TARGET --rollback"
  fi
  remote "cd \"\$HOME/$REMOTE_DIR/current\"; $compose_cmd ps"
  if curl -fsS --max-time 15 "https://$DOMAIN/api/health" >/dev/null 2>&1; then
    ok "Live at https://$DOMAIN"
  elif [[ -n "$BEHIND_PROXY" ]]; then
    warn "https://$DOMAIN is not reachable yet. Alphameros runs on the server at 127.0.0.1:$PROXY_PORT;"
    warn "configure the reverse proxy for $DOMAIN (deploy/nginx/alphameros.conf, docs/deploy.md)."
  else
    warn "https://$DOMAIN is not reachable yet. If DNS was just set, Caddy retries the certificate; check: deploy.sh $TARGET --logs"
  fi
}

prune() {
  remote "cd \"\$HOME/$REMOTE_DIR/releases\" && ls -1t | tail -n +$((KEEP_RELEASES + 1)) | xargs -r rm -rf; docker image prune -f >/dev/null"
}

case "$MODE" in
  --check)
    check_server
    ;;
  --logs)
    ssh -t "$TARGET" "cd \"\$HOME/$REMOTE_DIR/current\" && $compose_cmd logs -f --tail=100 api web"
    ;;
  --rollback)
    check_server
    prev="$(remote "cd \"\$HOME/$REMOTE_DIR\"; cur=\$(basename \"\$(readlink current)\"); ls -1t releases | grep -vx \"\$cur\" | head -n1")"
    [[ -n "$prev" ]] || die "No previous release on the server."
    remote "cd \"\$HOME/$REMOTE_DIR\" && ln -sfn \"releases/$prev\" current.new && mv -T current.new current"
    ok "Switched back to $prev"
    start
    ;;
  deploy)
    [[ -z "$(git status --porcelain)" ]] || die "Uncommitted changes. Commit first: deploys are always an exact commit."
    sha="$(git rev-parse --short=12 HEAD)"
    echo "Deploying $(git log -1 --format='%h %s') to $TARGET ($DOMAIN)"
    check_server
    ensure_env
    upload "$sha"
    start
    prune
    printf '\nDone. Rollback: deploy/deploy.sh %s --rollback\n' "$TARGET"
    ;;
esac
