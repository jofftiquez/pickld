#!/usr/bin/env bash
# Copies one person's exported local account into an environment (.github/workflows/account-import.yml).
# The log is public: this prints counts, dates and yes/no answers, never rows, captions, keys or ids. psql runs
# with terse errors, so a failing row never reaches the log either.
#   scripts/deploy/account-import.sh production   (mode, email_sha256, username, bundle_sha256 from the event)
#
# The bundle (made outside the repo) is a tar of:
#   import.sql   one transaction; __UID__ stands for the account's id in this environment
#   files.tsv    <file in the bundle> TAB <object key with __UID__> TAB <content type>
#   files/       the photos
# shellcheck source=scripts/deploy/lib.sh
source "$(dirname "$0")/lib.sh"
env="$(target_env "${1:-}")"
require SUPABASE_ACCESS_TOKEN SUPABASE_PROJECT_REF SUPABASE_DB_PASSWORD R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY \
  CLOUDFLARE_ACCOUNT_ID GITHUB_EVENT_PATH
export SUPABASE_ACCESS_TOKEN

input() { jq -r --arg k "$1" '.inputs[$k] // ""' "$GITHUB_EVENT_PATH"; }
mode="$(input mode)"
email_sha="$(input email_sha256)"
username="$(input username)"
[[ "$email_sha" =~ ^[0-9a-f]{64}$ ]] || { echo "email_sha256 must be 64 hex characters" >&2; exit 2; }
[[ "$username" =~ ^[a-z0-9_.]{1,30}$ ]] || { echo "username looks wrong" >&2; exit 2; }

work="${RUNNER_TEMP:-/tmp}/account-import"
rm -rf "$work" && mkdir -p "$work" && chmod 700 "$work"
trap 'rm -rf "$work"' EXIT

# ---------------------------------------------------------------- database (session pooler; the direct host is IPv6)
pooler_host="$(supabase_api GET "/projects/$SUPABASE_PROJECT_REF/config/database/pooler" |
  jq -r '[.[] | select(.database_type == "PRIMARY")][0].db_host // empty')"
[[ -n "$pooler_host" ]] || { echo "no pooler host for the project" >&2; exit 1; }
PG_IMAGE="postgres:17-alpine"
docker pull -q "$PG_IMAGE" >/dev/null
pg() { # <tool> [args...]; the work folder is /w inside the container
  docker run --rm -i --network host -v "$work:/w" -e PGPASSWORD="$SUPABASE_DB_PASSWORD" -e PGOPTIONS \
    -e PGHOST="$pooler_host" -e PGPORT=5432 -e PGUSER="postgres.$SUPABASE_PROJECT_REF" -e PGDATABASE=postgres \
    -e PGSSLMODE=require "$PG_IMAGE" "$@"
}
q() { pg psql -X -q -At -v ON_ERROR_STOP=1 -v VERBOSITY=terse "$@"; }

# ---------------------------------------------------------------- photo bucket (S3 API)
bucket="$(bucket_name "$env")"
s3() {
  AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto \
    AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required \
    aws --endpoint-url "$(r2_endpoint)" "$@"
}
keys_under() { s3 s3api list-objects-v2 --bucket "$bucket" --prefix "$1" --output json | jq -r '.Contents[]?.Key'; }

# ---------------------------------------------------------------- the account
# (psql substitutes variables only in SQL read from a file or stdin, not in -c.)
uid="$(PGOPTIONS='-c default_transaction_read_only=on' q -v sha="$email_sha" \
  <<<"select id from auth.users where encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') = :'sha'")"
[[ "$(wc -w <<<"$uid")" == 1 ]] || { echo "account: expected one auth user for that email, found $(wc -w <<<"$uid")" >&2; exit 1; }
mask "$uid"
echo "account: found"

