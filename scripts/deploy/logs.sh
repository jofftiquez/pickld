#!/usr/bin/env bash
# Read-only look at the waitlist code sends in a deployed environment, for debugging (Actions → logs → Run
# workflow): whether the database functions exist, code and founder counts, and Resend's recent emails and domain
# status. Changes nothing. The repo and its Actions logs are public, so only counts come from the database, and
# email addresses and codes (invite and sign-in) are redacted from Resend's list.
#   scripts/deploy/logs.sh production 24 [username]
# With a username, it also runs the Comments screen's reads (comments-check.sql) and Discover's and the Other
# profile's reads (people-check.sql) as that user and prints counts or the errors they hit. The photo checks section (fn:moderate) prints its secrets by name, moment and
# moderation counts (also for the username), the function's response statuses and redacted errors, and one free
# OpenAI moderation call with a synthetic image.
# shellcheck source=scripts/deploy/lib.sh
source "$(dirname "$0")/lib.sh"
env="$(target_env "${1:-}")"
hours="${2:-24}"
username="${3:-}"
require SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF
[[ "$hours" =~ ^[0-9]+$ ]] && ((hours >= 1 && hours <= 168)) || { echo "hours: 1 to 168" >&2; exit 2; }
[[ -z "$username" || "$username" =~ ^[a-z0-9_.]{1,30}$ ]] || { echo "username: lowercase letters, digits, _ and ." >&2; exit 2; }

redact() { sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/<email>/g; s/\b[A-Z0-9]{6}\b/<code>/g; s#https?://[^ "]+#<url>#g'; }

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
      then with_entries(.value |= type) else type end)))} elif type == "object" then {code, message, details, hint}
      else {value: type} end' <<<"${res%$'\n'*}" | redact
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

  echo "== $env: Discover and Other profile reads as @$username (counts or errors; authors numbered, not named)"
  people="$(run_sql "$(sed "s/__USERNAME__/$username/" "$ROOT/scripts/deploy/people-check.sql")" | jq -c '.[0].check')"
  jq -c 'del(._ids)' <<<"$people" | redact
  a1="$(jq -r '._ids.author_1 // empty' <<<"$people")"
  if [[ -n "$a1" ]]; then
    echo "== $env: the Other profile's REST requests for author_1 (status, error or row count and value types)"
    probe profile GET "profiles?select=id,username,display_name,bio,lid_color,reader_count,author_count,jar_count,is_private,public_member_number&id=eq.$a1"
    probe profile_jars GET "jars?select=id,user_id,local_date,tz,moment_count,visible_count,like_count,comment_count,resolved_cover_id&user_id=eq.$a1&moment_count=gt.0&order=local_date.desc&limit=30"
    probe follow_requests GET "follow_requests?select=author_id&author_id=eq.$a1&limit=1"
    probe needs_reader_approval POST "rpc/needs_reader_approval" "{\"p_id\":\"$a1\"}"
    probe together GET "together_moments?select=moment_id&user_id=eq.$a1&status=eq.approved&limit=1"
  fi
fi

echo "== $env: photo checks (fn:moderate)"
secret_names="$(supabase_secret_names)"
for name in OPENAI_API_KEY MODERATION_CLOSED_BETA OPENAI_VISION_MODEL APP_ENV CSAM_MATCHER S3_BUCKET; do
  echo "fn secret $name: $(grep -qx "$name" <<<"$secret_names" && echo set || echo 'not set')"
done
fid="$(supabase_api GET "/projects/$SUPABASE_PROJECT_REF/functions" |
  jq -r '.[] | select(.slug == "moderate") | "\(.id) \(.status) v\(.version) \(.updated_at / 1000 | floor | todate)"')"
echo "fn:moderate: ${fid#* }"
fid="${fid%% *}"

# Counts only. An approved photo leaves no trace in the database (moderation_apply() keeps scores only on queued
# or removed items), so whether OpenAI ran shows in the function's responses below, not here.
owner="(select id from public.profiles where username = '$username')"
mod_counts() { # $1: condition on m.user_id, $2: on c.user_id
  run_sql "select json_build_object(
    'moments_added_by_status', (select coalesce(json_object_agg(status, n), '{}') from (select status, count(*) n
       from public.moments m where $1 and added_at > now() - interval '$hours hours' group by status) s),
    'checking_now', (select count(*) from public.moments m where $1 and status = 'checking'),
    'checking_over_10_min', (select count(*) from public.moments m where $1 and status = 'checking'
       and added_at < now() - interval '10 minutes'),
    'edits_waiting_over_10_min', (select count(*) from public.moments m where $1
       and pending_since < now() - interval '10 minutes'),
    'auto_check_items', (select coalesce(json_object_agg(k, n), '{}') from (select concat(i.scores ->> 'provider', ' ',
       i.status) k, count(*) n from public.moderation_items i join public.moments m on m.id = i.moment_id
       where $1 and i.source = 'auto_check' and i.created_at > now() - interval '$hours hours' group by 1) s),
    'auto_check_items_all_time', (select count(*) from public.moderation_items i join public.moments m
       on m.id = i.moment_id where $1 and i.source = 'auto_check'),
    'comments_hidden_over_10_min', (select count(*) from public.comments c where $2 and c.is_hidden
       and c.deleted_at is null and c.created_at > now() - interval '$hours hours'
       and c.created_at < now() - interval '10 minutes'),
    'newest_moment', (select json_build_object('status', status, 'minutes_ago',
       floor(extract(epoch from now() - added_at) / 60)) from public.moments m where $1
       order by added_at desc limit 1)) as counts" | jq -c '.[0].counts'
}
echo "everyone, last $hours hours: $(mod_counts true true)"
[[ -z "$username" ]] || echo "@$username, last $hours hours: $(mod_counts "m.user_id = $owner" "c.user_id = $owner")"

