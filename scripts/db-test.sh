#!/usr/bin/env bash
# Runs all migrations + SQL tests on a throwaway local PostgreSQL cluster.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
TMP="$(mktemp -d)"
PORT="${PGPORT_TEST:-55432}"
cleanup() { "$PGBIN/pg_ctl" -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
if [ "$(id -u)" = "0" ]; then RUN="runuser -u postgres --"; chown postgres "$TMP"; else RUN=""; fi
# UTF-8 like Supabase: Azerbaijani folding (translate/lower) is byte-wrong under SQL_ASCII.
$RUN "$PGBIN/initdb" -D "$TMP/data" -A trust -U postgres -E UTF8 --locale=C.UTF-8 >/dev/null
$RUN "$PGBIN/pg_ctl" -D "$TMP/data" -o "-p $PORT -k $TMP -c listen_addresses=''" -l "$TMP/log" start >/dev/null
PSQL=(psql -h "$TMP" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate: $(basename "$f")"
  "${PSQL[@]}" -f "$f" >/dev/null
done
# Rehearse an upgrade with incomplete migration history. The original baseline is never replayed.
"${PSQL[@]}" -f "$ROOT/supabase/owner/preflight.sql" >/dev/null
for f in "$ROOT"/supabase/migrations/202612150000{09,1[0-9],2[0-9]}_*.sql; do
  echo "reapply: $(basename "$f")"
  "${PSQL[@]}" -f "$f" >/dev/null
done
status=0
for t in "$ROOT"/supabase/tests/[1-9]*.sql; do
  [ -e "$t" ] || continue
  echo "test: $(basename "$t")"
  if ! "${PSQL[@]}" -f "$t" >/dev/null 2>"$TMP/err"; then status=1; fi
  grep -E "PASS|FAIL|ERROR|CONTEXT" "$TMP/err" | sed "s/^psql:[^ ]* //" || true
done
if [ "$status" -eq 0 ]; then
  echo "test: curriculum refresh (throwaway database only)"
  "${PSQL[@]}" -f "$ROOT/docs/catalog_refresh_20261216.sql" -f "$ROOT/docs/academy_lessons_20261216.sql" -f "$ROOT/docs/academy_lessons_20261216.sql" -f "$ROOT/docs/daily_plan_refresh_20261216.sql" -f "$ROOT/docs/curriculum_check_20261216.sql" >/dev/null
fi
exit $status
