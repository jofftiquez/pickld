#!/usr/bin/env bash
# Read-only look at the waitlist code sends in a deployed environment, for debugging (Actions → logs → Run
# workflow): whether the database functions exist, code and founder counts, and Resend's recent emails and domain
# status. Changes nothing. The repo and its Actions logs are public, so only counts come from the database, and
# email addresses and codes (invite and sign-in) are redacted from Resend's list.
#   scripts/deploy/logs.sh production 24 [username]
# With a username, it also runs the Comments screen's reads as that user (comments-check.sql) and prints counts
# or the errors they hit.
# shellcheck source=scripts/deploy/lib.sh
source "$(dirname "$0")/lib.sh"
env="$(target_env "${1:-}")"
hours="${2:-24}"
username="${3:-}"
require SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF
[[ "$hours" =~ ^[0-9]+$ ]] && ((hours >= 1 && hours <= 168)) || { echo "hours: 1 to 168" >&2; exit 2; }
[[ -z "$username" || "$username" =~ ^[a-z0-9_.]{1,30}$ ]] || { echo "username: lowercase letters, digits, _ and ." >&2; exit 2; }

redact() { sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/<email>/g; s/\b[A-Z0-9]{6}\b/<code>/g'; }

echo "== $env: waitlist codes, last $hours hours (counts)"
run_sql "select
  to_regprocedure('public.waitlist_release_to(text[])') is not null as release_to_exists,
  (select count(*) from waitlist where invite_code is not null and invited_at is null)::int as given_not_emailed,
  (select count(*) from waitlist where invited_at > now() - interval '$hours hours')::int as emailed_recently,
  (select count(*) from audit_log where action = 'waitlist_codes_sent'
     and created_at > now() - interval '$hours hours')::int as sent_audit_rows,
  (select count(*) from auth.users u where u.raw_app_meta_data ->> 'role' = 'moderator'
     and u.raw_app_meta_data ->> 'founder' = 'true')::int as founders,
  (select count(*) from auth.users u join profiles p on p.id = u.id
     where u.raw_app_meta_data ->> 'role' = 'moderator' and u.raw_app_meta_data ->> 'founder' = 'true')::int
     as founders_with_profile" | jq -c '.[0]'

if [[ -n "$username" ]]; then
  echo "== $env: Comments screen reads as @$username (counts or errors)"
  check="$(run_sql "$(sed "s/__USERNAME__/$username/" "$ROOT/scripts/deploy/comments-check.sql")" | jq -c '.[0].check')"
  jq -c 'del(._ids)' <<<"$check" | redact

  # The same requests the app sends, through the project's REST API, so schema cache, embeds and response
  # shapes are tested too. The service role key skips RLS (the reads above cover that); only the status, the
  # error code and message, the row count and the first row's value types are printed.
  echo "== $env: the Comments screen's REST requests (status, error or row count and value types)"
  service="$(supabase_api GET "/projects/$SUPABASE_PROJECT_REF/api-keys?reveal=true" |
    jq -r '[.[] | select(.name == "service_role" or .type == "secret")] | .[0].api_key // empty')"
  mask "$service"
  id() { jq -r "._ids.$1 // empty" <<<"$check"; }
  probe() {
    local name="$1" method="$2" path="$3" body="${4:-}" res code
    res="$(curl -sS -X "$method" "$(project_url)/rest/v1/$path" -H "apikey: $service" -H "Authorization: Bearer $service" \
      -H 'content-type: application/json' ${body:+--data "$body"} -w '\n%{http_code}')"
    code="${res##*$'\n'}"
    printf '%s  %s  ' "$name" "$code"
    jq -c 'if type == "array" then {rows: length, types: (.[0] // {} | with_entries(.value |= (if type == "object"
      then with_entries(.value |= type) else type end)))} else {code, message, details, hint} end' <<<"${res%$'\n'*}" | redact
  }
  tm="$(id thread_moment)"
  if [[ -n "$tm" ]]; then on_moment="eq.$tm"; else on_moment="is.null"; fi
  probe comments GET "comments?select=id,jar_id,user_id,parent_id,body,is_hidden,created_at,author:profiles(display_name,username,avatar_path)&jar_id=eq.$(id thread_jar)&moment_id=$on_moment&order=created_at.asc"
  if [[ -n "$tm" ]]; then
    probe moment GET "moments?select=id,jar_id,user_id,slot,caption,comment_count,captured_at,added_at,edits,author:profiles!moments_user_id_fkey(display_name,avatar_path)&id=eq.$tm&status=eq.live"
  fi
  probe jar GET "jars?select=id,user_id,local_date,tz,moment_count,visible_count,like_count,comment_count,resolved_cover_id,line&id=eq.$(id thread_jar)"
  probe jar_moments GET "moments?select=id,slot,status,visibility,is_backfilled,caption,captured_at,added_at,edits,like_count,comment_count&jar_id=eq.$(id thread_jar)&status=eq.live"
  probe author GET "profiles?select=username,display_name,lid_color,avatar_path,public_member_number&id=eq.$(id me)"
  probe reactions GET "reactions?select=target,target_id&user_id=eq.$(id me)&limit=1"
  probe moment_jar POST "rpc/moment_jar" "{\"p_jar\":\"$(id thread_jar)\"}"
fi

echo "== Resend: latest emails"
if [[ -z "${RESEND_API_KEY:-}" ]]; then
  echo "no RESEND_API_KEY"
  exit 0
fi
curl -sS "https://api.resend.com/emails?limit=20" -H "Authorization: Bearer $RESEND_API_KEY" |
  jq -r 'if .data then .data[] | "\(.created_at)  \(.last_event // "?")  \(.subject)" else "Resend: \(.name // "") \(.message // .)" end' |
  redact
echo "== Resend: domains"
curl -sS "https://api.resend.com/domains" -H "Authorization: Bearer $RESEND_API_KEY" |
  jq -r 'if .data then .data[] | "\(.name)  \(.status)" else "Resend: \(.name // "") \(.message // .)" end'
