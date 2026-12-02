import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import { parseFillDateParam } from '@/features/capture/fillTarget';
import { useDayJar } from '@/features/days/useDayJar';
import { openTodayJar } from '@/features/jar/rollover';
import { jarTitle } from '@/features/jar/shareJar';
import { buildTodayGrid, holdsSlot } from '@/features/jar/todayGrid';
import { jarPageQueryKeys, useJarPage } from '@/features/jar/useJarPage';
import { useLike } from '@/features/jar/useLike';
import { phoneTimeZone, useToday } from '@/features/jar/useToday';
import { MomentOptions, type MomentOptionsSelection } from '@/features/moment/MomentOptions';
import { buildPreviewItems, canSetCover, canShare, type PreviewItem } from '@/features/moment/momentPreview';
import { useMomentTags } from '@/features/moment/momentTags';
import { useMomentTogether, useTogetherAction } from '@/features/moment/momentTogether';
import { MomentTagsPanel } from '@/features/moment/MomentTagsPanel';
import { MomentViewer } from '@/features/moment/MomentViewer';
import { ownViewerItems, useCommentPreviews } from '@/features/moment/viewerItems';
import { currentSlot } from '@/lib/jars';
import { usePop } from '@/lib/usePop';
import { slots } from '@/theme/tokens';

const slotParam = z.enum(slots);
// The preview grows in from this share of its size as it fades in (D-77).
const PREVIEW_ENTER_FROM = 0.96;

