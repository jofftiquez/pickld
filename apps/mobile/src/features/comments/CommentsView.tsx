import { useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { DISABLED_OPACITY } from '@/components/BaseButton';
import { DangerButton } from '@/components/DangerButton';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { KeyboardAvoidingView } from '@/components/KeyboardAvoidingView';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { MentionSuggestions } from '@/features/edit/mention/MentionSuggestions';
import { useMentionInput } from '@/features/edit/mention/useMentionInput';
import type { MomentTag } from '@/features/moment/momentTags';
import { MomentFeedCard } from '@/features/moments/MomentFeedCard';
import type { FeedMoment } from '@/features/moments/momentsModel';
import { PhotoZoomContext, usePhotoZoomHost } from '@/features/moments/PhotoZoom';
import type { AvatarUrls } from '@/lib/avatars';
import { hitSlopFor } from '@/lib/hitSlop';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import { CommentItem } from './CommentItem';
import { COMMENT_MAX, COUNTER_FROM, sendable, type ThreadComment, type ThreadEntry } from './commentsModel';

/** The moment a moment's page is about, drawn above its comments as the standard post (MomentFeedCard). */
export type CommentsMoment = {
  /** The timeline's post row, without comment previews: the whole thread is under it. */
  post: FeedMoment;
  /** The author's signed avatar; initials without it. */
  avatarUrl: string | null;
  /** Tags the viewer may see: their @names and mention stickers link. */
  tags: readonly MomentTag[];
  onToggleLike: () => void;
};

export type CommentsViewProps = {
  /** "Dale’s Sunday" (the jar thread) or "Dale’s #morning" (a moment thread); null while it loads. */
  jarTitle: string | null;
  /** The thread's visible comment count, for the header. */
  count: number | null;
  /** A moment's page: the moment above its comments. Absent for a jar's thread. */
  moment?: CommentsMoment | null;
  /** Undefined while loading. */
  thread: ThreadEntry[] | undefined;
  /** Loading failed and nothing is cached. */
  failed: boolean;
  /** The jar isn't available to this viewer. */
  unavailable: boolean;
  /** The viewer, so their own moment gets Liked by and their Only me moment the lock. */
  viewerId?: string | null;
  /** The viewer's name, for the avatar beside the input. */
  myName: string | null;
  /** The viewer's signed avatar, beside the input. */
  myAvatarUrl?: string | null;
  /** Signed avatars of the commenters by profile id; initials for anyone missing. */
  avatars?: AvatarUrls;
  now: Date;
  insets: EdgeInsets;
  isSending: boolean;
  sendFailed: boolean;
  onBack: () => void;
  onRetry: () => void;
  /** Resolves true once saved; the input is cleared then. */
  onSend: (body: string, parentId: string | null) => Promise<boolean>;
  onDelete: (commentId: string) => void;
  /** Reports someone else's comment (M3-21). */
  onReport?: (comment: ThreadComment) => void;
  /** A commenter's profile, from their avatar or name, or an @name in a comment. */
  onOpenProfile?: (username: string) => void;
};

/**
 * One thread (Comments; FR-SOC-06): a jar's own, or one moment's (D-51). A moment's thread is the moment page:
 * the moment as the same post as everywhere else (full width, double tap to like, pinch to zoom), then the
 * comments, scrolling together. On this page the photo doesn't open the thread (it is right below); the comment
 * button puts the cursor in the comment box. Comments with one level of
 * replies, an Author tag on the owner's, every name a link to its profile, and the input bar pinned above the
 * keyboard.
 */
export function CommentsView({
  jarTitle,
  count,
  moment = null,
  thread,
  failed,
  unavailable,
  viewerId = null,
  myName,
  myAvatarUrl = null,
  avatars = {},
  now,
  insets,
  isSending,
  sendFailed,
  onBack,
  onRetry,
  onSend,
  onDelete,
  onReport,
  onOpenProfile,
}: CommentsViewProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  // Typing @ offers the people the writer may mention, as in a caption (0191); the comment is saved as plain text.
  const mention = useMentionInput(draft, setDraft, COMMENT_MAX);
  const [replyTo, setReplyTo] = useState<ThreadComment | null>(null);
  const [deleting, setDeleting] = useState<ThreadComment | null>(null);
  const reduceMotion = useReducedMotion();
  // The post's photo nearly edge to edge, as in the timeline and the moment viewer.
  const { width } = useWindowDimensions();
  const photoWidth = Math.max(0, width - 2 * space.sm);
  const zoom = usePhotoZoomHost();
  const list = useRef<ScrollViewInstance>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const focused = useRef(false);
  const body = sendable(draft);
  const left = COMMENT_MAX - draft.length;

  const send = async () => {
    if (body === null || isSending) return;
    if (await onSend(body, replyTo?.id ?? null)) {
      setDraft('');
      setReplyTo(null);
    }
  };
  const item = (c: ThreadComment, isReply: boolean) => (
    <CommentItem
      key={c.id}
      comment={c}
      avatarUrl={avatars[c.user_id] ?? null}
      isReply={isReply}
      now={now}
      onReply={c.canReply ? () => setReplyTo(c) : undefined}
      onDelete={c.canDelete ? () => setDeleting(c) : undefined}
      onReport={c.canReport && onReport && !c.pending ? () => onReport(c) : undefined}
      onOpenProfile={onOpenProfile}
    />
  );

  const threadBody = (entries: ThreadEntry[]) =>
    entries.length === 0 ? (
      <Text style={[textStyle('body'), styles.center, styles.empty]} testID="comments-empty">
        {moment
          ? t('comments.emptyMoment', { name: moment.post.author_display_name.split(' ')[0] })
          : t('comments.empty')}
      </Text>
    ) : (
      <View style={styles.card} testID="comments-card">
        {entries.map((c) => [item(c, false), ...c.replies.map((r) => item(r, true))])}
      </View>
    );
  const momentPost = (m: CommentsMoment) => (
    <View style={styles.moment} testID="comments-moment">
      <MomentFeedCard
        moment={m.post}
        photoWidth={photoWidth}
        viewerId={viewerId}
        avatarUrl={m.avatarUrl}
        onToggleLike={m.onToggleLike}
        onOpenComments={() => input.current?.focus()}
        inThread
        onOpenProfile={onOpenProfile ? () => onOpenProfile(m.post.author_username) : undefined}
        onOpenCommenter={onOpenProfile}
        tags={m.tags}
        onOpenTag={onOpenProfile}
      />
    </View>
  );
  const keepEnd = () => {
    if (focused.current) list.current?.scrollToEnd({ animated: !reduceMotion });
  };

  return (
    // The post's taps and pinch need a gesture root; the app has none above its screens.
    <GestureHandlerRootView style={styles.screen}>
      <PhotoZoomContext.Provider value={zoom.api}>
        <KeyboardAvoidingView style={styles.screen} testID="comments">
          <ScreenToolbar
            topInset={insets.top}
            back={{ accessibilityLabel: t('comments.back'), onPress: onBack, testID: 'comments-back' }}
            title={t('comments.title')}
            subtitle={
              jarTitle !== null && !moment ? (
                <Text
                  style={[textStyle('label', '500'), { color: colors.muted }]}
                  numberOfLines={1}
                  testID="comments-subtitle"
                >
                  {/* No "· 0" before the first comment, as on the like and comment buttons. */}
                  {count ? t('comments.subtitle', { title: jarTitle, count }) : jarTitle}
                </Text>
              ) : undefined
            }
          />

          {unavailable ? (
            <View style={styles.message}>
              <Text style={[textStyle('body'), styles.center, { color: colors.muted }]} testID="comments-unavailable">
                {t('jarPage.unavailableTitle')}
              </Text>
            </View>
          ) : failed ? (
            <View style={styles.message}>
              <Text style={[textStyle('body'), styles.center, { color: colors.muted }]}>{t('comments.failed')}</Text>
              <SecondaryButton label={t('jarPage.retry')} onPress={onRetry} testID="comments-retry" />
            </View>
          ) : thread === undefined ? (
            <View style={styles.message}>
              <ActivityIndicator color={colors.muted} accessibilityLabel={t('comments.loading')} />
            </View>
          ) : (
            // While the composer is focused the list keeps its end in view, so the keyboard (which shrinks the list)
            // and a new comment never hide the newest comments.
            <ScrollView
              ref={list}
              contentContainerStyle={[styles.list, moment ? styles.momentList : null]}
              scrollEnabled={!zoom.zooming}
              keyboardShouldPersistTaps="handled"
              onLayout={keepEnd}
              onContentSizeChange={keepEnd}
              testID="comments-list"
            >
              {moment ? momentPost(moment) : null}
              <View style={moment ? styles.momentThread : null}>{threadBody(thread)}</View>
            </ScrollView>
          )}

          {!unavailable ? (
            <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
              {replyTo ? (
                <View style={styles.replying} testID="comments-replying">
                  <Text style={[textStyle('label', '500'), styles.replyingText]} numberOfLines={1}>
                    {t('comments.replying', { name: replyTo.author?.display_name ?? t('comments.someone') })}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('comments.cancelReply')}
                    hitSlop={hitSlopFor(sizes.lockBadge, sizes.lockBadge)}
                    onPress={() => setReplyTo(null)}
                    testID="comments-cancel-reply"
                  >
                    <Icon name="close" color="muted" size={16} />
                  </Pressable>
                </View>
              ) : null}
              {sendFailed ? (
                <Text style={[textStyle('label', '500'), { color: colors.danger }]} testID="comments-send-failed">
                  {t('comments.sendFailed')}
                </Text>
              ) : null}
              {mention.people.length > 0 && mention.query !== null ? (
                <MentionSuggestions people={mention.people} query={mention.query} onPick={mention.pick} />
              ) : null}
              <View style={styles.inputRow}>
                <Avatar name={myName ?? ''} uri={myAvatarUrl} size="feed" decorative />
                <TextInput
                  ref={input}
                  onChangeText={mention.input.onChangeText}
                  onSelectionChange={mention.input.onSelectionChange}
                  onFocus={() => {
                    focused.current = true;
                    keepEnd();
                  }}
                  onBlur={() => {
                    focused.current = false;
                  }}
                  placeholder={replyTo ? t('comments.replyPlaceholder') : t('comments.placeholder')}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={replyTo ? t('comments.replyPlaceholder') : t('comments.placeholder')}
                  maxLength={COMMENT_MAX}
                  multiline
                  style={[textStyle('bodyMedium', '400'), styles.input]}
                  testID="comments-input"
                >
                  {mention.input.children}
                </TextInput>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('comments.send')}
                  accessibilityState={{ disabled: body === null || isSending }}
                  disabled={body === null || isSending}
                  onPress={() => void send()}
                  style={[styles.send, body === null || isSending ? styles.sendDisabled : null]}
                  testID="comments-send"
                >
                  {isSending ? (
                    <ActivityIndicator color={colors.surface} />
                  ) : (
                    <Icon name="send" color="surface" size={16} />
                  )}
                </Pressable>
              </View>
              {left <= COUNTER_FROM ? (
                <Text style={[textStyle('caption', '500'), styles.counter]} testID="comments-counter">
                  {t('comments.left', { count: left })}
                </Text>
              ) : null}
            </View>
          ) : null}

          <Dialog
            visible={deleting !== null}
            onClose={() => setDeleting(null)}
            title={t('comments.deleteTitle')}
            message={t('comments.deleteBody')}
            testID="comments-delete-dialog"
          >
            <DangerButton
              label={t('comments.delete')}
              onPress={() => {
                if (deleting) onDelete(deleting.id);
                setDeleting(null);
              }}
              testID="comments-delete-confirm"
            />
          </Dialog>
        </KeyboardAvoidingView>
        {zoom.layer}
      </PhotoZoomContext.Provider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xxl },
  center: { textAlign: 'center' },
  list: { paddingTop: space.md, paddingHorizontal: space.xl, paddingBottom: space.lg },
  empty: { color: colors.muted, marginTop: space.xxl },
  // A moment's page: the post spans the screen as in the timeline; the thread keeps the side margins.
  momentList: { paddingTop: 0, paddingHorizontal: 0 },
  moment: { paddingBottom: space.md },
  momentThread: { paddingHorizontal: space.xl },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: space.xs,
    paddingHorizontal: space.md + 2,
    ...shadow.card,
  },
  inputBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: space.sm + 2,
    paddingHorizontal: space.lg,
    gap: space.sm,
  },
  replying: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  replyingText: { flex: 1, color: colors.muted },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm + 2 },
  input: {
    flex: 1,
    minHeight: sizes.minTap,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.background,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    color: colors.ink,
  },
  send: {
    width: sizes.roundButton,
    height: sizes.roundButton,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: DISABLED_OPACITY },
  counter: { alignSelf: 'flex-end', color: colors.muted },
});
