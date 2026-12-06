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
import { Icon } from '@/components/Icon';
import { VisibilityBadge } from '@/components/VisibilityBadge';
import { parseEdits, type Edits } from '@/features/edit/edits';
import { mentionAspect } from '@/features/edit/mention/mentionLayout';
import { toPixels } from '@/features/edit/overlays/transform';
import { CommentsButton } from '@/features/jar/CommentsButton';
import { LikeButton } from '@/features/jar/LikeButton';
import { WhoLikedSheet } from '@/features/jar/WhoLikedSheet';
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
import { colors, photo as photoTokens, radius, sizes, space } from '@/theme/tokens';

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
  /** Go to jar (D-94); only offered when the viewer may open the jar, and not beside Be a reader or More. */
  onOpenJar?: () => void;
  onToggleLike: () => void;
  /** The moment's thread: a tap on the photo or caption opens it, like the comment pill (D-94); so does the header
   * without `onOpenProfile`. */
  onOpenComments: () => void;
  /** The author's profile, from the header. */
  onOpenProfile?: () => void;
  /** Discover (D-100): a "Be a reader" button in the header, in Go to jar's place, for an author the viewer
   * doesn't read yet. */
  onRead?: () => void;
  readDisabled?: boolean;
  /** The moment viewer: a ••• button in the header (Report and Block on someone else's moment, Moment options on
   * the viewer's own). */
  onMore?: () => void;
  /** The owner's Share (D-83), at the end of the like and comment row. */
  onShare?: () => void;
  /** A commenter's profile, from their name in the comment previews. */
  onOpenCommenter?: (username: string) => void;
  /** Tags the viewer may see (0172): the caption's @names and the photo's mention stickers open them. */
  tags?: readonly MomentTag[];
  onOpenTag?: (username: string) => void;
  /** A photo still on the phone (the owner's queue): no likes or comments yet, so no row and no taps. */
  local?: boolean;
  /** The moment's own comments page: the thread is right under the post, so the photo and caption don't open it. */
  inThread?: boolean;
  /** The jar's cover (D-56), badged on the owner's photo. */
  isCover?: boolean;
  locale?: string;
};

