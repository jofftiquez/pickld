import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { parseFillDateParam } from '@/features/capture/fillTarget';
import { useDayJar } from '@/features/days/useDayJar';
import { markGuideTipSeen } from '@/features/guide/guideTips';
import { openTodayJar } from '@/features/jar/rollover';
import { buildTodayGrid } from '@/features/jar/todayGrid';
import { phoneTimeZone, useToday } from '@/features/jar/useToday';
import { markJarPublished } from '@/features/publish/publishCelebration';
import { PublishError, publishJar, type Visibility } from '@/features/publish/publishJar';
import { PublishReviewView } from '@/features/publish/PublishReviewView';
import { recordPublish } from '@/features/rating/ratingPrompt';
import { track } from '@/lib/analytics';
import { successHaptic } from '@/lib/haptics';
import { currentSlot } from '@/lib/jars';
import { getSupabase } from '@/lib/supabase';
import { showToast } from '@/lib/toast';

// /publish (M3-01; FR-PUB-01, FR-PUB-03): review today's open jar and publish it. The choice starts on
// the profile's default visibility (Readers unless changed). Publishing needs a connection; on failure the
// screen stays with a message. Today opens it from the jar card and the Full jar celebration.
// `?date=YYYY-MM-DD` (a past day) reviews that day's jar instead: the day page opens it (D-55, FR-DAY-02).
// Either way it goes back to where it was opened from, which then celebrates once (D-58, D-77).
export default function PublishScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ date?: string }>();
  const [now] = useState(() => new Date());
  const { userId, localDate, todayDate, jar: jarData, me, queue } = useToday(now);
  // Deep links are untrusted: only a real past date picks a past jar; anything else is today's open jar. Past
  // is before the open jar's own date, which can be a day off the phone's (the travel rule).
  const pastDate = parseFillDateParam(params.date, todayDate);
  const { day } = useDayJar(pastDate);
  const jar = pastDate ? (day?.jar ?? null) : (openTodayJar(jarData, now)?.jar ?? null);
  const loaded = pastDate ? day !== undefined : jarData !== undefined;
  const moments = (pastDate ? day?.moments : jarData?.moments) ?? [];
  const [choice, setChoice] = useState<Visibility | null>(null);
  const visibility = choice ?? me?.defaultVisibility ?? 'readers';

  const home: Href = pastDate ? `/day/${pastDate}` : '/today';
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace(home);
  };

  const publish = useMutation({
    // Fail at once offline instead of pausing until the connection returns, so the message shows.
    networkMode: 'always',
    mutationFn: (input: { jarId: string; visibility: Visibility }) =>
      publishJar(getSupabase(), input.jarId, input.visibility),
    onSuccess: (_publishedAt, input) => {
      track('jar_published', { visibility: input.visibility });
      successHaptic();
      markJarPublished(input.jarId);
      if (userId !== null) {
        // Published: the guide's Publish tip has nothing left to explain (FR-ONB-10).
        void markGuideTipSeen(userId, 'publish');
        // Counts toward the App Store rating prompt, asked after the third publish at the earliest.
        void recordPublish(userId);
        void queryClient.invalidateQueries({ queryKey: ['jar', userId] });
        void queryClient.invalidateQueries({ queryKey: ['day', userId] });
        void queryClient.invalidateQueries({ queryKey: ['unpublished', userId] });
      }
      close();
      showToast('jarPublished');
    },
  });

  // Nothing to publish before the day's first moment creates the jar.
  if (loaded && jar === null) return <Redirect href={home} />;

  const tz = phoneTimeZone();
  const jarDate = jar?.localDate ?? pastDate ?? localDate;
  const tiles = buildTodayGrid({
    localDate: jarDate,
    moments,
    queue,
    nowSlot: pastDate ? null : currentSlot(now, tz),
    jarTz: jar?.tz ?? null,
  });

  return (
    <PublishReviewView
      localDate={jarDate}
      pastDay={pastDate !== null}
      tiles={tiles}
      readerCount={me?.readerCount ?? null}
      visibility={visibility}
      onChangeVisibility={setChoice}
      busy={publish.isPending || jar === null}
      error={publish.error ? (publish.error instanceof PublishError ? publish.error.reason : 'failed') : null}
      insets={insets}
      onBack={close}
      onPublish={() => {
        if (jar !== null) publish.mutate({ jarId: jar.id, visibility });
      }}
      onNotYet={close}
    />
  );
}
