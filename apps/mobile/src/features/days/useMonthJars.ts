// Data for My days (FR-DAY-01): one month of the user's jars from `month_jars` (0009, owner-only), their cover
// thumbnails, plus the month of the first jar and the birthday, which bound how far back it goes (D-141). All
// are React Query queries, so the persisted cache (src/lib/queryClient.ts) keeps them readable offline (NFR-OFF-03).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { z } from 'zod';

import { useAuthStore } from '@/lib/authStore';
import { subscribeQueue } from '@/lib/queue/store';
import { getSupabase } from '@/lib/supabase';

import { addMonths, monthJarRow, monthOf, type MonthJar } from './monthGrid';
import { rememberPlaceholders } from '@/lib/image/photoPlaceholders';

const photoUrlsResponse = z.object({
  data: z.object({ moments: z.array(z.object({ id: z.string(), thumb: z.string().nullable() })) }),
});

/** Cover URLs from `fn:photo-urls` (as useToday does), for Not published and the calendar; a failure leaves rows without a photo. */
export async function coverUrls(momentIds: string[]): Promise<Map<string, string | null>> {
  if (momentIds.length === 0) return new Map();
  const { data, error } = await getSupabase().functions.invoke<unknown>('photo-urls', { body: { momentIds } });
  rememberPlaceholders(data);
  const parsed = photoUrlsResponse.safeParse(data);
  if (error || !parsed.success) return new Map();
  return new Map(parsed.data.data.moments.map((m) => [m.id, m.thumb]));
}

async function fetchMonthJars(month: string): Promise<MonthJar[]> {
  const { data, error } = await getSupabase().rpc('month_jars', { month: `${month}-01` });
  if (error) throw new Error(error.message);
  return z.array(monthJarRow).parse(data);
}

const coverRows = z.array(z.object({ id: z.string(), resolved_cover_id: z.string().nullable() }));

/**
 * The month's cover thumbnails by jar id: each jar's resolved cover (0069, the owner's pick, else the derived
 * rule) signed by `fn:photo-urls`. If signing fails it throws, so a cached month keeps its photos.
 */
async function fetchMonthCovers(userId: string, month: string): Promise<Record<string, string>> {
  const { data, error } = await getSupabase()
    .from('jars')
    .select('id, resolved_cover_id')
    .eq('user_id', userId)
    .gte('local_date', `${month}-01`)
    .lt('local_date', `${addMonths(month, 1)}-01`)
    .gt('moment_count', 0);
  if (error) throw new Error(error.message);
  const rows = coverRows
    .parse(data)
    .flatMap((r) => (r.resolved_cover_id ? [{ ...r, cover: r.resolved_cover_id }] : []));
  const urls = await coverUrls(rows.map((r) => r.cover));
  if (rows.length > 0 && urls.size === 0) throw new Error('photo-urls failed');
  const covers: Record<string, string> = {};
  for (const r of rows) {
    const url = urls.get(r.cover);
    if (url) covers[r.id] = url;
  }
  return covers;
}

async function fetchFirstJarMonth(userId: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('jars')
    .select('local_date')
    .eq('user_id', userId)
    .order('local_date', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? monthOf(data.local_date) : null;
}

/** The owner's birthday ("YYYY-MM-DD"), readable only through `my_profile()` (column grants). */
async function fetchBirthday(): Promise<string | null> {
  const { data, error } = await getSupabase().rpc('my_profile').select('birthday').maybeSingle();
  if (error) throw new Error(error.message);
  return z.object({ birthday: z.string() }).nullable().parse(data)?.birthday ?? null;
}

export const daysQueryKeys = {
  /** ['month', userId, 'YYYY-MM'] */
  month: (userId: string, month: string) => ['month', userId, month] as const,
  /** Under the month's key, so re-reading the months re-reads their covers too. */
  covers: (userId: string, month: string) => ['month', userId, month, 'covers'] as const,
  firstJarMonth: (userId: string) => ['firstJarMonth', userId] as const,
  birthday: (userId: string) => ['birthday', userId] as const,
};

export function useMonthJars(month: string) {
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const enabled = userId !== null;
  const jars = useQuery({
    queryKey: daysQueryKeys.month(userId ?? '', month),
    queryFn: () => fetchMonthJars(month),
    enabled,
  });
  const covers = useQuery({
    queryKey: daysQueryKeys.covers(userId ?? '', month),
    queryFn: () => fetchMonthCovers(userId ?? '', month),
    enabled,
  });
  const firstJarMonth = useQuery({
    queryKey: daysQueryKeys.firstJarMonth(userId ?? ''),
    queryFn: () => fetchFirstJarMonth(userId ?? ''),
    enabled,
  });
  const birthday = useQuery({
    queryKey: daysQueryKeys.birthday(userId ?? ''),
    queryFn: fetchBirthday,
    enabled,
    staleTime: Infinity,
  });

  // A queued photo that reaches the server leaves the queue: re-read the months, or a day filled while this
  // screen was open (or just behind the day page) stays as it was before the upload (D-148).
  const queryClient = useQueryClient();
  useEffect(() => {
    if (userId === null) return;
    return subscribeQueue((change) => {
      if (change !== 'removed') return;
      void queryClient.invalidateQueries({ queryKey: ['month', userId] });
      void queryClient.invalidateQueries({ queryKey: daysQueryKeys.firstJarMonth(userId) });
    });
  }, [queryClient, userId]);

  return {
    userId,
    jars: jars.data,
    /** Cover thumbnails by jar id; undefined while unknown (loading, or offline with nothing cached). */
    covers: covers.data,
    /** Undefined while unknown (loading, or offline with nothing cached). */
    firstJarMonth: firstJarMonth.data,
    /** "YYYY-MM-DD"; undefined while unknown, which puts the floor at January 2000. */
    birthday: birthday.data,
  };
}
