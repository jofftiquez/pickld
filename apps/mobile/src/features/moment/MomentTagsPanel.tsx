import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { firstName } from '@/features/jar/shareJar';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

import type { MomentTag } from './momentTags';
import type { TogetherAction, TogetherRow } from './momentTogether';

export type MomentTagsPanelProps = {
  momentId: string;
  /** The jar's owner and the viewer: the author answers Together requests, the person tagged asks. */
  authorId: string;
  authorName: string;
  viewerId: string;
  /** Tags the viewer may see on this moment (0172): they link to profiles. */
  tags: readonly MomentTag[];
  onOpenProfile?: (username: string) => void;
  /** The viewer, tagged on the moment, takes their tag off. */
  onRemoveTag?: (momentId: string) => void;
  removingTag?: boolean;
  /** Together rows the viewer may see on this moment (0177): their own as the tagged person, all as author. */
  together: readonly TogetherRow[];
  /** Asks, answers or takes a Together moment off. */
  onTogether?: (action: TogetherAction) => void;
  togetherBusy?: boolean;
  /** The last Together action failed. */
  togetherFailed?: boolean;
};

/**
 * Under a moment in the viewer: who is tagged (each a link to their profile), the viewer's Remove my tag, and
 * Together (0177): the person tagged asks to show it on their profile, the author approves or declines. Moved
 * unchanged from Moment detail; the tagging rework owns its design.
 */