# Function logs through the Management API's ClickHouse endpoint (logs.all answers 410 since 2026-09-23); at most
# 24 hours. Statuses: 200 checked (OpenAI answered when OPENAI_API_KEY is set), 409 photo not in the bucket yet
# or changed, 500 a failed check (the moment stays in Checking), 503 not configured.
lh=$((hours < 24 ? hours : 24))
start="$(date -u -d "-$lh hours" +%Y-%m-%dT%H:%M:%SZ)"
end="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
logs() {
  local res
  res="$(curl -sS -G "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/analytics/endpoints/logs" \
    -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" --data-urlencode "sql=$1" \
    --data-urlencode "iso_timestamp_start=$start" --data-urlencode "iso_timestamp_end=$end" -w '\n%{http_code}' || true)"
  jq -c 'if .error then {error: (.error | tostring | .[0:300])} else .result // [] | .[] end' <<<"${res%$'\n'*}" \
    2>/dev/null | redact || echo "log query answered ${res##*$'\n'}"
}
echo "== fn:moderate responses, last $lh hours (status, count, time)"
logs "select coalesce(nullIf(log_attributes['response.status_code'], ''),
    extract(event_message, '[|] ([0-9]{3}) [|]')) as status, count() as n,
    round(avg(toFloat64OrZero(log_attributes['execution_time_ms']))) as avg_ms,
    toString(min(timestamp)) as first, toString(max(timestamp)) as last
  from logs where source = 'function_edge_logs' and (log_attributes['function_id'] = '$fid'
    or position(event_message, '/functions/v1/moderate') > 0)
  group by status order by status"
echo "== fn:moderate console and errors, last $lh hours (ids and URLs redacted)"
logs "select log_attributes['event_type'] as type, severity_text as level,
    replaceRegexpAll(replaceRegexpAll(substring(event_message, 1, 240), '[0-9a-fA-F]{8}-[0-9a-fA-F-]{27}', '<id>'),
      'https?://[^ \"]+', '<url>') as msg, count() as n, toString(max(timestamp)) as last
  from logs where source = 'function_logs' and log_attributes['function_id'] = '$fid'
  group by type, level, msg order by n desc limit 25"
echo "== log fields (to read the queries above when a column comes back empty)"
logs "select source, any(arrayStringConcat(arraySort(mapKeys(log_attributes)), ',')) as keys
  from logs where source in ('function_edge_logs', 'function_logs') group by source"

# The thumbnail goes to OpenAI as a data URL labelled image/jpeg (moderate/openai.ts) while the app uploads WebP.
# One free omni-moderation call per label with a synthetic 96x128 WebP gradient shows whether that matters and
# whether the key works. The key is the GitHub environment's, which each deploy copies to the function.
echo "== OpenAI: omni-moderation with a synthetic WebP (status, error type or model)"
if [[ -z "${OPENAI_API_KEY:-}" ]]; then
  echo "no OPENAI_API_KEY on the GitHub environment"
else
  webp='UklGRs4AAABXRUJQVlA4IMIAAABQCACdASpgAIAAPm02mEmkIqIhIKgAgA2JZwZYCsZ/oA32Kj/md0wgExa2OSJeMWcjmo5ZyOURwKERGi4XwMu059R/CUW7WSrb0AAA/s8KQPf/82B/y6/dlwW/VPUuycs7UOfhT5da5zFRt4KPLDEV+MA0tDiNLSmOcwPjAWfYy3B6ub19TO5CrZGeyJ6qpMMRflFw3oCRPhxmNJKfJ0hoE5Dy9Zu2uZKLWxOqNysch+pBXj7vtwvakshRyAulbAgAAA=='
  for label in jpeg webp; do
    res="$(jq -n --arg url "data:image/$label;base64,$webp" \
      '{model: "omni-moderation-latest", input: [{type: "image_url", image_url: {url: $url}}]}' |
      curl -sS https://api.openai.com/v1/moderations -H "Authorization: Bearer $OPENAI_API_KEY" \
        -H 'content-type: application/json' --data-binary @- -w '\n%{http_code}' || true)"
    printf 'labelled image/%s  %s  ' "$label" "${res##*$'\n'}"
    jq -c 'if .error then {type: .error.type, code: .error.code, message: (.error.message // "" | .[0:200])}
      else {model, flagged: .results[0].flagged} end' <<<"${res%$'\n'*}"
  done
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
