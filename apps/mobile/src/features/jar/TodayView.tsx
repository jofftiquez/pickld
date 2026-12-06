import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';

import { MomentTile } from '@/components/MomentTile';
import { DayStepper, type DayStepperProps } from '@/features/days/DayStepper';
import { PastDayTag } from '@/features/days/PastDayTag';
import { MomentCover } from '@/features/moment/MomentCover';
import { opensPreview } from '@/features/moment/momentPreview';
import { hasVisibleEdits } from '@/features/moment/momentRender';
import { formatShortDate, formatTime } from '@/lib/format';
import { currentSlot } from '@/lib/jars';
import { useTabBarClearance } from '@/lib/tabBarClearance';
import { useLargeText } from '@/lib/useLargeText';
import { colors, sizes, space, type Slot } from '@/theme/tokens';

import type { Visibility } from '@/features/publish/publishJar';

import { DayHeader } from './DayHeader';
import { DayLine } from './DayLine';
import { DayLineTile } from './DayLineTile';
import { JarCard } from './JarCard';
import { OfflineBanner } from './OfflineBanner';
import { PastDayJarCard } from './PastDayJarCard';
import { PublishBurst } from './PublishBurst';
import { TilePop } from './TilePop';
import { TodayHeader } from './TodayHeader';
import { greetingFor, momentCount, type GridTile } from './todayGrid';

export type TodayViewProps = {
  now: Date;
  /** The phone's IANA zone: the greeting and capture times are shown in it. */
  tz: string;
  /**
   * Today's date for the header: the open jar's own date, which can be a day off the phone's in the travel
   * window (`useToday().todayDate`). The phone's date in `tz` by default.
   */
  todayDate?: string;
  tiles: readonly GridTile[];
  /** The jar's cover (D-56): its tile gets a small "Cover" badge (D-98). */
  coverMomentId?: string | null;
  /** The user has no jar yet (null while unknown). */
  hasAnyJar: boolean | null;
  displayName: string | null;
  avatarUrl: string | null;
  readerCount: number | null;
  lidColor?: string;
  /** Safe-area insets; the bottom one is where the floating tab bar sits. */
  insets: { top: number; bottom: number };
  /** Offline banner count from `offlineBannerCount`; null hides the banner. */
  offlineCount?: number | null;
  onCapture: (slot: Slot) => void;
  /** Today's calendar button; left out on the day page. */
  onOpenMyDays?: () => void;
  /** Opens the Stickers page from the header's stickers button (D-61) and the My stickers tile; left out on the day page. */
  onOpenStickers?: () => void;
  /** Pending uploads (FR-CAP-04): the header button and its count; left out on the day page. */
  pendingCount?: number;
  onOpenPending?: () => void;
  /** Opens Notifications from the bell (FR-NOT-03); missing hides it. */
  onOpenNotifications?: () => void;
  /** Unread notifications: shows the dot on the bell. */
  hasUnread?: boolean;
  /** Opens My profile from the header avatar. */
  onOpenProfile?: () => void;
  /** Retry on a failed tile, with the tile's queue item id. */
  onRetry?: (queueId: number) => void;
  /** Zone tag in the header ("Tokyo time") on a jar that started in a new zone (FR-JAR-05). */
  zoneTag?: string | null;
  /** The Time zone banner, shown under the header. */
  zoneBanner?: ReactNode;
  /** The suspension notice (FR-SAF-06), shown first under the header. */
  suspension?: ReactNode;
  /** Finish your jar (design study #6), under the grid where it doesn't move the slots. */
  finishJar?: ReactNode;
  /** A checking or removed server moment: opens /moment/[id] (M2-21). */
  onOpenMoment?: (momentId: string) => void;
  /** A live moment, or a queued photo that is waiting or failed: opens the moment preview (QA item 3, D-54). */
  onOpenPreview?: (tile: GridTile) => void;
  /** A draft tile: reopens the editor on that queued photo to finish it. */
  onOpenDraft?: (queueId: number) => void;
  /** Opens Publish review (M3-01); null or missing disables the jar card's Publish. */
  onPublish?: (() => void) | null;
  /** A published jar (M3-02, TodayPublished): the card's Published chip, likes and "Published 10:10 PM · Readers";
   * on a past day, the check. */
  published?: { visibility: Visibility; publishedAt: string; likeCount: number } | null;
  /** Today's Published chip and line: open the jar's visibility menu. */
  onOpenVisibility?: () => void;
  /**
   * A past day instead of today: the day page (D-55, FR-DAY-02; app/day/[date].tsx). The header shows that
   * date and Back instead of the greeting, nothing is the Now tile, and the page sits above the tab bar.
   * The jar card is the slim PastDayJarCard (Joff); `onViewJar` (a published jar, D-153) makes the whole card
   * open its Jar page. A past day (D-156) sits on warm paper with the past-day tag on the header's date line.
   */
  day?: { date: string; onBack: () => void; onViewJar?: () => void } | null;
  /** Slots that just filled: their tiles pop in (D-58; `useFillPops`). */
  poppingSlots?: ReadonlySet<Slot>;
  /** The page is in front, not behind the camera or editor. The jar keeps its layers until then, so a moment added
   * behind them pours into the jar where it can be seen, once the page is back. */
  inFront?: boolean;
  /** The jar was just published (D-58; `usePublishCelebration`): confetti and the lid closing on the card. */
  celebratePublish?: boolean;
  /** Previous day / Next day in the header, and swiping right or left on the page (Joff); missing turns both off. */
  step?: Omit<DayStepperProps, 'locale'> | null;
  /** What a first-time guide tip (FR-ONB-10) points at: a GuideAnchor laid over the Now tile (the first slot when there
   * is none) or over the jar card, whose Publish it explains. The tip itself floats over the screen. */
  guideAnchor?: { target: 'now' | 'publish'; node: ReactNode } | null;
  /**
   * The owner's line for the day (0175): the first cell of the grid (DayLineTile), whose tap opens `DayLine`'s
   * field above the grid. `id` names the day, so an edit closes when the page moves to another day. Null until
   * the day can take a line (its jar exists or a moment is on its way), which disables the tile.
   */
  dayLine?: { id: string; line: string | null; onSave: (line: string) => Promise<unknown> } | null;
  /** The calm streak's button (0194) in Today's header, between My days and the avatar; never on a past day. */
  streak?: ReactNode;
};

