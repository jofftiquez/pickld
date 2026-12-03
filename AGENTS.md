# AGENTS.md — Pickld 2.0

Read this file before writing any code. It tells you what Pickld is, how the repo is organized, which rules are non-negotiable, and in what order to build.

## What Pickld is

A photo diary app. Each day a user fills a **jar** with up to 8 **moments** (3:4 photos), one per fixed slot:
`whereami, mebusywith, whoamiwith, ootd, selfie, morning, afternoon, evening`.
People who follow you are **readers**; people you follow are **authors**. A new jar starts at local midnight.

Source documents: the requirements (IDs like `FR-JAR-03`), architecture, product docs, plans, decisions and backlog are private and are not in this public repo. Ask the owner for the section you need.

- **Offline design reference:** `design/index.html` (all Hi-fi A screens) and `design/screens/<Screen>.html` — static HTML exports. Open them in a browser and inspect layout, spacing and copy; translate to React Native with the component kit and `tokens.ts`, never by copying CSS directly. Photos in `design/images/` are placeholders.

## Product principles: people first

Pickld helps people keep up with each other instead of competing for their attention. That is a product rule, not a slogan; check every feed, notification and growth change against it.

- **Your people, in order.** The Moments and Jars tabs show only authors you read, newest first by server time (`added_at`; a jar moves up when a moment is added). Likes, comments, reader counts and predicted interest never change that order, and nothing you didn't choose is mixed in.
- **Discover goes through your network.** It lists public posts from people your authors read first ("Read by @name"), then a labeled "Beyond your network" section, newest first. No engagement or popularity scoring, no randomness, no behavioral profiling.
- **We are not "algorithm-free".** Search relevance, spam and abuse detection, moderation and safety checks are fine. What we refuse is ranking people's social lives by engagement.
- **People control what they see and where they appear.** Read, unread, mute and block are always one tap away; anyone can leave Discover and suggestions; accounts under 18 start on Readers and stay out of Discover.
- **Calm by default.** No artificial urgency, guilt copy or notifications meant only to pull people back. Reminders are ones the user set. The one streak is the calm streak (0194): only its owner sees it, rest days and breaks never end it, its notes are off until the owner turns them on (one at most a day, never in quiet hours or on a break, no guilt copy), and Settings → Calm turns it off.
- **Honest copy.** The app and pickld.me describe only behavior that ships today. Never claim "no algorithm", "addiction-free" or endorsement by researchers or institutions.
- **Changes to feed order, Discover, visibility defaults or notifications need the owner's approval.** Note the conflict instead of quietly shipping it.

## Stack

| Layer | Choice |
| --- | --- |
| App | Expo (React Native, TypeScript, strict), Expo Router |
| Styling | NativeWind, theme from `src/theme/tokens.ts` — never hard-code colors or radii |
| Server data | TanStack Query + `@supabase/supabase-js` |
| Local data | `expo-sqlite` (offline queue, cache), `expo-file-system` (queued photos) |
| UI state | Zustand (small stores only) |
| Camera | `react-native-vision-camera` (4:3 sensor format → 3:4 portrait) |
| Editing | React Native Skia; `react-native-gesture-handler` + Reanimated |
| Images | `expo-image`; `expo-image-manipulator` for crop/resize |
| Sheets / blur | `@gorhom/bottom-sheet`, `expo-blur` |
| Backend | Supabase (Postgres + RLS, Auth, Edge Functions), region Singapore |
| Photos | Cloudflare R2 behind Cloudflare CDN; uploads via short-lived signed URLs |
| Safety | Cloudflare CSAM Scanning Tool; OpenAI `omni-moderation-latest` (free) on thumbnail + caption; vision-AI second opinion only for borderline scores |
| Push | `expo-notifications` (local reminders) + Expo push service (social) |
| Purchases (P1) | RevenueCat |
| Web | Next.js: `apps/web` (pickld.me marketing and shared links) on Cloudflare Workers via OpenNext; `apps/mod` (moderation console) on Cloudflare Workers via OpenNext |
| Monitoring | Sentry, PostHog |

## Repo layout

```
apps/
  mobile/            Expo app
    app/             Expo Router routes (see "Routes")
    src/components/  Component kit (one component per file)
    src/features/    Feature modules: jar, capture, feed, profile, stickers, settings, onboarding
    src/lib/         supabase client, queue, time zones, analytics
    src/theme/       tokens.ts (copied from handoff)
  web/               Next.js shared-link site
  mod/               Next.js moderation console
supabase/
  migrations/        SQL migrations (0001_init.sql is the starting schema)
  functions/         Edge Functions (Deno, TypeScript)
  tests/             SQL tests for RLS (pgTAP)
docs/
  runbooks/          Deploy and operations runbooks (the only tracked docs; everything else in docs/ is git-ignored)
design/
  index.html         All screens on one page
  screens/*.html     One static HTML file per screen (Hi-fi A)
  images/            Placeholder photos used by the screens
```

## Non-negotiable rules

