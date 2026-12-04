import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { useLargeText } from '@/lib/useLargeText';
import { textStyle } from '@/theme/text';
import { colors, sizes, space } from '@/theme/tokens';

import { FollowButton } from './FollowButton';
import { followAction } from './profileModel';
import type { FollowListRow } from './useFollowList';

export type FollowRowProps = {
  row: FollowListRow;
  /** Their signed avatar; initials without it. */
  avatarUrl?: string | null;
  /** The row is the viewer: no follow button. */
  isViewer: boolean;
  divider: boolean;
  onOpen: () => void;
  onToggleReading: () => void;
  /** The owner's Readers list only: a ··· that opens Mute, Remove reader and Block (ReaderSheet). */
  onMore?: () => void;
  disabled?: boolean;
};

/** One person in Readers & authors (Readers): avatar, name, @username and their Read / Read back / Reading button. */
export function FollowRow({
  row,
  avatarUrl = null,
  isViewer,
  divider,
  onOpen,
  onToggleReading,
  onMore,
  disabled,
}: FollowRowProps) {
  const { t } = useTranslation();
  const large = useLargeText();
  const [pressed, setPressed] = useState(false);
  return (
    <View
      style={[styles.row, large && styles.rowWrap, divider ? styles.divider : null]}
      testID={`follow-row-${row.username}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('readers.row', { name: row.display_name, username: row.username })}
        accessibilityHint={t('readers.openHint')}
        onPress={onOpen}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={[styles.person, large && styles.personLarge, pressed ? { opacity: PRESSED_OPACITY } : null]}
        testID={`follow-row-${row.username}-open`}
      >
        <Avatar name={row.display_name} uri={avatarUrl} size="header" decorative />
        <View style={styles.names}>
          <Text style={[textStyle('body', '600'), { color: colors.ink }]} numberOfLines={1}>
            {row.display_name}
          </Text>
          <Text style={[textStyle('label', '500'), { color: colors.muted }]} numberOfLines={1}>
            {t('profile.username', { username: row.username })}
          </Text>
        </View>
      </Pressable>
      {isViewer ? null : (
        <FollowButton
          action={followAction({ reading: row.is_following, readsYou: row.follows_viewer, requested: row.requested })}
          name={row.display_name}
          onPress={onToggleReading}
          disabled={disabled}
          testID={`follow-row-${row.username}-button`}
        />
      )}
      {onMore ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('readers.more', { name: row.display_name })}
          onPress={onMore}
          style={({ pressed }) => [styles.more, pressed ? { opacity: PRESSED_OPACITY } : null]}
          testID={`follow-row-${row.username}-more`}
        >
          <Icon name="more" color="muted" size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 1 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  // Large text: the Read button wraps below, so the name isn't cut to one letter (D-37).
  rowWrap: { flexWrap: 'wrap', rowGap: space.sm },
  personLarge: { flexBasis: '100%' },
  person: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: sizes.minTap },
  names: { flex: 1, gap: 1 },
  // Tucked against the row's edge, still a full 44 pt target.
  more: {
    minWidth: sizes.minTap,
    minHeight: sizes.minTap,
    marginHorizontal: -space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
