#!/usr/bin/env bash
# Nightly encrypted backup of the Alphameros database, run ON THE SERVER by cron.
#
#   deploy/backup.sh           take a snapshot, upload it, apply retention
#   deploy/backup.sh --init    create the restic repository (once)
#
# How: the API container writes a consistent copy of the SQLite database
# (VACUUM INTO, safe while the app runs) and checks it; the copy is streamed
# into restic, which encrypts it and sends it off the server (Cloudflare R2 or
# any restic backend). Retention: 7 daily, 4 weekly, 6 monthly snapshots.
# Nothing is written unencrypted on the host.
#
# Settings: /etc/alphameros-backup.env (mode 600, owned by the cron user),
# or the file named by $BACKUP_ENV:
#   RESTIC_REPOSITORY=s3:https://<account-id>.r2.cloudflarestorage.com/alphameros-backups
#   RESTIC_PASSWORD=<long random password, ALSO kept off the server>
#   AWS_ACCESS_KEY_ID=<R2 token access key, read/write on that bucket only>
#   AWS_SECRET_ACCESS_KEY=<R2 token secret>
#   HEALTHCHECK_URL=<optional: pinged on success, /fail appended on failure>
#
# Cron (/etc/cron.d/alphameros-backup), as the deploy user:
#   30 3 * * * <user> $HOME/alphameros/current/deploy/backup.sh >> $HOME/alphameros/backup.log 2>&1
# Restore and drills: deploy/restore.sh. Full procedure: docs/deploy.md.
set -euo pipefail

PROJECT="${PROJECT:-alphameros}"
BACKUP_ENV="${BACKUP_ENV:-/etc/alphameros-backup.env}"
STATE_FILE="${STATE_FILE:-$HOME/alphameros/last-backup}"
SNAPSHOT_IN_CONTAINER="/tmp/alphameros-snapshot.db"

log() { printf '[%s] %s\n' "$(date -Iseconds)" "$*"; }

[[ -r "$BACKUP_ENV" ]] || { log "ERROR: $BACKUP_ENV not found or not readable."; exit 1; }
set -a
# shellcheck disable=SC1090
source "$BACKUP_ENV"
set +a
: "${RESTIC_REPOSITORY:?missing in $BACKUP_ENV}" "${RESTIC_PASSWORD:?missing in $BACKUP_ENV}"
command -v restic >/dev/null || { log "ERROR: restic is not installed (apt install restic)."; exit 1; }

ping_healthcheck() {
  [[ -n "${HEALTHCHECK_URL:-}" ]] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null "$HEALTHCHECK_URL$1" || log "warning: healthcheck ping failed"
}

if [[ "${1:-}" == "--init" ]]; then
  restic init
  log "Repository created. Store RESTIC_PASSWORD in your password manager now: without it the backups cannot be read."
  exit 0
fi
[[ $# -eq 0 ]] || { sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }

api="$(docker ps -q --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.service=api")"
cleanup() { [[ -n "$api" ]] && docker exec "$api" rm -f "$SNAPSHOT_IN_CONTAINER" 2>/dev/null || true; }
fail() { log "ERROR: $*"; cleanup; ping_healthcheck /fail; exit 1; }
trap 'fail "unexpected error on line $LINENO"' ERR

[[ -n "$api" ]] || fail "the API container of project '$PROJECT' is not running."

log "Snapshot"
docker exec "$api" node api/db/snapshot.ts "$SNAPSHOT_IN_CONTAINER" || fail "snapshot failed or did not pass the check."

log "Upload to $(sed -E 's#(//[^/]*).*#\1/…#' <<<"$RESTIC_REPOSITORY")"
docker exec "$api" cat "$SNAPSHOT_IN_CONTAINER" |
  restic backup --quiet --host "$PROJECT" --tag sqlite --stdin --stdin-filename alphameros.db
cleanup

log "Retention"
restic forget --quiet --host "$PROJECT" --tag sqlite \
  --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune

# Once a week, read back a sample of the stored data to catch silent corruption.
if [[ "$(date +%u)" == 7 ]]; then
  log "Weekly repository check"
  restic check --read-data-subset=10%
fi

mkdir -p "$(dirname "$STATE_FILE")"
date -u +%s >"$STATE_FILE"
trap - ERR
ping_healthcheck ""
log "Backup done."
