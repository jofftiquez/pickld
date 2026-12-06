import { Image } from 'expo-image';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { formatWeekday } from '@/lib/format';
import { useLargeText } from '@/lib/useLargeText';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, slots, space } from '@/theme/tokens';

import { FollowButton } from '../profile/FollowButton';
import type { NotificationEntry } from './notificationsModel';
import { photoSource } from '@/lib/image/photoCache';

export type NotificationRowProps = {
  entry: NotificationEntry;
  /** Short age, already formatted ("12m", "Sun"). */
  age: string;
  avatarUrl: string | null;
  thumbUrl: string | null;
  /** New reader or friend joined, and the viewer doesn't read them yet: Read back / Read. */
  follow: 'read' | 'readBack' | null;
  divider: boolean;
  onOpen: (() => void) | null;
  onFollow: () => void;
  /** A request to read you (0176): Approve or Decline in the row. */
  onAnswer?: (approve: boolean) => void;
  /** A tag (0191): `open` offers Add to profile and Remove under the sentence; `added` says it's on their profile. */
  tag?: 'open' | 'added' | 'declined';
  /** Add to profile (true) or Remove (false) on an open tag. */
  onTagAnswer?: (add: boolean) => void;
  locale: string;
};

type SentenceKey =
  | 'notifications.newReader'
  | 'notifications.friendJoined'
  | 'notifications.like'
  | 'notifications.likeTwo'
  | 'notifications.likeMany'
  | 'notifications.comment'
  | 'notifications.commentPlain'
  | 'notifications.commentMoment'
  | 'notifications.commentMomentPlain'
  | 'notifications.reply'
  | 'notifications.replyPlain'
  | 'notifications.fullJar'
  | 'notifications.fullJarPlain'
  | 'notifications.removed'
  | 'notifications.appealDecided'
  | 'notifications.admitted'
  | 'notifications.inviteJoined'
  | 'notifications.tag'
  | 'notifications.commentMention'
  | 'notifications.commentMentionPlain'
  | 'notifications.readerRequest'
  | 'notifications.readerApproved'
  | 'notifications.togetherRequest'
  | 'notifications.togetherAdded';

/** The sentence for an entry, with <bold> parts, as a translation key and its values. */
function sentence(
  entry: NotificationEntry,
  t: (k: string, o?: Record<string, unknown>) => string,
  locale: string,
): { key: SentenceKey; values: Record<string, string | number> } {
  const name = entry.actors[0]?.display_name ?? t('notifications.someone');
  const weekday = entry.jarDate ? formatWeekday(entry.jarDate, locale) : null;
  switch (entry.type) {
    case 'new_reader':
      return { key: 'notifications.newReader', values: { name } };
    case 'friend_joined':
      return { key: 'notifications.friendJoined', values: { name } };
    case 'like': {
      const what = entry.momentId
        ? t('notifications.yourMoment')
        : weekday
          ? t('notifications.yourJar', { weekday })
          : t('notifications.yourJarPlain');
      // People, not likes: someone who liked twice is still one person. One alone is just "Aya liked …"
      // (English plurals read 0 as "others", which said "Aya and 0 others").
      const second = entry.actors[1];
      if (!second) return { key: 'notifications.like', values: { name, what } };
      if (entry.actors.length === 2) {
        return { key: 'notifications.likeTwo', values: { name, other: second.display_name, what } };
      }
      return { key: 'notifications.likeMany', values: { name, what, count: entry.actors.length - 1 } };
    }
    case 'comment':
    case 'reply': {
      const comment = entry.type === 'comment';
      // A comment in a moment's own thread (0068, D-51).
      if (comment && entry.momentId) {
        return entry.commentBody
          ? { key: 'notifications.commentMoment', values: { name, body: entry.commentBody } }
          : { key: 'notifications.commentMomentPlain', values: { name } };
      }
      if (entry.commentBody) {
        return {
          key: comment ? 'notifications.comment' : 'notifications.reply',
          values: { name, body: entry.commentBody },
        };
      }
      return { key: comment ? 'notifications.commentPlain' : 'notifications.replyPlain', values: { name } };
    }
    case 'full_jar':
      return weekday
        ? { key: 'notifications.fullJar', values: { weekday, count: slots.length, max: slots.length } }
        : { key: 'notifications.fullJarPlain', values: { count: slots.length, max: slots.length } };
    case 'removed':
      return { key: 'notifications.removed', values: {} };
    case 'appeal_decided':
      return { key: 'notifications.appealDecided', values: {} };
    case 'admitted':
      return { key: 'notifications.admitted', values: {} };
    case 'invite_joined':
      return { key: 'notifications.inviteJoined', values: { name } };
    case 'tag':
      return { key: 'notifications.tag', values: { name } };
    case 'comment_mention':
      // A mention in a comment (0196): what they said, as on a reply.
      return entry.commentBody
        ? { key: 'notifications.commentMention', values: { name, body: entry.commentBody } }
        : { key: 'notifications.commentMentionPlain', values: { name } };
    case 'reader_request':
      return { key: 'notifications.readerRequest', values: { name } };
    case 'reader_approved':
      return { key: 'notifications.readerApproved', values: { name } };
    case 'together_request':
      return { key: 'notifications.togetherRequest', values: { name } };
    case 'together_added':
      return { key: 'notifications.togetherAdded', values: { name } };
  }
}

