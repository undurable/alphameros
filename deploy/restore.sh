#!/usr/bin/env bash
# Restore the Alphameros database from a restic backup, run ON THE SERVER.
#
#   deploy/restore.sh --list              list the snapshots
#   deploy/restore.sh --drill [id]        restore to a temporary file and check it;
#                                         the live database is not touched
#   deploy/restore.sh [id]                replace the live database (asks to confirm)
#
# id defaults to "latest". Settings: the same file as backup.sh
# (/etc/alphameros-backup.env or $BACKUP_ENV). Off the server, any machine with
# restic and those settings can run --list, or fetch the file directly:
#   restic dump latest alphameros.db > alphameros.db
#
# A real restore: checks the backup, stops the API, keeps the current database
# in the volume (pre-restore-<time>/), puts the backup in place, removes stale
# WAL files, starts the API and waits until it is healthy.
set -euo pipefail

PROJECT="${PROJECT:-alphameros}"
BACKUP_ENV="${BACKUP_ENV:-/etc/alphameros-backup.env}"

die() { printf '\n✗ %s\n' "$*" >&2; exit 1; }
ok() { printf '  ✓ %s\n' "$*"; }
usage() { sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }

[[ -r "$BACKUP_ENV" ]] || die "$BACKUP_ENV not found or not readable."
set -a
# shellcheck disable=SC1090
source "$BACKUP_ENV"
set +a
command -v restic >/dev/null || die "restic is not installed (apt install restic)."

mode=restore
case "${1:-}" in
  --list) restic snapshots --host "$PROJECT" --tag sqlite; exit 0 ;;
  --drill) mode=drill; shift ;;
  -*) usage ;;
esac
snapshot="${1:-latest}"
[[ $# -le 1 ]] || usage

api="$(docker ps -aq --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.service=api" | head -n1)"
[[ -n "$api" ]] || die "No API container for project '$PROJECT'. Deploy first (deploy.sh), then restore."
image="$(docker inspect -f '{{.Config.Image}}' "$api")"
volume="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Name}}{{end}}{{end}}' "$api")"
[[ -n "$volume" ]] || die "The API container has no /data volume."

work="$(mktemp -d)"
chmod 700 "$work"
trap 'rm -rf "$work"' EXIT

printf '▸ Fetching snapshot %s\n' "$snapshot"
restic dump --host "$PROJECT" --tag sqlite "$snapshot" alphameros.db >"$work/alphameros.db"
ok "$(du -h "$work/alphameros.db" | cut -f1) downloaded"

printf '▸ Checking it\n'
chmod 600 "$work/alphameros.db"
report="$(docker run --rm --network none --user "$(id -u):$(id -g)" -v "$work:/restore:ro" --entrypoint node "$image" \
  api/db/snapshot.ts --check /restore/alphameros.db)" || die "The backup failed the check: $report"
ok "$report"

if [[ "$mode" == drill ]]; then
  ok "Drill passed; the live database was not touched. Note the date in docs/deploy.md."
  exit 0
fi

printf '\nThis replaces the live database with snapshot %s.\n' "$snapshot"
printf 'Everything learners did since that backup is lost (the current file is kept in the volume).\n'
if [[ "${CONFIRM:-}" != restore ]]; then
  read -r -p "Type 'restore' to continue: " answer
  [[ "$answer" == restore ]] || die "Cancelled."
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
printf '▸ Stopping the API\n'
docker stop "$api" >/dev/null
ok "stopped"

printf '▸ Replacing the database\n'
docker run --rm --network none --user root -v "$volume:/data" -v "$work:/restore:ro" --entrypoint sh "$image" -c "
  set -e
  mkdir -p /data/pre-restore-$stamp
  cp -a /data/alphameros.db* /data/pre-restore-$stamp/ 2>/dev/null || true
  rm -f /data/alphameros.db /data/alphameros.db-wal /data/alphameros.db-shm
  cp /restore/alphameros.db /data/alphameros.db
  chown node:node /data/alphameros.db
  chown -R node:node /data/pre-restore-$stamp
  chmod 644 /data/alphameros.db
"
ok "in place; previous files in the volume under pre-restore-$stamp/"

printf '▸ Starting the API\n'
docker start "$api" >/dev/null
for _ in $(seq 1 40); do
  status="$(docker inspect -f '{{.State.Health.Status}}' "$api")"
  [[ "$status" == healthy ]] && { ok "API healthy"; exit 0; }
  sleep 3
done
docker logs --tail 40 "$api" >&2
die "The API did not become healthy in 2 minutes (log above). The previous database is in pre-restore-$stamp/."
