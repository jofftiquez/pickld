import { useCallback, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { BackToTopButton } from '@/components/BackToTopButton';
import { EmptyState } from '@/components/EmptyState';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { FeedScrubber } from '@/features/scrubber/FeedScrubber';
import { dayOf, type TimelineScrubber } from '@/features/scrubber/scrubberModel';
import { useScrubberVisibility } from '@/features/scrubber/useScrubberVisibility';
import { useTopRowDay } from '@/features/scrubber/useTopRowDay';
import { CaughtUpLine } from '@/features/feed/CaughtUpLine';
import { FeedEmpty } from '@/features/feed/FeedEmpty';
import type { FeedAuthor } from '@/features/feed/feedModel';
import type { AvatarUrls } from '@/lib/avatars';
import { usePhotoPrefetch } from '@/lib/image/usePhotoPrefetch';
import { useTabBarClearance } from '@/lib/tabBarClearance';
import { useBackToTop, type BackToTopMode } from '@/lib/useBackToTop';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { colors, sizes, space } from '@/theme/tokens';

import type { MomentTag } from '@/features/moment/momentTags';
import { MomentFeedCard } from './MomentFeedCard';
import { cardPhotoUrl, type FeedMoment } from './momentsModel';
import { PhotoZoomContext, usePhotoZoomHost } from './PhotoZoom';

export type MomentsFeedViewProps = {
  /** A first-time guide tip (FR-ONB-10), under the screen title. */
  guideTip?: ReactNode;
  moments: FeedMoment[] | undefined;
  /** The authors the user reads (`feed_authors`): none means the Find people card (D-53). */
  authors: FeedAuthor[] | undefined;
  viewerId: string | null;
  /** Tags the viewer may see, by moment id (0172): tagged @names in captions open profiles (0191). */
  tags?: Record<string, MomentTag[]>;
  onOpenTag?: (username: string) => void;
  /** Signed avatars by author id; initials for anyone missing. */
  avatars?: AvatarUrls;
  insets: { top: number; bottom: number };
  isLoading: boolean;
  isRefreshing: boolean;
  isFetchingNextPage: boolean;
  onRefresh: () => void;
  onEndReached: () => void;
  /** The date scrubber on the right edge (FR-SOC-01); none without it. */
  scrubber?: TimelineScrubber;
  /** The list reached its top: a timeline the scrubber jumped into loads the rows above. */
  onStartReached?: () => void;
  isFetchingPreviousPage?: boolean;
  /** After the back-to-top button brings the list up: on `reload` the screen fetches the newest page again. */
  onBackToTop: (mode: BackToTopMode) => void;
  /** Go to jar on a card (D-94). */
  onOpenJar: (moment: FeedMoment) => void;
  onToggleLike: (moment: FeedMoment) => void;
  onOpenComments: (moment: FeedMoment) => void;
  /** The author's profile, from a card's header. */
  onOpenProfile: (moment: FeedMoment) => void;
  /** A commenter's profile, from their name in a post's comment previews. */
  onOpenCommenter?: (username: string) => void;
  onFindPeople: () => void;
  onInvite: () => void;
  /** The row the "You're all caught up" line sits above: the first one already there on the last visit. */
  caughtUpBefore?: string | null;
};

/**
 * The Moments tab (design: MomentsFeed; FR-SOC-01): title, then live moments the user may see from
 * the people they read and their own, newest first (D-53). Reading nobody, the user's own moments sit under a
 * Find people card, and the empty view shows only when there is nothing at all (FR-SOC-02), as on Jars.
 */
export function MomentsFeedView({
  moments,
  authors,
  viewerId,
  avatars = {},
  insets,
  isLoading,
  isRefreshing,
  isFetchingNextPage,
  onRefresh,
  onEndReached,
  scrubber,
  onStartReached,
  isFetchingPreviousPage = false,
  onBackToTop,
  onOpenJar,
  onToggleLike,
  onOpenComments,
  onOpenProfile,
  onOpenCommenter,
  tags,
  onOpenTag,
  onFindPeople,
  onInvite,
  caughtUpBefore = null,
  guideTip = null,
}: MomentsFeedViewProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  // The photo runs nearly edge to edge (Joff: the photos get the room).
  const photoWidth = Math.max(0, width - 2 * space.sm);
  const tabBarClearance = useTabBarClearance();
  const bottomPadding = Math.max(insets.bottom, space.lg) + tabBarClearance;
  const readsNobody = authors !== undefined && authors.length === 0;
  const hasMoments = moments !== undefined && moments.length > 0;

  const prefetch = usePhotoPrefetch(moments, cardPhotoUrl);
  const { listRef, onScrollY, showBackToTop, backToTop } = useBackToTop<FeedMoment>(onBackToTop);
  const anchored = scrubber !== undefined && scrubber.anchorDay !== null;
  const rail = useScrubberVisibility(anchored);
  const timeZone = scrubber?.timeZone ?? 'UTC';
  const topRow = useTopRowDay(useCallback((row: FeedMoment) => dayOf(row.added_at, timeZone), [timeZone]));
  const { poke } = rail;
  const onListScroll = useCallback(
    (y: number) => {
      onScrollY(y);
      poke();
    },
    [onScrollY, poke],
  );

  // The toolbar (Joff: the photos get the room): it slides up under the status bar as the list moves down and
  // comes back as soon as it moves up, settling fully shown or hidden. With Reduce Motion it stays put.
  const reduceMotion = useReduceMotion();
  const [barHeight, setBarHeight] = useState(0);
  const barSlide = useBarSlide(barHeight - insets.top, reduceMotion, onListScroll);
  // Until the toolbar is measured, its usual height: one 44 pt row and its bottom padding.
  const barTop = barHeight || insets.top + sizes.minTap + space.sm + 2;
  // Pinch to zoom a photo (Joff): the zoomed copy is drawn above the whole screen and the list holds still.
  const zoom = usePhotoZoomHost();
  // Both stable: FlatList refuses a new onViewableItemsChanged after mount.
  const { onViewable } = topRow;
  const onViewableItemsChanged: typeof prefetch = useCallback(
    (info) => {
      prefetch(info);
      onViewable(info);
    },
    [prefetch, onViewable],
  );

  const header = (
    <View>
      {isFetchingPreviousPage ? <ActivityIndicator color={colors.muted} style={styles.newer} /> : null}
      {guideTip ? <View style={[styles.cardWrap, styles.tip]}>{guideTip}</View> : null}
      {readsNobody && hasMoments ? (
        <View style={[styles.cardWrap, styles.findPeople]}>
          <FeedEmpty onFindPeople={onFindPeople} onInvite={onInvite} aboveOwnJars timeline="moments" />
        </View>
      ) : null}
    </View>
  );

  return (
    // The photos' tap and double tap need a gesture root; the app has none above its screens.
    <GestureHandlerRootView style={styles.screen}>
      <PhotoZoomContext.Provider value={zoom.api}>
        <Animated.FlatList
          scrollEnabled={!zoom.zooming}
          style={styles.screen}
          ref={listRef}
          onScroll={barSlide.onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingTop: barTop, paddingBottom: bottomPadding }}
          data={moments ?? []}
          keyExtractor={(m) => m.moment_id}
          extraData={caughtUpBefore}
          renderItem={({ item }) => (
            <View>
              {item.moment_id === caughtUpBefore ? (
                <View style={styles.cardWrap}>
                  <CaughtUpLine timeline="moments" />
                </View>
              ) : null}
              <MomentFeedCard
                moment={item}
                photoWidth={photoWidth}
                viewerId={viewerId}
                avatarUrl={avatars[item.author_id] ?? null}
                onOpenJar={() => onOpenJar(item)}
                onToggleLike={() => onToggleLike(item)}
                onOpenComments={() => onOpenComments(item)}
                onOpenProfile={() => onOpenProfile(item)}
                onOpenCommenter={onOpenCommenter}
                tags={tags?.[item.moment_id]}
                onOpenTag={onOpenTag}
              />
            </View>
          )}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={header}
          ListEmptyComponent={
            readsNobody && !isLoading ? (
              <View style={styles.cardWrap}>
                <FeedEmpty onFindPeople={onFindPeople} onInvite={onInvite} timeline="moments" refreshable />
              </View>
            ) : isLoading ? (
              <ActivityIndicator color={colors.muted} style={styles.loading} testID="moments-loading" />
            ) : authors !== undefined ? (
              // Reading people who haven't added anything yet (D-87).
              <EmptyState
                illustration="moments"
                title={t('moments.quietTitle')}
                body={t('moments.quietBody')}
                action={{ label: t('feed.findMore'), onPress: onFindPeople, testID: 'moments-find-more' }}
                refreshable
                testID="moments-empty"
              />
            ) : undefined
          }
          ListFooterComponent={
            isFetchingNextPage ? <ActivityIndicator color={colors.muted} style={styles.loading} /> : undefined
          }
          onEndReached={onEndReached}
          onEndReachedThreshold={0.6}
          onStartReached={onStartReached}
          onStartReachedThreshold={0.6}
          // Rows loaded above a jumped-to day keep that day where it is on screen. Index 0 is the list header, which
          // stays at the top, so the first row (1) is the one held in place. Clipped subviews leave the native view
          // tree that holding relies on, so a jumped-to list keeps them.
          maintainVisibleContentPosition={anchored ? { minIndexForVisible: 1 } : undefined}
          onViewableItemsChanged={onViewableItemsChanged}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={colors.muted}
              progressViewOffset={barTop}
            />
          }
          // Each card holds a full-width photo; a small window keeps scrolling smooth (NFR-PERF-02).
          initialNumToRender={3}
          windowSize={5}
          removeClippedSubviews={!anchored}
          accessibilityLabel={t('moments.list')}
          testID="moments-list"
        />
        <Animated.View style={[styles.bar, barSlide.style]} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          <ScreenToolbar topInset={insets.top} title={t('moments.title')} testID="moments-toolbar" />
        </Animated.View>
        {/* The status bar keeps a white strip while the toolbar hides under it. */}
        <View style={[styles.statusStrip, { height: insets.top }]} pointerEvents="none" />
        {showBackToTop ? <BackToTopButton onPress={backToTop} bottom={bottomPadding} /> : null}
        {scrubber ? (
          <FeedScrubber
            days={scrubber.days}
            currentDay={topRow.day ?? scrubber.anchorDay}
            visible={rail.visible}
            top={barTop + space.md}
            bottom={bottomPadding}
            onDragChange={rail.onDragChange}
            onJump={scrubber.onJump}
            testID="moments-scrubber"
          />
        ) : null}
        {zoom.layer}
      </PhotoZoomContext.Provider>
    </GestureHandlerRootView>
  );
}