/** One Notifications row (Notifications): avatar or icon, the sentence and its age, then a thumbnail, a
 * Read / Read back button, or Decline and Approve on a request to read you (0176). The whole row opens the related screen. */
export function NotificationRow({
  entry,
  age,
  avatarUrl,
  thumbUrl,
  follow,
  divider,
  onOpen,
  onFollow,
  onAnswer,
  tag,
  onTagAnswer,
  locale,
}: NotificationRowProps) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  const large = useLargeText();
  const { key, values } = sentence(entry, t as unknown as (k: string, o?: Record<string, unknown>) => string, locale);
  // Plain text for screen readers: the same sentence without the <bold> tags.
  const spoken = t(key, values).replace(/<\/?bold>/g, '');
  const actor = entry.actors[0];
  const icon =
    entry.type === 'full_jar' || entry.type === 'admitted'
      ? 'jars'
      : entry.type === 'removed' || entry.type === 'appeal_decided'
        ? 'warning'
        : null;

  return (
    <View
      style={[styles.row, (large || tag) && styles.rowWrap, divider ? styles.divider : null]}
      testID={`notification-${entry.type}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.unread ? `${t('notifications.unread')}, ` : ''}${spoken}, ${age}`}
        accessibilityHint={onOpen ? t('notifications.openHint') : undefined}
        disabled={onOpen === null}
        onPress={onOpen ?? undefined}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={[styles.main, large && styles.mainLarge, pressed ? { opacity: PRESSED_OPACITY } : null]}
        testID={`notification-${entry.key}`}
      >
        {icon ? (
          <View style={styles.iconWell}>
            <Icon name={icon} color="brandText" size={20} />
          </View>
        ) : (
          <Avatar name={actor?.display_name ?? ''} uri={avatarUrl} size="notify" decorative />
        )}
        <View style={styles.text}>
          <Text style={[textStyle('bodyMedium'), styles.sentence]}>
            <Trans
              t={t}
              i18nKey={key}
              values={values}
              components={{ bold: <Text style={textStyle('bodyMedium', '700')} /> }}
            />
          </Text>
          <Text style={[textStyle('label', '500'), { color: colors.muted }]}>{age}</Text>
        </View>
        {follow === null && thumbUrl !== null ? (
          <Image source={photoSource(thumbUrl)} style={styles.thumb} contentFit="cover" accessible={false} />
        ) : null}
      </Pressable>
      {follow !== null && actor ? (
        <FollowButton action={follow} name={actor.display_name} onPress={onFollow} testID="notification-follow" />
      ) : null}
      {entry.type === 'reader_request' && actor && onAnswer ? (
        <View style={styles.answer}>
          <PillButton
            variant="subtle"
            label={t('readers.decline')}
            accessibilityLabel={t('readers.declineA11y', { name: actor.display_name })}
            accessibilityHint={t('readers.declineHint')}
            onPress={() => onAnswer(false)}
            testID="notification-decline"
          />
          {/* Approve and Decline weigh the same: Pickld doesn't nudge either answer. */}
          <PillButton
            variant="subtle"
            label={t('readers.approve')}
            accessibilityLabel={t('readers.approveA11y', { name: actor.display_name })}
            accessibilityHint={t('readers.approveHint')}
            onPress={() => onAnswer(true)}
            testID="notification-approve"
          />
        </View>
      ) : null}
      {entry.type === 'tag' && actor && tag === 'open' && onTagAnswer ? (
        // Under the sentence, as on Instagram: the answer is one tap from the notification.
        <View style={styles.tagAnswer}>
          <PillButton
            variant="subtle"
            label={t('tagAnswer.add')}
            accessibilityLabel={t('tagAnswer.addA11y', { name: actor.display_name })}
            accessibilityHint={t('tagAnswer.addHint')}
            onPress={() => onTagAnswer(true)}
            testID="notification-tag-add"
          />
          <PillButton
            variant="subtle"
            label={t('tagAnswer.remove')}
            accessibilityLabel={t('tagAnswer.removeA11y', { name: actor.display_name })}
            onPress={() => onTagAnswer(false)}
            testID="notification-tag-remove"
          />
        </View>
      ) : entry.type === 'tag' && tag === 'added' ? (
        <View style={styles.tagAnswer} accessible testID="notification-tag-added">
          <Icon name="check" color="brandText" size={16} />
          <Text style={[textStyle('bodySmall', '600'), { color: colors.brandText }]}>{t('tagAnswer.added')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 3 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  // Large text: Read back or the photo wraps below, so the sentence keeps the row's width.
  rowWrap: { flexWrap: 'wrap', rowGap: space.sm },
  mainLarge: { flexBasis: '100%' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: sizes.minTap },
  text: { flex: 1, gap: 2 },
  answer: { flexDirection: 'row', gap: space.sm },
  // Lined up with the sentence, under the avatar's column.
  tagAnswer: {
    flexBasis: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: sizes.notifyAvatar + space.md,
  },
  sentence: { color: colors.ink, lineHeight: 19 },
  iconWell: {
    width: sizes.notifyAvatar,
    height: sizes.notifyAvatar,
    borderRadius: radius.notifyIcon,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: sizes.notifyAvatar,
    height: sizes.notifyThumbHeight,
    borderRadius: radius.thumb,
    backgroundColor: colors.photoPlaceholder,
  },
});