/**
 * One moment as a post (design: MomentsFeed), the one way a moment is drawn: in the Moments timeline, on Discover
 * and in the moment viewer. Author, #slot and time, then the 3:4 photo nearly edge to edge with its edits, likes
 * and comments, the caption and the newest comments. A tap on the photo or caption opens the thread (D-94), a double
 * tap likes, a pinch zooms; every name opens that person's profile. Screen readers get the header (which reads the
 * caption too), its button, and the like, comment and share buttons.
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
  onRead,
  readDisabled = false,
  onMore,
  onShare,
  onOpenCommenter,
  tags = [],
  onOpenTag,
  local = false,
  inThread = false,
  isCover = false,
  locale = deviceLocale(),
}: MomentFeedCardProps) {
  const { t } = useTranslation();
  const comments = local ? [] : (moment.comments ?? []);
  const moreComments = moment.comment_count > comments.length;
  const hideLikes = useHideLikeCounts();
  // The owner's count opens Liked by (design study #2); everyone else's is part of the like button.
  const own = viewerId !== null && moment.author_id === viewerId;
  const [likersOpen, setLikersOpen] = useState(false);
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
    isCover ? t('tile.cover') : null,
    caption,
  ]
    .filter((part): part is string => part !== null)
    .join('. ');
  const openTag = onOpenTag;
  const links = openTag ? mentionLinks(edits, tags, photoWidth) : [];

  const photo = (
    <View style={[styles.photo, { width: photoWidth }]}>
      <MomentView
        uri={cardPhotoUrl(moment)}
        edits={edits}
        width={photoWidth}
        stamp={{ capturedAt: at, tz: moment.jar_tz }}
        accessible={false}
      />
      {isCover ? (
        <View style={[styles.cover]} pointerEvents="none" testID="moments-cover">
          <Text style={[textStyle('caption'), { color: colors.surface }]} numberOfLines={1}>
            {t('tile.cover')}
          </Text>
        </View>
      ) : null}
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
    <View style={styles.post} testID={`moments-card-${moment.moment_id}`}>
      <View style={[large ? styles.headerStacked : styles.header]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={t(onOpenProfile ? 'moments.openProfileHint' : 'moments.openHint')}
          onPress={onOpenProfile ?? onOpenComments}
          style={[styles.author, large && styles.authorStacked]}
          testID={`moments-open-${moment.moment_id}`}
        >
          <Avatar name={moment.author_display_name} uri={avatarUrl} size="sm" decorative />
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
        ) : onMore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('moments.more', { slot })}
            onPress={onMore}
            style={({ pressed }) => [styles.headerButton, pressed ? { opacity: PRESSED_OPACITY } : null]}
            testID={`moments-more-${moment.moment_id}`}
          >
            <Icon name="more" color="muted" size={20} />
          </Pressable>
        ) : onOpenJar && moment.jar_visible ? (
          // A jar the viewer can't open yet (not published, D-48) would only say "not available".
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('moments.goToJarLabel', { name: moment.author_display_name })}
            onPress={onOpenJar}
            style={({ pressed }) => [styles.headerButton, pressed ? { opacity: PRESSED_OPACITY } : null]}
            testID={`moments-jar-${moment.moment_id}`}
          >
            <Text style={[textStyle('label', '700'), { color: colors.brandLink }]}>{t('moments.goToJar')}</Text>
          </Pressable>
        ) : null}
      </View>
      <TappablePhoto
        liked={moment.liked}
        onLike={local ? undefined : onToggleLike}
        onOpen={local || inThread ? undefined : onOpenComments}
        links={links}
        onOpenLink={openTag}
        testID={`moments-photo-${moment.moment_id}`}
      >
        {photo}
      </TappablePhoto>
      {local && !onShare ? null : (
        <View style={styles.actions}>
          {local ? null : (
            <>
              <LikeButton
                count={moment.like_count}
                liked={moment.liked}
                height={sizes.feedAction}
                onPress={onToggleLike}
                hideCount={hideLikes}
                plain
                onOpenLikers={own ? () => setLikersOpen(true) : undefined}
                testID={`moments-like-${moment.moment_id}`}
              />
              {own ? (
                <WhoLikedSheet
                  visible={likersOpen}
                  target={{ kind: 'moment', id: moment.moment_id }}
                  onClose={() => setLikersOpen(false)}
                  onOpenProfile={onOpenCommenter}
                />
              ) : null}
              <CommentsButton
                count={moment.comment_count}
                height={sizes.feedAction}
                onPress={onOpenComments}
                plain
                testID={`moments-comments-${moment.moment_id}`}
              />
            </>
          )}
          <View style={styles.flex} />
          {onShare ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('moment.detail.share')}
              accessibilityHint={t('moment.detail.shareHint')}
              onPress={onShare}
              style={({ pressed }) => [styles.headerButton, pressed ? { opacity: PRESSED_OPACITY } : null]}
              testID={`moments-share-${moment.moment_id}`}
            >
              <Icon name="share" color="ink" size={24} />
            </Pressable>
          ) : null}
        </View>
      )}
      {captionText ? (
        // The header reads the caption to screen readers; a tap opens the thread, as the photo does. Its tagged
        // @names are links of their own.
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          onPress={local || inThread ? undefined : onOpenComments}
          style={[styles.postCaption, local && styles.localCaption]}
        >
          {captionText}
        </Pressable>
      ) : null}
      {comments.length > 0 ? (
        // The newest comments, oldest first, as in the thread; a tap opens it, a name opens that commenter.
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
              <Text
                style={textStyle('bodySmall', '700')}
                onPress={onOpenCommenter ? () => onOpenCommenter(c.author_username) : undefined}
                testID={`moments-commenter-${c.comment_id}`}
              >
                {c.author_display_name}
              </Text>{' '}
              {c.body}
            </Text>
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}

type PhotoLink = { username: string; left: number; top: number; right: number; bottom: number };

/** Where each mention sticker the viewer may follow sits on the photo, at least a 44-point target (rule 11). */
function mentionLinks(edits: Edits, tags: readonly MomentTag[], width: number): PhotoLink[] {
  const size = { width, height: width / photoTokens.aspect };
  return edits.overlays.flatMap((o) => {
    if (o.type !== 'mention') return [];
    const tag = tags.find((t) => t.userId === o.userId);
    if (!tag) return [];
    const box = toPixels(o, size, mentionAspect(o));
    const w = Math.max(box.width, sizes.minTap) / 2;
    const h = Math.max(box.height, sizes.minTap) / 2;
    return [{ username: tag.username, left: box.cx - w, right: box.cx + w, top: box.cy - h, bottom: box.cy + h }];
  });
}