export function MomentTagsPanel({
  momentId,
  authorId,
  authorName: fullAuthorName,
  viewerId,
  tags: momentTags,
  onOpenProfile,
  onRemoveTag,
  removingTag = false,
  together: togetherRows,
  onTogether,
  togetherBusy = false,
  togetherFailed = false,
}: MomentTagsPanelProps) {
  const { t } = useTranslation();
  const moment = { id: momentId };
  const data = { viewerId };
  const viewerTagged = momentTags.some((tag) => tag.userId === viewerId);
  const isAuthor = authorId === viewerId;
  const myTogether = togetherRows.find((r) => r.user_id === viewerId);
  const authorName = firstName(fullAuthorName);
  // As author: requests and approvals, each with the tagged person's username (the author sees every tag).
  const authorTogether = isAuthor
    ? togetherRows.flatMap((r) => {
        const tag = momentTags.find((x) => x.userId === r.user_id);
        return tag && r.status !== 'declined' ? [{ row: r, username: tag.username }] : [];
      })
    : [];
  if (momentTags.length === 0 && authorTogether.length === 0 && !togetherFailed) return null;

  return (
    <View style={styles.panel}>
      {momentTags.length > 0 ? (
        <View style={styles.tagged} testID="moment-tagged">
          <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]}>{t('moment.tags.label')}</Text>
          {momentTags.map((tag) => (
            <Pressable
              key={tag.userId}
              onPress={() => onOpenProfile?.(tag.username)}
              accessibilityRole="link"
              accessibilityLabel={t('moment.tags.open', { username: tag.username })}
              hitSlop={space.sm}
              style={styles.tagChip}
              testID={`moment-tag-${tag.username}`}
            >
              <Text style={[textStyle('bodySmall', '700'), { color: colors.brandLink }]}>@{tag.username}</Text>
            </Pressable>
          ))}
          {viewerTagged && onRemoveTag ? (
            <Pressable
              onPress={() => onRemoveTag(moment.id)}
              disabled={removingTag}
              accessibilityRole="button"
              accessibilityLabel={t('moment.tags.remove')}
              accessibilityHint={t('moment.tags.removeHint')}
              hitSlop={space.sm}
              style={styles.tagChip}
              testID="moment-remove-tag"
            >
              <Text style={[textStyle('bodySmall', '700'), { color: colors.danger }]}>
                {removingTag ? t('moment.tags.removing') : t('moment.tags.remove')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {onTogether && viewerTagged && !isAuthor && myTogether?.status !== 'declined' ? (
        <View style={styles.tagged} testID="moment-together">
          {myTogether === undefined ? (
            <Pressable
              onPress={() => onTogether({ kind: 'request', momentId: moment.id })}
              disabled={togetherBusy}
              accessibilityRole="button"
              accessibilityLabel={t('moment.together.add')}
              accessibilityHint={t('moment.together.addHint', { name: authorName })}
              hitSlop={space.sm}
              style={styles.togetherChip}
              testID="moment-together-add"
            >
              <Text style={[textStyle('bodySmall', '700'), { color: colors.brandLink }]}>
                {t('moment.together.add')}
              </Text>
            </Pressable>
          ) : myTogether.status === 'requested' ? (
            <Pressable
              onPress={() => onTogether({ kind: 'remove', momentId: moment.id, userId: data.viewerId })}
              disabled={togetherBusy}
              accessibilityRole="button"
              accessibilityLabel={t('moment.together.asked', { name: authorName })}
              accessibilityHint={t('moment.together.askedHint', { name: authorName })}
              hitSlop={space.sm}
              style={styles.togetherChip}
              testID="moment-together-asked"
            >
              <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]}>
                {t('moment.together.asked', { name: authorName })}
              </Text>
            </Pressable>
          ) : (
            <>
              <Text style={[textStyle('bodySmall', '600'), { color: colors.brandText }]} testID="moment-together-added">
                {t('moment.together.added')}
              </Text>
              <Pressable
                onPress={() => onTogether({ kind: 'remove', momentId: moment.id, userId: data.viewerId })}
                disabled={togetherBusy}
                accessibilityRole="button"
                accessibilityLabel={t('moment.together.takeOff')}
                accessibilityHint={t('moment.together.takeOffHint', { name: authorName })}
                hitSlop={space.sm}
                style={styles.togetherChip}
                testID="moment-together-take-off"
              >
                <Text style={[textStyle('bodySmall', '700'), { color: colors.danger }]}>
                  {t('moment.together.takeOff')}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      ) : null}
      {onTogether && authorTogether.length > 0 ? (
        <View style={styles.togetherList} testID="moment-together-author">
          {authorTogether.map(({ row, username }) => (
            <View
              key={row.user_id}
              // A request's sentence takes its own line, so Approve and Decline stay side by side under it.
              style={row.status === 'requested' ? styles.togetherList : styles.tagged}
              testID={`moment-together-${username}`}
            >
              <Text style={[textStyle('bodySmall', '600'), styles.togetherText]}>
                {row.status === 'requested'
                  ? t('moment.together.requested', { username })
                  : t('moment.together.onTheirs', { username })}
              </Text>
              {row.status === 'requested' ? (
                <View style={styles.tagged}>
                  <Pressable
                    onPress={() =>
                      onTogether({ kind: 'answer', momentId: moment.id, userId: row.user_id, approve: true })
                    }
                    disabled={togetherBusy}
                    accessibilityRole="button"
                    accessibilityLabel={t('moment.together.approveA11y', { username })}
                    hitSlop={space.sm}
                    style={styles.togetherChip}
                    testID={`moment-together-approve-${username}`}
                  >
                    <Text style={[textStyle('bodySmall', '700'), { color: colors.brandLink }]}>
                      {t('moment.together.approve')}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      onTogether({ kind: 'answer', momentId: moment.id, userId: row.user_id, approve: false })
                    }
                    disabled={togetherBusy}
                    accessibilityRole="button"
                    accessibilityLabel={t('moment.together.declineA11y', { username })}
                    hitSlop={space.sm}
                    style={styles.togetherChip}
                    testID={`moment-together-decline-${username}`}
                  >
                    <Text style={[textStyle('bodySmall', '700'), { color: colors.muted }]}>
                      {t('moment.together.decline')}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => onTogether({ kind: 'remove', momentId: moment.id, userId: row.user_id })}
                  disabled={togetherBusy}
                  accessibilityRole="button"
                  accessibilityLabel={t('moment.together.takeBackA11y', { username })}
                  hitSlop={space.sm}
                  style={styles.togetherChip}
                  testID={`moment-together-remove-${username}`}
                >
                  <Text style={[textStyle('bodySmall', '700'), { color: colors.danger }]}>
                    {t('moment.together.takeBack')}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ) : null}
      {togetherFailed ? (
        <Text style={[textStyle('bodySmall'), { color: colors.danger }]} accessibilityLiveRegion="polite">
          {t('moment.together.failed')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: space.md, paddingTop: space.sm, gap: space.sm + 2 },
  tagged: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  tagChip: { paddingVertical: space.xs },
  togetherChip: { paddingVertical: space.xs },
  togetherList: { gap: space.xs },
  togetherText: { color: colors.inkSoft, flexShrink: 1 },
});
