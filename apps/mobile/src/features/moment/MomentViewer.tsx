import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { parseEdits } from '@/features/edit/edits';
import { MomentFeedCard } from '@/features/moments/MomentFeedCard';
import type { FeedMoment } from '@/features/moments/momentsModel';
import { PhotoZoomContext, usePhotoZoomHost } from '@/features/moments/PhotoZoom';
import { deviceLocale } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, photo, radius, space } from '@/theme/tokens';

import { resolveIndex } from './momentPreview';
import type { MomentTag } from './momentTags';
import { MomentThumb } from './MomentThumb';

/** One moment the viewer swipes to: drawn as the timeline's post. */
export type ViewerItem = {
  /** Stable across refreshes: the moment id, or `queue:<id>` for the owner's photo still on the phone. */
  key: string;
  moment: FeedMoment;
  /** The owner's photo still on the phone: no likes or comments yet. */
  local?: boolean;
  /** The jar's cover (D-56), badged for the owner. */
  isCover?: boolean;
};

export type MomentViewerProps = {
  /** The jar's moments in slot order. Undefined while loading; null when not available. */
  items: readonly ViewerItem[] | null | undefined;
  /** Loading failed and nothing is cached. */
  failed?: boolean;
  /** The moment to open on (a key in `items`). */
  startKey: string;
  /** "Mika’s Wednesday". */
  title?: string | null;
  viewerId: string | null;
  /** The author's signed avatar; initials without it. */
  avatarUrl?: string | null;
  insets: EdgeInsets;
  onBack: () => void;
  onRetry?: () => void;
  onToggleLike: (item: ViewerItem) => void;
  onOpenComments: (item: ViewerItem) => void;
  /** Any person's profile: the author, a commenter, a tagged @name or mention sticker. */
  onOpenProfile: (username: string) => void;
  /** The ••• on the post; undefined for an item leaves it out (a photo uploading right now). */
  onMore?: (item: ViewerItem) => (() => void) | undefined;
  /** Share on the post; undefined for an item leaves it out (only the owner shares a live, non-private moment). */
  onShare?: (item: ViewerItem) => (() => void) | undefined;
  /** Tags the viewer may see, by moment id (0172). */
  tags?: Readonly<Record<string, readonly MomentTag[]>>;
  /** Drawn under the post: who is tagged and Together. */
  footer?: (item: ViewerItem) => ReactNode;
  locale?: string;
};

/**
 * The moment viewer (FR-SOC-04, D-54): every moment opened from anywhere in the app is shown here, as the same
 * post as the Moments timeline (double tap to like, pinch to zoom, comment previews, every name a link to its
 * profile). It swipes left and right through the jar's shown moments only, in slot order, and the strip of
 * thumbnails above jumps to any of them. Screen readers move with the strip's buttons.
 */
