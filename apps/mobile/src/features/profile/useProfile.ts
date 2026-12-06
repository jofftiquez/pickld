// Data for My profile and Other profile (M3-13; FR-SOC-08): the profile, the follow rows between the viewer
// and that person, and their latest jars with live moments and signed thumbnail URLs. Everything is read as
// the viewer, so RLS decides: a blocked or suspended profile comes back as nothing, and only jars and
// moments the viewer may see come back. React Query, so the persisted cache keeps a profile readable offline.
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { jarMomentRow, jarRow } from '@/features/jar/jarPage';
import { useAuthStore } from '@/lib/authStore';
import { getSupabase } from '@/lib/supabase';

import {
  buildProfileJars,
  profileMomentItems,
  profileMomentRow,
  profileRow,
  relationshipOf,
  type ProfileData,
  type ProfileJar,
  type ProfileMomentItem,
} from './profileModel';
import { rememberPlaceholders } from '@/lib/image/photoPlaceholders';

/** Ten rows of the 3-column grid; older jars stay on My days (owner) until the grid pages (M5). */
export const PROFILE_JAR_LIMIT = 30;
const PHOTO_BATCH = 100; // fn:photo-urls MAX_BATCH

const username = z.string().regex(/^[A-Za-z0-9._]{3,20}$/);

const photoUrlsResponse = z.object({
  data: z.object({ moments: z.array(z.object({ id: z.string(), thumb: z.string().nullable() })) }),
});

/** Thumbnail URLs from `fn:photo-urls`, in batches; a failed batch leaves its tiles on their placeholder. */
export async function thumbUrls(momentIds: string[]): Promise<Map<string, string | null>> {
  const batches: string[][] = [];
  for (let i = 0; i < momentIds.length; i += PHOTO_BATCH) batches.push(momentIds.slice(i, i + PHOTO_BATCH));
  const results = await Promise.all(
    batches.map(async (momentIds) => {
      const { data, error } = await getSupabase().functions.invoke<unknown>('photo-urls', { body: { momentIds } });
      rememberPlaceholders(data);
      const parsed = photoUrlsResponse.safeParse(data);
      return error || !parsed.success ? [] : parsed.data.data.moments;
    }),
  );
  return new Map(results.flat().map((m) => [m.id, m.thumb]));
}

const profileImagesResponse = z.object({
  data: z.object({
    profiles: z.array(z.object({ id: z.string(), avatar: z.string().nullable(), cover: z.string().nullable() })),
  }),
});

export type ProfileImages = { avatar: string | null; cover: string | null };

/** Signed avatar and cover URLs from `fn:photo-urls` (0018 makes sure they are the person's own photos). */
export async function profileImages(profileId: string): Promise<ProfileImages> {
  const { data, error } = await getSupabase().functions.invoke<unknown>('photo-urls', {
    body: { profileIds: [profileId] },
  });
  const parsed = profileImagesResponse.safeParse(data);
  const row = error || !parsed.success ? undefined : parsed.data.data.profiles[0];
  return { avatar: row?.avatar ?? null, cover: row?.cover ?? null };
}

export type ProfilePage = ProfileData & {
  jars: ProfileJar[];
  /** The Moments tab (0188): every moment the viewer may see, published jar or not. Optional: older caches lack
   * it and build the tab from `jars`. */
  moments?: ProfileMomentItem[];
  /** Optional: caches from before M3-15 lack it. */
  images?: ProfileImages;
  /** Together moments (0177) this viewer may see on the profile's Together page. Optional for older caches. */
  togetherCount?: number;
};

const followRow = z.object({ reader_id: z.string(), author_id: z.string() });

