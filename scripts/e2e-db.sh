#!/usr/bin/env bash
# Throwaway MySQL for the end-to-end suite and the screenshot script.
#
#   scripts/e2e-db.sh up     start the container if needed, then recreate the
#                            e2e database, migrate it, sync the catalogues and seed it
#   scripts/e2e-db.sh down   remove the container (and its data)
#
# It never touches the app's database: its own container, its own port (33100,
# bound to 127.0.0.1) and a database whose name must end in _e2e.
set -euo pipefail

CONTAINER=dmuster-e2e-db
PORT=33100
DB=dmuster_e2e
ROOT_PASSWORD=e2e
export DATABASE_URL="mysql://root:${ROOT_PASSWORD}@127.0.0.1:${PORT}/${DB}"

cd "$(dirname "$0")/.."

mysql_exec() {
  docker exec "$CONTAINER" mysql -uroot -p"$ROOT_PASSWORD" -e "$1" 2>/dev/null
}

up() {
  if ! docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo "[E2E-DB] Starting $CONTAINER on 127.0.0.1:$PORT..."
    docker run -d --rm --name "$CONTAINER" \
      -e MYSQL_ROOT_PASSWORD="$ROOT_PASSWORD" \
      -p "127.0.0.1:${PORT}:3306" mysql:8.4 >/dev/null
  fi

  echo "[E2E-DB] Waiting for MySQL..."
  for _ in $(seq 1 60); do
    if mysql_exec "SELECT 1" >/dev/null; then break; fi
    sleep 2
  done
  mysql_exec "SELECT 1" >/dev/null || { echo "[E2E-DB] MySQL did not come up" >&2; exit 1; }

  echo "[E2E-DB] Recreating $DB..."
  mysql_exec "DROP DATABASE IF EXISTS $DB; CREATE DATABASE $DB;"

  npx prisma migrate deploy >/dev/null
  npm run --silent catalog:sync >/dev/null
  npx tsx e2e/seed.ts
}

down() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
  echo "[E2E-DB] Removed $CONTAINER."
}

case "${1:-}" in
  up) up ;;
  down) down ;;
  *) echo "Usage: $0 up|down" >&2; exit 2 ;;
esac