// /moment/preview?slot=<slot>: the owner's own moments in the moment viewer (QA item 3, D-54; FR-JAR-02), opened
// from a filled tile on Today, their jar page or a notification about their moment. Each post's ••• opens Moment
// options, and a live, non-private one has Share. It reads Today's own data (the open jar, the offline queue) so photos still on the phone can be
// previewed too, and today's jar page for the full photos, captions, likes and comments. A separate route
// rather than /moment/[id], which takes server moment ids and shows others' moments as well.
// `&date=YYYY-MM-DD` (a past day) previews that day's jar instead, from the day page (D-55): the same model
// built from that day's jar (`useDayJar`) and the queue. `&comments=1` (a comment notification) opens the moment's
// thread over it.
export default function MomentPreviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ slot?: string; date?: string; comments?: string }>();
  const startSlot = slotParam.catch('whereami').parse(params.slot);
  const [now] = useState(() => new Date());
  const tz = phoneTimeZone();
  const { userId, localDate, todayDate, jar: jarData, me, queue } = useToday(now);
  const today = useMemo(() => openTodayJar(jarData, now), [jarData, now]);
  // Deep links are untrusted: only a real past date picks a past jar; anything else is Today's. Past is before
  // Today's open jar, whose date (in its own zone, the travel rule) can be a day ahead of the phone's: the day
  // before it, opened from its jar page, is still a past day, not Today.
  const pastDate = parseFillDateParam(params.date, todayDate);
  const { day } = useDayJar(pastDate);
  const shown = pastDate ? day : today;
  const jarId = shown?.jar?.id ?? null;
  const page = useJarPage(jarId ?? undefined);

  // Back from the editor or Share: re-read the jar page too, for a new caption.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      if (userId !== null && jarId !== null)
        void queryClient.invalidateQueries({ queryKey: jarPageQueryKeys.jar(userId, jarId) });
    }, [userId, jarId, queryClient]),
  );

  const tiles = buildTodayGrid({
    localDate: shown?.jar?.localDate ?? pastDate ?? localDate,
    moments: shown?.moments ?? [],
    queue,
    nowSlot: pastDate ? null : currentSlot(now, tz),
    jarTz: shown?.jar?.tz ?? null,
  });
  const items =
    (pastDate ? day : jarData) === undefined
      ? undefined
      : buildPreviewItems({ tiles, queue, jarId, page: page.data, defaultVisibility: me?.defaultVisibility });

  // Who is tagged on the live moments (0172), for the Tagged row and the caption's @names.
  const tags = useMomentTags(items?.filter((item) => item.kind === 'live').map((item) => item.key) ?? []);

  // A moment posted since the jar page was read (an upload that finished while the preview was open, or the
  // editor's Back re-reading the page before the upload landed) isn't on the cached page, so the preview would
  // show its 480 × 640 thumbnail stretched to the screen. Re-read the page, once for each set of such moments.
  const pageData = page.data;
  const unread =
    pageData && items
      ? items
          .filter((item) => item.kind === 'live' && !pageData.moments.some((m) => m.id === item.key))
          .map((item) => item.key)
          .join(',')
      : '';
  const reread = useRef('');
  const refreshPage = page.refresh;
  useEffect(() => {
    if (unread === '' || reread.current === unread) return;
    reread.current = unread;
    void refreshPage();
  }, [unread, refreshPage]);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(pastDate ? `/day/${pastDate}` : '/today');
  }, [router, pastDate]);

  // The last moment deleted or moved away: nothing is left to preview, so go back (to Today or the day page).
  const hadItems = useRef(false);
  const itemCount = items?.length;
  useEffect(() => {
    if (itemCount === undefined) return;
    if (itemCount > 0) hadItems.current = true;
    else if (hadItems.current) close();
  }, [itemCount, close]);

  // Moment options (M2-23) from the post's •••. The last selection stays while the sheet animates out; each opening
  // starts fresh.
  const [options, setOptions] = useState<{
    selection: MomentOptionsSelection;
    open: boolean;
    n: number;
  } | null>(null);
  const openOptions = (item: PreviewItem) =>
    setOptions((o) => ({
      selection: { tile: item.tile, target: item.target, canSetCover: canSetCover(item) },
      open: true,
      n: (o?.n ?? 0) + 1,
    }));

  const like = useLike(userId, jarId);
  const liveIds = items?.filter((item) => item.kind === 'live').map((item) => item.key) ?? [];
  const together = useMomentTogether(liveIds);
  const togetherAction = useTogetherAction();
  const previews = useCommentPreviews(liveIds);
  const byKey = (key: string) => items?.find((item) => item.key === key);
  const startKey = items?.find((item) => item.slot === startSlot)?.key ?? items?.[0]?.key ?? '';
  const jarLocalDate = shown?.jar?.localDate ?? pastDate ?? localDate;
  const jarTz = shown?.jar?.tz ?? tz;

  // A comment notification about the owner's moment: its thread opens over it, once.
  const openedComments = useRef(false);
  const startLive = items?.find((item) => item.key === startKey && item.kind === 'live');
  useEffect(() => {
    if (params.comments !== '1' || openedComments.current || jarId === null || !startLive) return;
    openedComments.current = true;
    router.push({ pathname: '/comments/[jarId]', params: { jarId, momentId: startLive.key } });
  }, [params.comments, jarId, startLive, router]);

  // Opening from a tile: the screen fades in (the stack's animation) and grows slightly; with Reduce Motion only
  // the fade (D-58, D-77).
  const enter = usePop(true, PREVIEW_ENTER_FROM, true);

  return (
    <>
      <Animated.View style={[styles.enter, enter]}>
        <MomentViewer
          items={
            items === undefined
              ? undefined
              : ownViewerItems(
                  items,
                  { id: userId ?? '', username: me?.username ?? '', displayName: me?.displayName ?? '' },
                  { id: jarId, localDate: jarLocalDate, tz: jarTz },
                  previews,
                )
          }
          startKey={startKey}
          title={page.data ? jarTitle(page.data, t) : null}
          viewerId={userId}
          avatarUrl={me?.avatarUrl ?? null}
          insets={insets}
          onBack={close}
          onToggleLike={(item) => like.toggle({ kind: 'moment', id: item.key })}
          onOpenComments={(item) => {
            if (jarId !== null) router.push({ pathname: '/comments/[jarId]', params: { jarId, momentId: item.key } });
          }}
          onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
          onMore={(viewed) => {
            const item = byKey(viewed.key);
            // A photo uploading right now can't change until it lands.
            return item && !item.uploading ? () => openOptions(item) : undefined;
          }}
          onShare={(viewed) => {
            const item = byKey(viewed.key);
            // Only a live moment that isn't Only me leaves its owner (rule 9, D-48, D-83).
            if (!item || !canShare(item) || item.target.kind !== 'server') return undefined;
            const { jarId: shareJar, momentId } = item.target;
            return () => router.push({ pathname: '/share/[jarId]', params: { jarId: shareJar, moment: momentId } });
          }}
          tags={tags.data}
          footer={(item) =>
            item.local || userId === null ? null : (
              <MomentTagsPanel
                momentId={item.key}
                authorId={userId}
                authorName={me?.displayName ?? ''}
                viewerId={userId}
                tags={tags.data?.[item.key] ?? []}
                onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
                together={together.data?.[item.key] ?? []}
                onTogether={(action) => togetherAction.mutate(action)}
                togetherBusy={togetherAction.isPending}
                togetherFailed={togetherAction.isError}
              />
            )
          }
        />
      </Animated.View>
      {options && userId !== null ? (
        <MomentOptions
          key={options.n}
          visible={options.open}
          mode="all"
          selection={options.selection}
          userId={userId}
          freeSlots={tiles.filter((tile) => !holdsSlot(tile)).map((tile) => tile.slot)}
          tz={jarTz}
          onClose={() => setOptions((o) => (o ? { ...o, open: false } : o))}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  enter: { flex: 1 },
});