/**
 * The post's photo: a tap opens the thread (or the profile of a mention sticker under the finger), a double tap
 * likes the moment (never taking a like back) and pops a heart each time, and a pinch zooms it above the screen
 * until the fingers lift (Joff). Hidden from screen readers: the header reads the moment, and the buttons act on it.
 */
function TappablePhoto({
  liked,
  onLike,
  onOpen,
  links,
  onOpenLink,
  testID,
  children,
}: {
  liked: boolean;
  onLike?: () => void;
  onOpen?: () => void;
  links: readonly PhotoLink[];
  onOpenLink?: (username: string) => void;
  testID: string;
  children: ReactNode;
}) {
  const [burst, setBurst] = useState(0);
  const doubleTap = useTapGesture({
    runOnJS: true,
    numberOfTaps: 2,
    enabled: onLike !== undefined,
    testID: `${testID}-double-tap`,
    onActivate: () => {
      setBurst((n) => n + 1);
      if (liked || !onLike) return;
      tapHaptic();
      onLike();
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    enabled: onOpen !== undefined || links.length > 0,
    testID: `${testID}-tap`,
    onActivate: (e) => {
      const link = links.find((l) => e.x >= l.left && e.x <= l.right && e.y >= l.top && e.y <= l.bottom);
      if (link && onOpenLink) onOpenLink(link.username);
      else onOpen?.();
    },
  });
  const taps = useExclusiveGestures(doubleTap, tap);
  // While zoomed, the copy above the screen stands in for the photo, so the photo itself is hidden.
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
        style={[styles.photoWrap, zoomed ? styles.hidden : null]}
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
  // The post sits on the page, the photo a hair inside the screen edges.
  post: { paddingBottom: space.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.sm,
  },
  // Large text: the author row on top at full width, its button under it.
  headerStacked: {
    alignItems: 'flex-start',
    gap: space.sm,
    paddingLeft: space.md,
    paddingRight: space.sm,
    paddingVertical: space.sm,
  },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  authorStacked: { flex: 0, alignSelf: 'stretch', alignItems: 'flex-start' },
  // A 44-point target (AGENTS rule 11) without growing the header around the avatar.
  headerButton: {
    minWidth: sizes.minTap,
    minHeight: sizes.minTap,
    marginVertical: -space.sm,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: space.xs,
  },
  titles: { flex: 1, gap: 1 },
  photoWrap: { alignSelf: 'center' },
  photo: { borderRadius: radius.mosaicLarge, overflow: 'hidden' },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, marginTop: space.xs },
  flex: { flex: 1 },
  postCaption: { paddingHorizontal: space.md - space.xs, paddingBottom: space.xs },
  localCaption: { paddingTop: space.sm },
  hidden: { opacity: 0 },
  previews: { paddingHorizontal: space.md, gap: 2, paddingBottom: space.xs },
  badge: { position: 'absolute', top: space.sm, right: space.sm },
  cover: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    borderRadius: radius.pill,
    paddingVertical: sizes.pillPaddingY,
    paddingHorizontal: space.sm,
    backgroundColor: colors.badge,
  },
  caption: { color: colors.ink, paddingHorizontal: space.xs },
});
