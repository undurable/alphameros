#!/usr/bin/env bash
# Deploy Alphameros to a Linux server over SSH, from your machine.
#
#   deploy/deploy.sh user@server            deploy the current commit
#   deploy/deploy.sh user@server --check    only check the server, change nothing
#   deploy/deploy.sh user@server --rollback go back to the previous release
#   deploy/deploy.sh user@server --logs     follow the API log (sign-in links in test mode)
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
PROJECT="alphameros"
KEEP_RELEASES=5

die() { printf '\n✗ %s\n' "$*" >&2; exit 1; }
step() { printf '\n▸ %s\n' "$*"; }
ok() { printf '  ✓ %s\n' "$*"; }
warn() { printf '  ! %s\n' "$*"; }

usage() { sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 1; }

[[ $# -ge 1 ]] || usage
TARGET="$1"
MODE="${2:-deploy}"
case "$MODE" in deploy | --check | --rollback | --logs) ;; *) usage ;; esac
[[ "$TARGET" != -* ]] || usage

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"

# Run a script on the server. Extra args become $1, $2… there.
remote() { local script="$1"; shift; ssh -o BatchMode=yes "$TARGET" bash -s -- "$@" <<<"$script"; }

compose_cmd="docker compose -p $PROJECT --env-file \"\$HOME/$REMOTE_DIR/.env\" -f docker-compose.yml -f deploy/docker-compose.prod.yml"

check_server() {
  step "Checking $TARGET"
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$TARGET" true 2>/dev/null ||
    die "Cannot SSH to $TARGET without a password. Set up key login first: ssh-copy-id $TARGET"
  ok "SSH works"

  local out
  out="$(remote '
    set -e
    command -v docker >/dev/null || { echo "MISSING docker"; exit 0; }
    docker compose version >/dev/null 2>&1 || { echo "MISSING compose"; exit 0; }
    docker info >/dev/null 2>&1 || { echo "NOPERM"; exit 0; }
    echo "DOCKER $(docker --version | cut -d" " -f3 | tr -d ,) COMPOSE $(docker compose version --short)"
    for p in 80 443; do
      if command -v ss >/dev/null && ss -ltnH "sport = :$p" | grep -q .; then
        if docker ps --format "{{.Names}} {{.Ports}}" | grep -q "^'"$PROJECT"'-web.*:$p->"; then :; else echo "PORT $p"; fi
      fi
    done
    echo "ARCH $(uname -m)"
  ')" || die "Server check failed"

  grep -q '^MISSING docker' <<<"$out" && die "Docker is not installed on the server. Install it: https://docs.docker.com/engine/install/"
  grep -q '^MISSING compose' <<<"$out" && die "The docker compose plugin is missing on the server (package docker-compose-plugin)."
  grep -q '^NOPERM' <<<"$out" && die "The SSH user cannot run docker. On the server: sudo usermod -aG docker \$USER, then log in again."
  ok "$(grep '^DOCKER' <<<"$out")"
  ok "Architecture: $(grep '^ARCH' <<<"$out" | cut -d' ' -f2)"
  if grep -q '^PORT' <<<"$out"; then
    warn "Port(s) $(grep '^PORT' <<<"$out" | cut -d' ' -f2 | xargs) already in use by something else on the server."
    warn "Caddy needs 80 and 443 for HTTPS. Stop that service, or put Alphameros behind it."
    [[ "$MODE" == "--check" ]] || die "Ports busy."
  else
    ok "Ports 80 and 443 are free (or already ours)"
  fi

  local host ip_domain ip_server
  host="$(ssh -G "$TARGET" | awk '/^hostname /{print $2}')"
  ip_server="$(getent ahostsv4 "$host" 2>/dev/null | awk 'NR==1{print $1}')"
  ip_domain="$(getent ahostsv4 "$DOMAIN" 2>/dev/null | awk 'NR==1{print $1}')"
  if [[ -z "$ip_domain" ]]; then
    warn "$DOMAIN does not resolve yet. Add an A record pointing to ${ip_server:-the server}; HTTPS needs it."
  elif [[ -n "$ip_server" && "$ip_domain" != "$ip_server" ]]; then
    warn "$DOMAIN points to $ip_domain, the server is $ip_server (fine if a proxy such as Cloudflare is in front)."
  else
    ok "$DOMAIN points to the server ($ip_domain)"
  fi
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

  ssh -o BatchMode=yes "$TARGET" "umask 077; mkdir -p \"\$HOME/$REMOTE_DIR\" && cat > \"\$HOME/$REMOTE_DIR/.env\"" <<ENV
# Alphameros production settings. Written by deploy.sh on $(date -u +%F). Keep private.
SITE_ADDRESS=$DOMAIN
PUBLIC_ORIGIN=https://$DOMAIN
HTTP_PORT=80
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
