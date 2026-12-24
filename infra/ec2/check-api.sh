#!/usr/bin/env bash
set -eu

base_url=${1:?Expected API base URL}
check_status() {
  local expected=$1 path=$2 status
  shift 2
  status=$(curl --silent --show-error --max-time 10 --output /dev/null \
    --write-out '%{http_code}' "$@" "${base_url}${path}") || return 1
  if [[ "$status" != "$expected" ]]; then
    echo "$path returned HTTP $status (expected $expected)" >&2
    return 1
  fi
}

# An unknown token exercises the database lookup without creating a session.
check_status 401 /auth/refresh -H 'Content-Type: application/json' \
  --data '{"refreshToken":"deployment-check-invalid"}'
check_status 200 '/assets/browse?pageSize=1'