inspect() {
  PGOPTIONS='-c default_transaction_read_only=on' q -v uid="$uid" -v username="$username" <<'SQL'
select 'auth: joined ' || created_at::date || ', app_metadata keys ' || coalesce((select string_agg(k, ',' order by k) from jsonb_object_keys(raw_app_meta_data) k), '-')
  from auth.users where id = :'uid';
select 'profile: ' || coalesce((select format('exists, @%s, member #%s, %s, created %s, display name %s, bio %s, avatar %s, cover %s',
    username, coalesce(member_number::text, 'none'), status, created_at::date, display_name is not null,
    coalesce(bio, '') <> '', avatar_path is not null, cover_path is not null) from profiles where id = :'uid'), 'missing');
select 'username @' || :'username' || ': ' || coalesce((select case when id = :'uid' then 'his' else 'taken by another account' end
    from profiles where username = :'username'), 'free') || case when is_reserved_username(:'username') then ', reserved' else '' end;
select 'reserved numbers held: ' || count(*) || ', #2 ' || coalesce((select case when id = :'uid' then 'his' else 'taken' end
    from profiles where member_number = 2), 'free') from profiles where member_number <= 100;
select format('his rows: jars %s, moments %s, milestones %s, owned_packs %s, user_pack_prefs %s, pack_thumbs %s, reminder_settings %s, onboarding_answers %s, notification_prefs %s, photo_thumbhashes %s, invite_holders %s, follows %s, waitlist %s',
  (select count(*) from jars where user_id = :'uid'), (select count(*) from moments where user_id = :'uid'),
  (select count(*) from milestones where user_id = :'uid'), (select count(*) from owned_packs where user_id = :'uid'),
  (select count(*) from user_pack_prefs where user_id = :'uid'), (select count(*) from pack_thumbs where user_id = :'uid'),
  (select count(*) from reminder_settings where user_id = :'uid'), (select count(*) from onboarding_answers where user_id = :'uid'),
  (select count(*) from notification_prefs where user_id = :'uid'), (select count(*) from photo_thumbhashes where user_id = :'uid'),
  (select count(*) from invite_holders where user_id = :'uid'),
  (select count(*) from follows where reader_id = :'uid' or author_id = :'uid'), (select count(*) from waitlist where user_id = :'uid'));
select 'his jars: ' || coalesce(min(local_date) || ' to ' || max(local_date), 'none') from jars where user_id = :'uid';
select format('production: %s profiles, member counter %s, migrations up to %s, %s stickers, %s published packs',
  (select count(*) from profiles), (select last_number from member_number_counter),
  (select max(version) from supabase_migrations.schema_migrations), (select count(*) from stickers),
  (select count(*) from sticker_packs where status = 'published'));
select 'server version: ' || current_setting('server_version');
SQL
  local p
  for p in moments avatars covers; do echo "bucket $p/<his id>/: $(keys_under "$p/$uid/" | wc -l) objects"; done
  echo "fn secrets: OPENAI_API_KEY $(supabase_secret_names | grep -x OPENAI_API_KEY >/dev/null && echo set || echo 'not set')"
  echo "MODERATION_CLOSED_BETA: ${MODERATION_CLOSED_BETA:-unset}"
}

# The bundle arrives encrypted to a key only this run has.
receive_bundle() {
  local want="$1" release="account-import-$GITHUB_RUN_ID" pub i
  age-keygen -o "$work/key" 2>/dev/null
  pub="$(age-keygen -y "$work/key")"
  gh api "repos/$GITHUB_REPOSITORY/statuses/$GITHUB_SHA" -f state=pending -f context="$release" -f description="$pub" >/dev/null
  echo "waiting for draft release $release (public key on commit status $release)"
  for i in $(seq 1 120); do
    if gh release download "$release" -R "$GITHUB_REPOSITORY" -p bundle.tar.age -D "$work" 2>/dev/null; then break; fi
    sleep 15
  done
  [[ -f "$work/bundle.tar.age" ]] || { echo "no bundle after 30 minutes" >&2; return 1; }
  age -d -i "$work/key" -o "$work/bundle.tar" "$work/bundle.tar.age"
  rm -f "$work/key" "$work/bundle.tar.age"
  [[ "$(sha256sum "$work/bundle.tar" | cut -d' ' -f1)" == "$want" ]] || { echo "bundle sha256 does not match" >&2; return 1; }
  mkdir "$work/b" && tar -xf "$work/bundle.tar" -C "$work/b" && rm "$work/bundle.tar"
  echo "bundle: received and verified"
}