export function MomentViewer({
  items,
  failed = false,
  startKey,
  title = null,
  viewerId,
  avatarUrl = null,
  insets,
  onBack,
  onRetry,
  onToggleLike,
  onOpenComments,
  onOpenProfile,
  onMore,
  onShare,
  tags = {},
  footer,
  locale = deviceLocale(),
}: MomentViewerProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const zoom = usePhotoZoomHost();
  const list = useRef<FlatList<ViewerItem>>(null);
  const [key, setKey] = useState(startKey);
  const shown = items ?? [];
  const keyed = shown.map((item) => ({ key: item.key, slot: item.moment.slot }));
  // The moment on screen; when it goes (moved, deleted, uploaded under a new id) the one now in its slot (or the
  // next). Before the list first loads, the moment it was opened on; a key never seen is not available.
  const found = keyed.findIndex((i) => i.key === key);
  // The slot of the moment last on screen, kept from earlier renders (React's "store information from previous
  // renders" pattern), so the moment in its place can follow when it goes.
  const [lastSlot, setLastSlot] = useState<FeedMoment['slot'] | null>(null);
  const foundSlot = found === -1 ? null : (keyed[found]?.slot ?? null);
  if (foundSlot !== null && foundSlot !== lastSlot) setLastSlot(foundSlot);
  const index =
    found !== -1
      ? found
      : lastSlot !== null
        ? resolveIndex(keyed, key, lastSlot)
        : keyed.findIndex((i) => i.key === startKey);
  const current = index === -1 ? undefined : shown[index];

  // Keep the pager on the moment when the list changes under it.
  const pageIndex = useRef(index);
  useEffect(() => {
    if (index === -1 || index === pageIndex.current) return;
    pageIndex.current = index;
    list.current?.scrollToIndex({ index, animated: false });
  }, [index]);

  const goTo = (next: number) => {
    const item = shown[next];
    if (!item) return;
    setKey(item.key);
    pageIndex.current = next;
    list.current?.scrollToIndex({ index: next, animated: false });
  };
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    const item = shown[next];
    if (!item || next === pageIndex.current) return;
    pageIndex.current = next;
    setKey(item.key);
  };

  const toolbar = (
    <ScreenToolbar
      topInset={insets.top}
      back={{ accessibilityLabel: t('viewer.back'), onPress: onBack, testID: 'viewer-back' }}
      title={title ?? undefined}
      titleTestID="viewer-title"
    />
  );

  if (!items || current === undefined) {
    const loading = items === undefined && !failed;
    return (
      <View style={styles.screen} testID="viewer">
        {toolbar}
        <View style={styles.message}>
          {loading ? (
            <ActivityIndicator color={colors.muted} accessibilityLabel={t('moment.loading')} />
          ) : failed ? (
            <>
              <Text accessibilityRole="header" style={[textStyle('sectionTitle'), styles.messageText]}>
                {t('moment.error.title')}
              </Text>
              {onRetry ? <SecondaryButton label={t('jarPage.retry')} onPress={onRetry} testID="viewer-retry" /> : null}
            </>
          ) : (
            <>
              <Text accessibilityRole="header" style={[textStyle('sectionTitle'), styles.messageText]}>
                {t('moment.notFound.title')}
              </Text>
              <Text style={[textStyle('body'), styles.messageText]} testID="viewer-not-available">
                {t('moment.detail.notAvailable')}
              </Text>
            </>
          )}
        </View>
      </View>
    );
  }

  const photoWidth = Math.max(0, width - 2 * space.sm);
  return (
    // The photo's taps and pinch need a gesture root; the app has none above its screens.
    <GestureHandlerRootView style={styles.screen} testID="viewer">
      <PhotoZoomContext.Provider value={zoom.api}>
        {toolbar}
        {/* One thumbnail per moment the viewer can swipe to; a single moment needs none (QA item 12). */}
        {shown.length > 1 ? (
          <View style={styles.strip} accessibilityLabel={t('viewer.strip')} testID="viewer-strip">
            {shown.map((item, i) => (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={t('viewer.goTo', {
                  position: i + 1,
                  count: shown.length,
                  slot: t(`slots.${item.moment.slot}`),
                })}
                accessibilityState={{ selected: i === index }}
                hitSlop={{ top: space.xs, bottom: space.xs }}
                onPress={() => goTo(i)}
                style={[styles.thumb, i === index ? styles.thumbCurrent : styles.thumbOther]}
                testID={i === index ? 'viewer-thumb-current' : `viewer-thumb-${item.moment.slot}`}
              >
                <MomentThumb
                  uri={item.moment.thumbUrl ?? item.moment.fullUrl}
                  edits={parseEdits(item.moment.edits)}
                  recyclingKey={item.key}
                />
              </Pressable>
            ))}
          </View>
        ) : null}
        <FlatList
          ref={list}
          data={shown}
          keyExtractor={(item) => item.key}
          horizontal
          pagingEnabled
          scrollEnabled={!zoom.zooming}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={index}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          onMomentumScrollEnd={onScrollEnd}
          // The neighbours are drawn already, so a swipe never lands on a blank page.
          initialNumToRender={3}
          windowSize={3}
          renderItem={({ item }) => (
            <ScrollView
              style={{ width }}
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, space.lg) + space.lg }}
              scrollEnabled={!zoom.zooming}
              testID={`viewer-page-${item.moment.slot}`}
            >
              <MomentFeedCard
                moment={item.moment}
                photoWidth={photoWidth}
                viewerId={viewerId}
                avatarUrl={avatarUrl}
                onToggleLike={() => onToggleLike(item)}
                onOpenComments={() => onOpenComments(item)}
                onOpenProfile={() => onOpenProfile(item.moment.author_username)}
                onOpenCommenter={onOpenProfile}
                onMore={onMore?.(item)}
                onShare={onShare?.(item)}
                tags={tags[item.key] ?? []}
                onOpenTag={onOpenProfile}
                local={item.local}
                isCover={item.isCover}
                locale={locale}
              />
              {footer?.(item)}
            </ScrollView>
          )}
          style={styles.pager}
          testID="viewer-pager"
        />
        {zoom.layer}
      </PhotoZoomContext.Provider>
    </GestureHandlerRootView>
  );
}

const THUMB_WIDTH = 34;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xxl },
  messageText: { textAlign: 'center', color: colors.ink },
  strip: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: space.sm - 2,
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    paddingBottom: space.sm + 2,
  },
  thumb: {
    width: THUMB_WIDTH,
    height: THUMB_WIDTH / photo.aspect,
    borderRadius: radius.fillBar * 3,
    overflow: 'hidden',
    backgroundColor: colors.photoPlaceholder,
  },
  // The moment on screen: full strength with a brand ring, the others dimmed.
  thumbCurrent: { borderWidth: 2, borderColor: colors.brand },
  thumbOther: { opacity: 0.55 },
  pager: { flex: 1 },
});