const COLUMNS = 3;
// Swiping changes the day (Joff): a sideways drag this far, or a quicker flick, steps a day; a vertical
// drag scrolls instead. The left edge stays iOS's swipe back on the day page.
const SWIPE_START = 24;
const SWIPE_SLOP_Y = 16;
const SWIPE_DISTANCE = 64;
const SWIPE_FLICK = 600;
const BACK_EDGE = 24;

/** Which way a finished swipe steps: right is the day before, left the day after; 0 when it is too short. */
function swipeStep(translationX: number, velocityX: number): -1 | 0 | 1 {
  const far = Math.abs(translationX) >= SWIPE_DISTANCE;
  const flick = Math.abs(velocityX) >= SWIPE_FLICK && Math.sign(velocityX) === Math.sign(translationX);
  if (!far && !flick) return 0;
  return translationX > 0 ? -1 : 1;
}

/** Today (design: Main; first day: EmptyToday), or a past day's page (Day). Presentational; app/(tabs)/today.tsx
 * and app/day/[date].tsx load the data. */
export function TodayView({
  now,
  tz,
  todayDate,
  tiles,
  coverMomentId = null,
  hasAnyJar,
  displayName,
  avatarUrl,
  readerCount,
  lidColor,
  insets,
  offlineCount = null,
  onCapture,
  onOpenMyDays,
  onOpenStickers,
  pendingCount,
  onOpenPending,
  onOpenNotifications,
  hasUnread,
  onOpenProfile,
  onRetry,
  zoneTag = null,
  zoneBanner = null,
  suspension = null,
  finishJar = null,
  onOpenMoment,
  onOpenPreview,
  onOpenDraft,
  onPublish = null,
  published = null,
  onOpenVisibility,
  day = null,
  poppingSlots,
  inFront = true,
  celebratePublish = false,
  step = null,
  guideAnchor = null,
  dayLine = null,
  streak = null,
}: TodayViewProps) {
  const { t } = useTranslation();
  const count = momentCount(tiles);
  // Worked out while rendering (React's "adjust state when a prop changes" pattern), as in useFillPops.
  const [jarCount, setJarCount] = useState(count);
  if (inFront && jarCount !== count) setJarCount(count);
  // Three 3:4 tiles to a row, so a Fit-framed photo shows whole. The line for the day is the first cell (Joff),
  // so the eight slots after it fill a full 3×3. While it's being edited, and at large text where a 3:4 cell
  // can't hold it (NFR-A11Y-02), the line is a full-width row above the grid instead, and the grid's last row
  // keeps an empty cell so its tiles stay the same width.
  const large = useLargeText();
  const [editingLine, setEditingLine] = useState<string | null>(null);
  const editing = dayLine !== null && editingLine === dayLine.id;
  const lineInGrid = !large && !editing;
  const cells: (GridTile | 'line')[] = lineInGrid ? ['line', ...tiles] : [...tiles];
  const rows: (GridTile | 'line')[][] = [];
  for (let i = 0; i < cells.length; i += COLUMNS) rows.push(cells.slice(i, i + COLUMNS));
  // Content scrolls under the floating tab bar; this keeps the last row clear of it. The day page is a stack
  // screen without the tab bar.
  const tabBarClearance = useTabBarClearance();
  const bottomPadding = Math.max(insets.bottom, space.lg) + (day ? 0 : tabBarClearance);
  const missing = tiles.some((tile) => tile.state === 'empty');
  // The eight slots tip points at the Now tile, or at the first slot outside the day's three time slots (night).
  const tipTile = tiles.find((tile) => tile.state === 'now') ?? tiles[0];
  // D-156: a day page is always a past day, before Today's open jar (`useToday().todayDate`, which can be a day
  // off the phone's date in the travel window); Today never gets the past-day look.
  const pastDay = day !== null && day !== undefined;
  const screenStyle = pastDay ? [styles.screen, styles.pastDay] : styles.screen;
  const stepper = step ? <DayStepper {...step} /> : null;
  const swipe = usePanGesture({
    runOnJS: true,
    enabled: step !== null,
    maxPointers: 1,
    activeOffsetX: [-SWIPE_START, SWIPE_START],
    failOffsetY: [-SWIPE_SLOP_Y, SWIPE_SLOP_Y],
    hitSlop: day ? { left: -BACK_EDGE } : undefined,
    testID: 'day-swipe',
    onDeactivate: (e) => {
      if (!step || e.canceled) return;
      const direction = swipeStep(e.translationX, e.velocityX);
      if (direction === -1) step.onStep(step.previous);
      else if (direction === 1 && step.next !== null) step.onStep(step.next);
    },
  });

  return (
    // The app has no gesture root, so the page brings its own for the day swipe.
    <GestureHandlerRootView style={screenStyle} testID={pastDay ? 'past-day-screen' : undefined}>
      <GestureDetector gesture={swipe}>
        <ScrollView
          style={screenStyle}
          contentContainerStyle={[
            styles.content,
            { paddingTop: insets.top + sizes.headerTop, paddingBottom: bottomPadding },
          ]}
          testID={day ? 'day-scroll' : 'today-scroll'}
          // The line for the day's Save and Cancel work on the first tap while the keyboard is up.
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {day ? (
            <DayHeader
              date={day.date}
              onBack={day.onBack}
              stepper={stepper}
              tag={pastDay ? <PastDayTag fillable={missing} /> : null}
            />
          ) : (
            <TodayHeader
              date={todayDate ? formatShortDate(new Date(`${todayDate}T12:00:00Z`), 'UTC') : formatShortDate(now, tz)}
              greeting={greetingFor(currentSlot(now, tz))}
              displayName={displayName}
              avatarUrl={avatarUrl}
              onOpenMyDays={onOpenMyDays}
              onOpenStickers={onOpenStickers}
              pendingCount={pendingCount}
              onOpenPending={onOpenPending}
              onOpenNotifications={onOpenNotifications}
              hasUnread={hasUnread}
              onOpenProfile={onOpenProfile}
              zoneTag={zoneTag}
              stepper={stepper}
              streak={streak}
            />
          )}
          {suspension ? <View style={styles.banner}>{suspension}</View> : null}
          {zoneBanner ? <View style={suspension ? styles.cardUnderBanner : styles.banner}>{zoneBanner}</View> : null}
          {offlineCount !== null ? (
            <View style={suspension || zoneBanner ? styles.cardUnderBanner : styles.banner}>
              <OfflineBanner count={offlineCount} />
            </View>
          ) : null}
          <View style={suspension || offlineCount !== null || zoneBanner ? styles.cardUnderBanner : styles.card}>
            {guideAnchor?.target === 'publish' ? guideAnchor.node : null}
            {day ? (
              <PastDayJarCard
                count={count}
                jarCount={jarCount}
                lidColor={lidColor}
                published={published !== null}
                onViewJar={day.onViewJar}
                onPublish={onPublish}
                closeLid={celebratePublish}
              />
            ) : (
              <JarCard
                count={count}
                jarCount={jarCount}
                readerCount={readerCount}
                lidColor={lidColor}
                firstDay={hasAnyJar === false && count === 0}
                onPublish={onPublish}
                published={
                  published
                    ? {
                        visibility: published.visibility,
                        likeCount: published.likeCount,
                        time: formatTime(new Date(published.publishedAt), tz),
                      }
                    : null
                }
                onOpenVisibility={onOpenVisibility}
                closeLid={celebratePublish}
              />
            )}
          </View>
          {dayLine && !lineInGrid ? (
            <View style={styles.dayLine}>
              <DayLine
                key={dayLine.id}
                line={dayLine.line}
                onSave={dayLine.onSave}
                startEditing={editing}
                onDone={editing ? () => setEditingLine(null) : undefined}
              />
            </View>
          ) : null}
          <View accessibilityLabel={day ? t('day.grid') : t('today.grid')} style={styles.grid}>
            {rows.map((row, r) => (
              <View key={r} style={styles.gridRow}>
                {row.map((tile) => {
                  if (tile === 'line')
                    return (
                      <View key="line" style={styles.cell}>
                        <DayLineTile
                          line={dayLine?.line ?? null}
                          onPress={dayLine ? () => setEditingLine(dayLine.id) : undefined}
                        />
                      </View>
                    );
                  const capturable = tile.state === 'empty' || tile.state === 'now';
                  const { queueId, momentId } = tile;
                  const openable = tile.state === 'checking' || tile.state === 'removed';
                  return (
                    <View key={tile.slot} style={styles.cell}>
                      {guideAnchor?.target === 'now' && tile === tipTile ? guideAnchor.node : null}
                      <TilePop play={poppingSlots?.has(tile.slot) ?? false} slot={tile.slot}>
                        <MomentTile
                          slot={tile.slot}
                          state={tile.state}
                          uri={tile.uri}
                          photoView={
                            tile.uri !== null && hasVisibleEdits(tile.edits) ? (
                              <MomentCover
                                uri={tile.uri}
                                edits={tile.edits}
                                stamp={tile.stamp}
                                accessible={false}
                                testID={`tile-${tile.slot}-moment`}
                              />
                            ) : undefined
                          }
                          time={tile.time ? formatTime(new Date(tile.time), tz) : undefined}
                          visibility={tile.visibility}
                          addedLater={tile.addedLater}
                          cover={tile.state === 'filled' && momentId !== null && momentId === coverMomentId}
                          onPress={
                            capturable
                              ? () => onCapture(tile.slot)
                              : tile.state === 'draft' && queueId !== null && onOpenDraft
                                ? () => onOpenDraft(queueId)
                                : openable && momentId !== null && onOpenMoment
                                  ? () => onOpenMoment(momentId)
                                  : opensPreview(tile) && onOpenPreview
                                    ? () => onOpenPreview(tile)
                                    : undefined
                          }
                          accessibilityHint={opensPreview(tile) && onOpenPreview ? t('preview.openHint') : undefined}
                          onRetry={tile.canRetry && queueId !== null && onRetry ? () => onRetry(queueId) : undefined}
                          testID={`tile-${tile.slot}`}
                        />
                      </TilePop>
                    </View>
                  );
                })}
                {Array.from({ length: COLUMNS - row.length }, (_, i) => (
                  <View key={`spacer-${i}`} style={styles.cell} />
                ))}
              </View>
            ))}
          </View>
          {finishJar ? <View style={styles.finishJar}>{finishJar}</View> : null}
        </ScrollView>
      </GestureDetector>
      {celebratePublish ? <PublishBurst /> : null}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  pastDay: { backgroundColor: colors.pastDayPaper },
  content: { paddingHorizontal: space.xl },
  card: { marginTop: sizes.cardPadding },
  banner: { marginTop: sizes.cardPadding },
  cardUnderBanner: { marginTop: sizes.bannerGap },
  grid: { marginTop: space.lg, gap: space.md },
  dayLine: { marginTop: space.md },
  finishJar: { marginTop: space.lg },
  gridRow: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1 },
});
