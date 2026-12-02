import { useContext, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { VisibilityBadge } from '@/components/VisibilityBadge';
import { parseEdits } from '@/features/edit/edits';
import { CommentsButton } from '@/features/jar/CommentsButton';
import { LikeButton } from '@/features/jar/LikeButton';
import { MentionCaption } from '@/features/moment/MentionCaption';
import type { MomentTag } from '@/features/moment/momentTags';
import { describedLabel } from '@/features/moment/momentRender';
import { useHideLikeCounts } from '@/features/settings/likeCounts';
import { MomentView } from '@/features/moment/MomentView';
import { FollowButton } from '@/features/profile/FollowButton';
import { deviceLocale, formatDate, formatShortDate, formatTime } from '@/lib/format';
import { tapHaptic } from '@/lib/haptics';
import { useLargeText } from '@/lib/useLargeText';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import { LikeBurst } from './LikeBurst';
import { cardPhotoUrl, type FeedMoment } from './momentsModel';
import { PhotoZoomContext } from './PhotoZoom';

export type MomentFeedCardProps = {
  moment: FeedMoment;
  /** The photo's width in points; its height is 4:3 of it. */
  photoWidth: number;
  /** The viewer, so their own Only me moments get the lock (D-53). */
  viewerId: string | null;
  /** The author's signed avatar; initials without it. */
  avatarUrl?: string | null;
  /** Go to jar (D-94); only offered when the viewer may open the jar, and not beside Be a reader. */
  onOpenJar: () => void;
  onToggleLike: () => void;
  /** The moment's thread: the photo and caption open it, like the comment pill (D-94); so does the header without
   * `onOpenProfile`. */
  onOpenComments: () => void;
  /** The author's profile, from the header (the Moments timeline). */
  onOpenProfile?: () => void;
  /** Tags the viewer may see on this moment (0172): their @names in the caption open their profiles (0191). */
  tags?: readonly MomentTag[];
  onOpenTag?: (username: string) => void;
  /** Discover (D-100): a "Be a reader" button in the header, in Go to jar's place, for an author the viewer
   * doesn't read yet. */
  onRead?: () => void;
  readDisabled?: boolean;
  locale?: string;
  /** `card` (Discover): a white card around the photo. `post` (the Moments timeline): no card, the photo nearly
   * edge to edge, a double tap on it likes the moment, and the newest comments sit under the caption. */
  layout?: 'card' | 'post';
};

/**
 * One moment in the Moments timeline (design: MomentsFeed): author, #slot and time, Go to jar, the 3:4 photo
 * with its edits, the caption, then likes and comments. The header, photo and caption open the moment's
 * thread, as the comment pill does (D-94); Go to jar opens its jar. Screen readers get the header (which
 * reads the caption too), Go to jar, and the like and comment pills.
 */
export function MomentFeedCard({
  moment,
  photoWidth,
  viewerId,
  avatarUrl = null,
  onOpenJar,
  onToggleLike,
  onOpenComments,
  onOpenProfile,
  tags = [],
  onOpenTag,
  onRead,
  readDisabled = false,
  locale = deviceLocale(),
  layout = 'card',
}: MomentFeedCardProps) {
  const card = layout === 'card';
  const { t } = useTranslation();
  const comments = card ? [] : (moment.comments ?? []);
  const moreComments = moment.comment_count > comments.length;
  const hideLikes = useHideLikeCounts();
  const at = new Date(moment.captured_at ?? moment.added_at);
  const slot = t(`slots.${moment.slot}`);
  // A backfilled moment sits with the day it was added (the timeline is ordered by added_at), so the line names
  // the day it belongs to, its jar's (a gallery photo may have no capture time), with the year, and says it was
  // added later. No-break spaces: when the line wraps beside Be a reader, the date moves down whole.
  const addedLater = moment.is_backfilled;
  const when = addedLater
    ? formatDate(new Date(`${moment.jar_local_date}T12:00:00Z`), 'UTC', locale).replace(/ /g, '\u00a0')
    : t('moment.detail.when', {
        time: formatTime(at, moment.jar_tz, locale),
        date: formatShortDate(at, moment.jar_tz, locale).replace(/ /g, '\u00a0'),
      });
  const caption = moment.caption?.trim() ? moment.caption.trim() : null;
  const edits = parseEdits(moment.edits);
  // At large text the name and the button no longer fit side by side (the name shrank to "J."): stack them.
  const large = useLargeText();
  // Only the owner ever gets an Only me moment here (0067); the check keeps it that way for a stale cache.
  const isPrivate = moment.visibility === 'only_me' && moment.author_id === viewerId;
  // The owner and their close friends see this badge; nobody else ever gets the moment (0179).
  const closeFriends = moment.visibility === 'close_friends';
  const label = [
    describedLabel(t('moments.cardLabel', { name: moment.author_display_name, slot, when }), edits, t),
    addedLater ? t('tile.addedLater') : null,
    isPrivate ? t('moments.private') : null,
    closeFriends ? t('moments.closeFriends') : null,
    caption,
  ]
    .filter((part): part is string => part !== null)
    .join('. ');

  const photo = (
    <View style={[styles.photo, { width: photoWidth }, !card && styles.photoPost]}>
      <MomentView
        uri={cardPhotoUrl(moment)}
        edits={edits}
        width={photoWidth}
        stamp={{ capturedAt: at, tz: moment.jar_tz }}
        accessible={false}
      />
      {isPrivate ? (
        <View style={styles.badge} pointerEvents="none">
          <VisibilityBadge visibility="only_me" testID="moments-private" />
        </View>
      ) : closeFriends ? (
        <View style={styles.badge} pointerEvents="none">
          <VisibilityBadge visibility="close_friends" testID="moments-close-friends" />
        </View>
      ) : null}
    </View>
  );

  const captionText = caption ? (
    <MentionCaption
      caption={caption}
      tags={tags}
      onOpenProfile={onOpenTag}
      style={[textStyle('body', '600'), styles.caption]}
      testID="moments-caption"
    />
  ) : null;

  return (
    <View style={card ? styles.card : styles.post} testID={`moments-card-${moment.moment_id}`}>
      <View style={[large ? styles.headerStacked : styles.header, !card && styles.postHeader]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={t(onOpenProfile ? 'moments.openProfileHint' : 'moments.openHint')}
          onPress={onOpenProfile ?? onOpenComments}
          style={[styles.author, large && styles.authorStacked]}
          testID={`moments-open-${moment.moment_id}`}
        >
          <Avatar name={moment.author_display_name} uri={avatarUrl} size={card ? 'feed' : 'sm'} decorative />
          <View style={styles.titles}>
            <Text style={[textStyle('body', '700'), { color: colors.ink }]} numberOfLines={large ? 2 : 1}>
              {moment.author_display_name}
            </Text>
            <Text style={[textStyle('label', '500'), { color: colors.muted }]} numberOfLines={large ? 3 : 2}>
              {t(addedLater ? 'moments.metaAddedLater' : 'moments.meta', { slot, when })}
            </Text>
          </View>
        </Pressable>
        {onRead ? (
          // Discover (D-100) lists only people the viewer doesn't read: "Be a reader" takes Go to jar's place
          // in the header (design: Explore); the photo, caption and comment pill still open the thread.
          <FollowButton
            action="read"
            name={moment.author_display_name}
            onPress={onRead}
            disabled={readDisabled}
            testID={`moments-read-${moment.moment_id}`}
          />
        ) : moment.jar_visible ? (
          // A jar the viewer can't open yet (not published, D-48) would only say "not available".
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('moments.goToJarLabel', { name: moment.author_display_name })}
            onPress={onOpenJar}
            style={({ pressed }) => [styles.goToJar, pressed ? { opacity: PRESSED_OPACITY } : null]}
            testID={`moments-jar-${moment.moment_id}`}
          >
            <Text style={[textStyle('label', '700'), { color: colors.brandLink }]}>{t('moments.goToJar')}</Text>
          </Pressable>
        ) : null}
      </View>
      {/* The header above already reads all of this to screen readers. */}
      {card ? (
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={onOpenComments}
          style={styles.open}
          testID={`moments-photo-${moment.moment_id}`}
        >
          {photo}
          {caption ? captionText : null}
        </Pressable>
      ) : (
        <TappablePhoto
          liked={moment.liked}
          onLike={onToggleLike}
          onOpen={onOpenComments}
          testID={`moments-photo-${moment.moment_id}`}
        >
          {photo}
        </TappablePhoto>
      )}
      <View style={[styles.actions, !card && styles.postActions]}>
        <LikeButton
          count={moment.like_count}
          liked={moment.liked}
          height={card ? sizes.momentAction : sizes.feedAction}
          onPress={onToggleLike}
          hideCount={hideLikes}
          plain={!card}
          testID={`moments-like-${moment.moment_id}`}
        />
        <CommentsButton
          count={moment.comment_count}
          height={card ? sizes.momentAction : sizes.feedAction}
          onPress={onOpenComments}
          plain={!card}
          testID={`moments-comments-${moment.moment_id}`}
        />
      </View>
      {!card && caption ? (
        // The header reads the caption to screen readers; a tap opens the thread, as the photo does.
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={onOpenComments}
          style={styles.postCaption}
        >
          {captionText}
        </Pressable>
      ) : null}
      {comments.length > 0 ? (
        // The newest comments, oldest first, as in the thread; a tap opens it.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[
            moreComments ? t('moments.viewAllComments', { count: moment.comment_count }) : null,
            ...comments.map((c) => t('moments.commentPreview', { name: c.author_display_name, body: c.body })),
          ]
            .filter((part): part is string => part !== null)
            .join('. ')}
          accessibilityHint={t('moments.openHint')}
          onPress={onOpenComments}
          style={styles.previews}
          testID={`moments-comment-previews-${moment.moment_id}`}
        >
          {moreComments ? (
            <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]}>
              {t('moments.viewAllComments', { count: moment.comment_count })}
            </Text>
          ) : null}
          {comments.map((c) => (
            <Text
              key={c.comment_id}
              style={[textStyle('bodySmall'), { color: colors.ink }]}
              numberOfLines={2}
              testID={`moments-comment-preview-${c.comment_id}`}
            >
              <Text style={textStyle('bodySmall', '700')}>{c.author_display_name}</Text> {c.body}
            </Text>
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The timeline's photo: a tap opens the thread, a double tap likes the moment (never taking a like back) and pops a
 * heart each time, and a pinch zooms it above the feed until the fingers lift (Joff). Hidden from screen readers: the
 * header reads the moment, and the like and comment buttons act on it.
 */
function TappablePhoto({
  liked,
  onLike,
  onOpen,
  testID,
  children,
}: {
  liked: boolean;
  onLike: () => void;
  onOpen: () => void;
  testID: string;
  children: ReactNode;
}) {
  const [burst, setBurst] = useState(0);
  const doubleTap = useTapGesture({
    runOnJS: true,
    numberOfTaps: 2,
    testID: `${testID}-double-tap`,
    onActivate: () => {
      setBurst((n) => n + 1);
      if (liked) return;
      tapHaptic();
      onLike();
    },
  });
  const tap = useTapGesture({ runOnJS: true, testID: `${testID}-tap`, onActivate: onOpen });
  const taps = useExclusiveGestures(doubleTap, tap);
  // While zoomed, the copy above the feed stands in for the photo, so the photo itself is hidden.
  const zoom = useContext(PhotoZoomContext);
  const photoRef = useRef<ComponentRef<typeof View>>(null);
  const [zoomed, setZoomed] = useState(false);
  const pinch = usePinchGesture({
    runOnJS: true,
    enabled: zoom !== null,
    testID: `${testID}-pinch`,
    onActivate: (e) => {
      setZoomed(true);
      zoom?.begin(children, photoRef, e.focalX, e.focalY, () => setZoomed(false));
    },
    onUpdate: (e) => zoom?.move(e.scale, e.focalX, e.focalY),
    onDeactivate: () => zoom?.end(),
  });
  const gestures = useSimultaneousGestures(pinch, taps);
  return (
    <GestureDetector gesture={gestures}>
      <View
        ref={photoRef}
        style={zoomed ? styles.hidden : null}
        collapsable={false}
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        testID={testID}
      >
        {children}
        <LikeBurst play={burst} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: space.md,
    gap: space.sm + 2,
    ...shadow.card,
  },
  open: { gap: space.sm + 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingTop: 2,
    paddingLeft: space.xs,
  },
  // Large text: the author row on top at full width, Be a reader or Go to jar under it.
  headerStacked: { alignItems: 'flex-start', gap: space.sm, paddingTop: 2, paddingLeft: space.xs },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  authorStacked: { flex: 0, alignSelf: 'stretch', alignItems: 'flex-start' },
  // A 44-point target (AGENTS rule 11) without growing the header around the avatar.
  goToJar: {
    minWidth: sizes.minTap,
    minHeight: sizes.minTap,
    marginVertical: -space.sm,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.xs,
  },
  titles: { flex: 1, gap: 1 },
  photo: { borderRadius: radius.mosaicLarge, overflow: 'hidden' },
  // No card: the post sits on the page, the photo a hair inside the screen edges.
  post: { paddingBottom: space.xs },
  photoPost: { alignSelf: 'center' },
  postHeader: { paddingLeft: space.md, paddingRight: space.sm, paddingTop: space.sm, paddingBottom: space.sm },
  postActions: { gap: 0, paddingHorizontal: space.xs, marginTop: space.xs },
  postCaption: { paddingHorizontal: space.md - space.xs, paddingBottom: space.xs },
  hidden: { opacity: 0 },
  previews: { paddingHorizontal: space.md, gap: 2, paddingBottom: space.xs },
  badge: { position: 'absolute', top: space.sm, right: space.sm },
  caption: { color: colors.ink, paddingHorizontal: space.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