/** Null when nobody has the username or the viewer may not see them (RLS can't tell them apart, on purpose). */
export async function fetchProfile(name: string, viewerId: string): Promise<ProfilePage | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, username, display_name, bio, lid_color, reader_count, author_count, jar_count, is_private, public_member_number',
    )
    .eq('username', name)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const profile = profileRow.parse(data);
  const [follows, jars, mutes, requests, approves, together, shown] = await Promise.all([
    supabase
      .from('follows')
      .select('reader_id, author_id')
      .or(
        `and(reader_id.eq.${viewerId},author_id.eq.${profile.id}),and(reader_id.eq.${profile.id},author_id.eq.${viewerId})`,
      ),
    supabase
      .from('jars')
      // The line (0175) starts its day on the Moments tab.
      .select(
        'id, user_id, local_date, tz, moment_count, visible_count, like_count, comment_count, resolved_cover_id, line',
      )
      .eq('user_id', profile.id)
      .gt('moment_count', 0)
      .order('local_date', { ascending: false })
      .limit(PROFILE_JAR_LIMIT),
    // Only the viewer's own mutes are readable (0151).
    supabase.from('mutes').select('muted_id').eq('muted_id', profile.id),
    // Requests are readable by their two ends only (0176): this is the viewer's own, if any.
    supabase.from('follow_requests').select('author_id').eq('reader_id', viewerId).eq('author_id', profile.id),
    supabase.rpc('needs_reader_approval', { p_id: profile.id }),
    // RLS shows only the approved ones this viewer may see (0177).
    supabase
      .from('together_moments')
      .select('moment_id', { count: 'exact', head: true })
      .eq('user_id', profile.id)
      .eq('status', 'approved'),
    // The Moments tab: what the Moments timeline shows of them, including jars not published yet (0188).
    supabase.rpc('profile_moments', { p_author: profile.id }),
  ]);
  if (requests.error) throw new Error(requests.error.message);
  if (approves.error) throw new Error(approves.error.message);
  if (follows.error) throw new Error(follows.error.message);
  if (mutes.error) throw new Error(mutes.error.message);
  if (jars.error) throw new Error(jars.error.message);
  // A server without 0188 leaves the Moments tab built from the jars, as before.
  const shownRows = shown.error ? null : z.array(profileMomentRow).parse(shown.data);
  const jarRows = z.array(jarRow).parse(jars.data);
  const moments =
    jarRows.length === 0
      ? { data: [], error: null }
      : await supabase
          .from('moments')
          .select(
            'id, jar_id, slot, status, visibility, is_backfilled, caption, captured_at, added_at, edits, like_count',
          )
          .in(
            'jar_id',
            jarRows.map((j) => j.id),
          )
          .eq('status', 'live');
  if (moments.error) throw new Error(moments.error.message);
  const rows = z.array(jarMomentRow.extend({ jar_id: z.string() })).parse(moments.data);
  const momentIds = new Set([...rows.map((m) => m.id), ...(shownRows ?? []).map((m) => m.moment_id)]);
  const [urls, images] = await Promise.all([thumbUrls([...momentIds]), profileImages(profile.id)]);
  return {
    profile,
    relationship: relationshipOf(
      z.array(followRow).parse(follows.data),
      viewerId,
      profile.id,
      (mutes.data ?? []).length > 0,
      (requests.data ?? []).length > 0,
      approves.data === true,
    ),
    viewerId,
    images,
    togetherCount: together.error ? 0 : (together.count ?? 0),
    jars: buildProfileJars(
      jarRows,
      rows.map((m) => ({ ...m, thumbUrl: urls.get(m.id) ?? null, fullUrl: null })),
      viewerId,
    ),
    moments: shownRows ? profileMomentItems(shownRows, urls, profile.id, viewerId) : undefined,
  };
}

export const profileQueryKeys = {
  /** ['profile', username] per AGENTS.md, scoped to the viewer so a sign-out never shows another's cache. */
  profile: (viewerId: string, name: string) => ['profile', name.toLowerCase(), viewerId] as const,
};

/** The profile for `name`; a malformed username is "not available" without a request. */
export function useProfile(name: string | undefined) {
  const viewerId = useAuthStore((s) => s.session?.user.id ?? null);
  const valid = username.safeParse(name).success;
  const query = useQuery({
    queryKey: profileQueryKeys.profile(viewerId ?? '', name ?? ''),
    queryFn: () => fetchProfile(name ?? '', viewerId ?? ''),
    enabled: viewerId !== null && valid,
  });
  return {
    /** Undefined while loading; null when the profile isn't available to this viewer. */
    data: valid ? query.data : null,
    /** The request failed and nothing is cached. */
    failed: query.isError && query.data === undefined,
    refresh: async () => {
      await query.refetch();
    },
  };
}