1. **The database is the referee.** Visibility, one-moment-per-slot, ownership and the backfill flag live in Postgres (constraints, triggers, RLS). Never rely on the app alone. Every RLS change ships with a pgTAP test that tries it as owner, reader, outsider and blocked user.
2. **Never ship a service key** to the app or web pages. Privileged work happens in Edge Functions.
3. **Offline first for capture.** A moment is written to the local queue before any network call. Never lose a queued photo.
4. **Nothing goes public unchecked.** Moments start in status `checking`; only the moderation function may set `live`. Early version (D-22): the moderation function auto-approves; the full check returns before public launch.
5. **Strip location EXIF** before upload. Keep only capture time.
6. **Server time decides "Added later".** Never trust the phone clock for `added_at`.
7. **Time zones are IANA names** (e.g. `Asia/Manila`), never offsets.
8. **No beauty or face-retouch filters.** Color filters only.
9. **Private moments never leave their owner** — not in feeds, cards, web pages, notifications or analytics.
10. **No photos or captions in analytics.**
11. **Accessibility:** every pressable has `accessibilityLabel`; tap areas ≥ 44×44 via `hitSlop`; respect Reduce Motion; support 200% text.
12. **Brand:** primary buttons are `#7fad33` with white text (deliberate). All other text meets WCAG AA.
13. **Copy** lives in translation files (`src/i18n/en.json`), never inline.
14. **The repo is public.** Never commit docs (plans, decisions, milestone reports, backlogs, cost reviews; only `docs/runbooks/` is tracked) or anything with pricing, costs, revenue, business model, company, partner or personal details, or internal URLs and IPs. Keep such notes in git-ignored local files.
15. **No engagement ranking.** Feeds, Discover and suggestions never sort by likes, comments, reader counts or predicted engagement (see Product principles). Search may rank by match quality.
16. **Never wipe the shared local database.** It holds real moments that will be exported to production. No `supabase db reset` (`pnpm db:reset`), no wipe, no destructive migration (drop, truncate or rewrite of existing data), and no deleting real users' rows. Remove only test data you created yourself and can identify exactly. Apply new migrations additively, after checking they don't drop or rewrite existing data. Run pgTAP files inside a transaction that rolls back.

## Conventions

- TypeScript strict; no `any`. Zod for anything crossing a boundary (API, deep links, storage).
- Database types generated with `supabase gen types typescript` into `src/lib/database.types.ts`.
- One React component per file, named exports, props typed.
- Query keys: `['jar', userId, localDate]`, `['feed', cursor]`, `['profile', username]`.
- Edge Functions: one folder per function, validate input with Zod, return `{ data } | { error }`.
- Commits: `FR-ID: short description` (e.g. `FR-JAR-03: refuse second moment per slot`).
- Tests: unit (Vitest/Jest) for pure logic (time zones, queue), pgTAP for RLS, Maestro for main flows.

## Routes (Expo Router)

```
/welcome  /intro/[step]  /sign-up  /sign-in  /check-email
/setup/about  /setup/day  /setup/people  /setup/jar-lid  /setup/permissions  /setup/friends  /setup/promise
/(tabs)/today  /(tabs)/capture  /(tabs)/jars  /(tabs)/my-days  /day/[date]
/camera  /crop  /edit/[momentId]  /publish
/jar/[id]  /moment/[id]  /comments/[jarId]  /share/[jarId]
/u/[username]  /u/[username]/readers  /notifications  /explore  /memories
/stickers  /stickers/shop  /stickers/pack/[slug]  /stickers/mine
/settings  /settings/profile  /settings/blocked  /settings/help  /settings/delete
```

## Key logic you must get right

**Which jar a new moment joins** (`src/lib/jars.ts`):
1. Find an open jar: one whose next local midnight in *its own* `tz` hasn't passed (use server time when online).
2. If found, use it (travel rule). Otherwise create today's jar with the phone's current zone; if that zone differs from the previous jar's, show the Time zone banner once.
3. Past dates (gallery photo from an earlier day, or Fill this jar) go into that date's jar; the server sets `is_backfilled`.

**Current slot for the "Now" tile:** morning 05:00–11:59, afternoon 12:00–17:59, evening 18:00–23:59, local time.

**Upload pipeline:** queue row → request signed URL (`fn: upload-url`) → PUT photo + thumbnail to R2 → insert/update `moments` (status `checking`) → `fn: moderate` scores it → status `live`, `removed`, or stays hidden with a `moderation_items` row. Retry with exponential backoff (1s, 5s, 30s, 2m, 10m), then mark failed.

## Definition of done (every task)

- Acceptance criteria of the linked FR IDs pass on iOS and Android.
- Works offline where the FR says so.
- Typecheck, lint and tests pass; new RLS rules have pgTAP tests.
- Matches the named design screen (spacing, tokens, copy).
- Accessibility labels present; no hard-coded colors or strings.

## Build order

Follow the backlog (private, ask the owner) top to bottom. Do not start P1 tasks before all P0 tasks are done unless told to.
