#!/bin/bash
set -e

# The postgres image ships with "host all all all scram-sha-256", but startup
# scripts that rewrite pg_hba.conf can drop it. Re-add an explicit rule so
# services connecting from the Docker bridge (or the host) can authenticate.
HBA_FILE="$(psql -tAc 'SHOW hba_file')"

if ! grep -qE '^host\s+all\s+all\s+0\.0\.0\.0/0' "$HBA_FILE"; then
  echo 'host all all 0.0.0.0/0 scram-sha-256' >> "$HBA_FILE"
  psql -c 'SELECT pg_reload_conf()' > /dev/null
  echo "Added 0.0.0.0/0 host rule to pg_hba.conf"
fi
