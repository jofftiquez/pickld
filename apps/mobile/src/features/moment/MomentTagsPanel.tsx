import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { firstName } from '@/features/jar/shareJar';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

import type { MomentTag } from './momentTags';
import type { TogetherAction, TogetherRow } from './momentTogether';
import { RemoveTagDialog } from './RemoveTagDialog';
import { TagReviewCard } from './TagReviewCard';

export type MomentTagsPanelProps = {
  momentId: string;
  /** The jar's owner and the viewer: the person tagged answers the tag, the author sees who added it. */
  authorId: string;
  authorName: string;
  viewerId: string;
  /** Tags the viewer may see on this moment (0172): they link to profiles. */
  tags: readonly MomentTag[];
  onOpenProfile?: (username: string) => void;
  /** The viewer, tagged on the moment, takes their tag off (asked first). */
  onRemoveTag?: (momentId: string) => void;
  removingTag?: boolean;
  /** Together rows the viewer may see on this moment (0177): their own as the tagged person, all as author. */
  together: readonly TogetherRow[];
  /** Adds it to the viewer's profile, or takes it off. */
  onTogether?: (action: TogetherAction) => void;
  togetherBusy?: boolean;
  /** The last Together action failed. */
  togetherFailed?: boolean;
};

/**
 * Under a moment in the viewer: who is tagged (each a link to their profile), the tagged person's answer (0191:
 * Add to profile or Remove tag, then a quiet line once it's on their profile), and for the author who shows it on
 * their profile, each with Remove.
 */
export function MomentTagsPanel({
  momentId,
  authorId,
  authorName: fullAuthorName,
  viewerId,
  tags,
  onOpenProfile,
  onRemoveTag,
  removingTag = false,
  together,
  onTogether,
  togetherBusy = false,
  togetherFailed = false,
}: MomentTagsPanelProps) {
  const { t } = useTranslation();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const viewerTagged = tags.some((tag) => tag.userId === viewerId);
  const isAuthor = authorId === viewerId;
  const mine = together.find((r) => r.user_id === viewerId);
  const authorName = firstName(fullAuthorName);
  // As author: who shows it on their Together page, each with their username (the author sees every tag).
  const onProfiles = isAuthor
    ? together.flatMap((r) => {
        const tag = tags.find((x) => x.userId === r.user_id);
        return tag && r.status === 'approved' ? [{ row: r, username: tag.username }] : [];
      })
    : [];
  const answering = viewerTagged && !isAuthor && onTogether !== undefined;
  if (tags.length === 0 && onProfiles.length === 0 && !togetherFailed) return null;

  return (
    <View style={styles.panel}>
      {tags.length > 0 ? (
        <View style={styles.row} testID="moment-tagged">
          <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]}>{t('moment.tags.label')}</Text>
          {tags.map((tag) => (
            <Pressable
              key={tag.userId}
              onPress={() => onOpenProfile?.(tag.username)}
              accessibilityRole="link"
              accessibilityLabel={t('moment.tags.open', { username: tag.username })}
              hitSlop={space.sm}
              style={styles.chip}
              testID={`moment-tag-${tag.username}`}
            >
              <Text style={[textStyle('bodySmall', '700'), { color: colors.brandLink }]}>@{tag.username}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {answering ? (
        <TagReviewCard
          name={authorName}
          state={mine?.status === 'approved' ? 'added' : mine?.status === 'declined' ? 'declined' : 'open'}
          busy={togetherBusy || removingTag}
          onAdd={() => onTogether({ kind: 'request', momentId })}
          onRemove={() => setConfirmRemove(true)}
          onTakeOff={() => onTogether({ kind: 'remove', momentId, userId: viewerId })}
        />
      ) : null}
      {onTogether && onProfiles.length > 0 ? (
        <View style={styles.list} testID="moment-together-author">
          {onProfiles.map(({ row, username }) => (
            <View key={row.user_id} style={styles.row} testID={`moment-together-${username}`}>
              <Text style={[textStyle('bodySmall', '600'), styles.text]}>
                {t('moment.together.onTheirs', { username })}
              </Text>
              <Pressable
                onPress={() => onTogether({ kind: 'remove', momentId, userId: row.user_id })}
                disabled={togetherBusy}
                accessibilityRole="button"
                accessibilityLabel={t('moment.together.takeBackA11y', { username })}
                hitSlop={space.sm}
                style={styles.chip}
                testID={`moment-together-remove-${username}`}
              >
                <Text style={[textStyle('bodySmall', '700'), { color: colors.danger }]}>
                  {t('moment.together.takeBack')}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {togetherFailed ? (
        <Text style={[textStyle('bodySmall'), { color: colors.danger }]} accessibilityLiveRegion="polite">
          {t('moment.together.failed')}
        </Text>
      ) : null}
      <RemoveTagDialog
        visible={confirmRemove}
        name={authorName}
        onClose={() => setConfirmRemove(false)}
        onConfirm={() => {
          setConfirmRemove(false);
          onRemoveTag?.(momentId);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { paddingHorizontal: space.md, paddingTop: space.sm, gap: space.sm + 2 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs },
  chip: { paddingVertical: space.xs },
  list: { gap: space.xs },
  text: { color: colors.inkSoft, flexShrink: 1 },
});