/**
 * Slides the toolbar `distance` points up as the list scrolls down and back as it scrolls up (never past the
 * list's top, so the toolbar is whole there), then settles it shown or hidden when the list stops. Hands the
 * offset to `onScrollY` on the JS thread every `REPORT_EVERY` points and when the list stops, not every frame.
 */
const REPORT_EVERY = 24;

function useBarSlide(distance: number, still: boolean, onScrollY: (y: number) => void) {
  const shift = useSharedValue(0);
  const lastY = useSharedValue(0);
  const reportedY = useSharedValue(0);
  const report = (y: number) => {
    'worklet';
    reportedY.value = y;
    scheduleOnRN(onScrollY, y);
  };
  const settle = () => {
    'worklet';
    report(lastY.value);
    if (still || distance <= 0) return;
    shift.value = withTiming(shift.value > distance / 2 && lastY.value > distance ? distance : 0, { duration: 160 });
  };
  const onScroll = useAnimatedScrollHandler(
    {
      onScroll: (e) => {
        const end = Math.max(0, e.contentSize.height - e.layoutMeasurement.height);
        const y = Math.min(Math.max(0, e.contentOffset.y), end);
        const dy = y - lastY.value;
        lastY.value = y;
        if (!still && distance > 0) shift.value = Math.min(y, Math.min(distance, Math.max(0, shift.value + dy)));
        if (Math.abs(y - reportedY.value) >= REPORT_EVERY) report(y);
      },
      onEndDrag: settle,
      onMomentumEnd: settle,
    },
    [distance, still, onScrollY],
  );
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -shift.value }] }));
  return { onScroll, style };
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  bar: { position: 'absolute', top: 0, left: 0, right: 0 },
  statusStrip: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.surface },
  cardWrap: { paddingHorizontal: space.xl },
  tip: { paddingTop: space.md },
  separator: { height: space.lg },
  findPeople: { paddingBottom: space.md },
  loading: { marginTop: space.xxl },
  newer: { paddingTop: space.md },
});
