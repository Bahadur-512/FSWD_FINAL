#!/bin/sh
set -eu
psql -U evidence -d evidence -v ON_ERROR_STOP=1 <<'SQL'
BEGIN;
SELECT pg_advisory_xact_lock(hashtext('hearing'));
SELECT pg_sleep(3);
COMMIT;
SQL