finish_status() {
  gh api "repos/$GITHUB_REPOSITORY/statuses/$GITHUB_SHA" -f state="$1" -f context="account-import-$GITHUB_RUN_ID" \
    -f description="$2" >/dev/null || true
  gh release delete "account-import-$GITHUB_RUN_ID" -R "$GITHUB_REPOSITORY" --yes >/dev/null 2>&1 || true
}

import() {
  local want stamp n=0 file key type
  want="$(input bundle_sha256)"
  [[ "$want" =~ ^[0-9a-f]{64}$ ]] || { echo "bundle_sha256 is required for import" >&2; exit 2; }
  trap 'finish_status failure "import failed"; rm -rf "$work"' EXIT
  receive_bundle "$want"
  sed "s/__UID__/$uid/g" "$work/b/import.sql" >"$work/import.sql"
  sed "s/__UID__/$uid/g" "$work/b/files.tsv" >"$work/files.tsv"

  echo "== Backup"
  stamp="$(date -u +%Y%m%dT%H%M%SZ)"
  pg pg_dump --data-only --schema=public --no-owner -f /w/backup.sql
  gzip -9 "$work/backup.sql"
  s3 s3 cp --only-show-errors "$work/backup.sql.gz" "s3://$bucket/backups/account-import/$stamp-run$GITHUB_RUN_ID/public-data.sql.gz"
  echo "public schema data → backups/account-import/$stamp-run$GITHUB_RUN_ID/public-data.sql.gz ($(du -k "$work/backup.sql.gz" | cut -f1) KiB)"
  rm "$work/backup.sql.gz"

  echo "== Photos"
  { keys_under "moments/$uid/"; keys_under "avatars/$uid/"; keys_under "covers/$uid/"; } | sort >"$work/existing"
  cut -f2 "$work/files.tsv" | sort >"$work/ours"
  if [[ -n "$(comm -12 "$work/existing" "$work/ours")" ]]; then
    echo "$(comm -12 "$work/existing" "$work/ours" | wc -l) object keys already exist; nothing written" >&2; exit 1
  fi
  : >"$work/uploaded"
  # Rows that fail leave no photos behind.
  trap 'while read -r k; do s3 s3api delete-object --bucket "$bucket" --key "$k" >/dev/null || true; done <"$work/uploaded"
        finish_status failure "import failed"; rm -rf "$work"' EXIT
  while IFS=$'\t' read -r file key type; do
    s3 s3api put-object --bucket "$bucket" --key "$key" --body "$work/b/$file" --content-type "$type" >/dev/null
    echo "$key" >>"$work/uploaded"
    n=$((n + 1))
  done <"$work/files.tsv"
  echo "uploaded $n objects"

  echo "== Rows"
  if ! q --single-transaction -f /w/import.sql >"$work/out" 2>"$work/err"; then
    echo "the transaction rolled back: $(grep -m1 -E 'ERROR|FATAL' "$work/err" | sed -E 's/^psql:[^ ]+ //')" >&2
    exit 1
  fi
  grep '^result:' "$work/out" || true
  trap 'finish_status success "imported"; rm -rf "$work"' EXIT
  echo "== After"
  inspect
}

case "$mode" in
  inspect) inspect ;;
  import) import ;;
  *) echo "mode must be inspect or import" >&2; exit 2 ;;
esac
