#!/usr/bin/env bash
# Read-only look at an Edge Function in a deployed environment, for debugging (Actions → logs → Run workflow):
# its requests and console output from the last N hours, Postgres errors, and for waitlist-send also Resend's
# recent emails and the waitlist code counts. Changes nothing. The repo and its Actions logs are public, so
# email addresses and invite codes are redacted, and only counts come from the database.
#   scripts/deploy/logs.sh production waitlist-send 24
# shellcheck source=scripts/deploy/lib.sh
source "$(dirname "$0")/lib.sh"
env="$(target_env "${1:-}")"
fn="${2:-waitlist-send}"
hours="${3:-24}"
require SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF
[[ "$fn" =~ ^[a-z0-9-]+$ ]] || { echo "bad function name: $fn" >&2; exit 2; }
[[ "$hours" =~ ^[0-9]+$ ]] && ((hours >= 1 && hours <= 24)) || { echo "hours: 1 to 24" >&2; exit 2; }

redact() { sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/<email>/g; s#/i/[A-Z0-9]{6}#/i/<code>#g'; }

start="$(date -u -d "-$hours hours" +%Y-%m-%dT%H:%M:%SZ)"
end="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
logs() { # SQL over the project's log tables
  curl -fsS -G "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/analytics/endpoints/logs.all" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
    --data-urlencode "sql=$1" --data-urlencode "iso_timestamp_start=$start" --data-urlencode "iso_timestamp_end=$end" ||
    echo '{"error": "log query failed"}'
}

echo "== $env: fn:$fn requests since $start"
logs "select timestamp, request.method, response.status_code, m.execution_time_ms
  from function_edge_logs cross join unnest(metadata) as m cross join unnest(m.response) as response
  cross join unnest(m.request) as request
  where request.url like '%/functions/v1/$fn%' order by timestamp desc limit 50" |
  jq -r 'if .error then "error: \(.error | tostring | .[0:300])" else .result // [] | .[] | "\(.timestamp / 1000000 | todate)  \(.method)  \(.status_code)  \(.execution_time_ms)ms" end' | redact

echo "== fn:$fn console output"
fid="$(supabase_api GET "/projects/$SUPABASE_PROJECT_REF/functions" | jq -r --arg s "$fn" '.[] | select(.slug == $s) | .id')"
logs "select timestamp, metadata.level, event_message from function_logs cross join unnest(metadata) as metadata
  where metadata.function_id = '$fid' and metadata.event_type = 'Log' order by timestamp desc limit 50" |
  jq -r 'if .error then "error: \(.error | tostring | .[0:300])" else .result // [] | .[] | "\(.timestamp / 1000000 | todate)  \(.level)  \(.event_message | .[0:400])" end' | redact

echo "== Postgres errors"
logs "select timestamp, parsed.error_severity, event_message from postgres_logs cross join unnest(metadata) as m
  cross join unnest(m.parsed) as parsed where parsed.error_severity in ('ERROR', 'FATAL')
  order by timestamp desc limit 30" |
  jq -r 'if .error then "error: \(.error | tostring | .[0:300])" else .result // [] | .[] | "\(.timestamp / 1000000 | todate)  \(.error_severity)  \(.event_message | .[0:300])" end' | redact

[[ "$fn" == waitlist-send ]] || exit 0

echo "== waitlist codes (counts)"
run_sql "select
  to_regprocedure('public.waitlist_release_to(text[])') is not null as release_to_exists,
  (select count(*) from waitlist where invite_code is not null and invited_at is null)::int as given_not_emailed,
  (select count(*) from waitlist where invited_at > now() - interval '$hours hours')::int as emailed_recently,
  (select count(*) from audit_log where action = 'waitlist_codes_sent'
     and created_at > now() - interval '$hours hours')::int as sent_audit_rows,
  (select count(*) from auth.users u join profiles p on p.id = u.id
     where u.raw_app_meta_data ->> 'role' = 'moderator' and u.raw_app_meta_data ->> 'founder' = 'true')::int
     as founders_with_profile" | jq -c '.[0]'

echo "== Resend: latest emails"
if [[ -z "${RESEND_API_KEY:-}" ]]; then
  echo "no RESEND_API_KEY"
else
  curl -sS "https://api.resend.com/emails?limit=20" -H "Authorization: Bearer $RESEND_API_KEY" |
    jq -r 'if .data then .data[] | "\(.created_at)  \(.last_event // "?")  \(.from)  \(.subject)" else "Resend: \(.name // "") \(.message // .)" end' |
    redact
  echo "== Resend: domains"
  curl -sS "https://api.resend.com/domains" -H "Authorization: Bearer $RESEND_API_KEY" |
    jq -r 'if .data then .data[] | "\(.name)  \(.status)  \(.region)" else "Resend: \(.name // "") \(.message // .)" end'
fi
