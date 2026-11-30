import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { SecondaryButton } from '@/components/SecondaryButton';
import { Toggle } from '@/components/Toggle';
import { OptionRow } from '@/features/moment/OptionRow';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

import type { Relationship } from './profileModel';

export type RelationshipSheetProps = {
  visible: boolean;
  /** Whose profile it is, e.g. "Mika Reyes". */
  name: string;
  relationship: Pick<Relationship, 'reading' | 'readsYou' | 'requested'>;
  /** They are on the viewer's Close friends list (0179). */
  closeFriend: boolean;
  /** The last Close friends change didn't save. */
  failedSave?: boolean;
  onClose: () => void;
  onToggleCloseFriend: (on: boolean) => void;
  /** Read back, Stop reading or Cancel request, as the profile's pill did before the menu. */
  onToggleReading: () => void;
};

/**
 * The menu under a profile's Reading (or Read back) pill: the Close friends switch, which only works for
 * someone who reads you (the database refuses anyone else), and the reading action. No design of its own
 * (MomentOptions' rows).
 */
export function RelationshipSheet({
  visible,
  name,
  relationship,
  closeFriend,
  failedSave = false,
  onClose,
  onToggleCloseFriend,
  onToggleReading,
}: RelationshipSheetProps) {
  const { t } = useTranslation();
  const canAdd = relationship.readsYou;
  const readingRow = relationship.reading
    ? ({ key: 'stopReading', icon: 'close', tone: 'danger', hint: t('relationship.stopReadingHint') } as const)
    : relationship.requested
      ? ({ key: 'cancelRequest', icon: 'close', tone: 'default', hint: t('follow.requestedHint') } as const)
      : ({ key: 'readBack', icon: 'plus', tone: 'default', hint: t('follow.readBackHint') } as const);
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      accessibilityLabel={t('relationship.title', { name })}
      testID="relationship-sheet"
    >
      <Text accessibilityRole="header" style={[textStyle('body', '700'), styles.title]}>
        {t('relationship.title', { name })}
      </Text>
      <OptionRow
        icon="star"
        label={t('relationship.closeFriends')}
        accessibilityRole="switch"
        checked={closeFriend}
        accessibilityHint={t(canAdd ? 'relationship.closeFriendsBody' : 'relationship.closeFriendsNeedsReader')}
        onPress={() => onToggleCloseFriend(!closeFriend)}
        // Someone already on the list can always come off it.
        disabled={!canAdd && !closeFriend}
        trailing={
          <Toggle value={closeFriend} onValueChange={() => {}} accessibilityLabel={t('relationship.closeFriends')} />
        }
        divider={false}
        testID="relationship-close-friends"
      />
      <Text style={[textStyle('bodySmall'), styles.note]} importantForAccessibility="no" accessibilityElementsHidden>
        {t(canAdd ? 'relationship.closeFriendsBody' : 'relationship.closeFriendsNeedsReader')}
      </Text>
      {failedSave ? (
        <Text accessibilityRole="alert" style={[textStyle('bodySmall', '600'), styles.error]}>
          {t('relationship.failedSave')}
        </Text>
      ) : null}
      <OptionRow
        icon={readingRow.icon}
        tone={readingRow.tone}
        label={t(`relationship.${readingRow.key}`)}
        accessibilityHint={readingRow.hint}
        onPress={() => {
          onClose();
          onToggleReading();
        }}
        divider={false}
        testID={`relationship-${readingRow.key}`}
      />
      <View style={styles.cancel}>
        <SecondaryButton label={t('common.cancel')} onPress={onClose} testID="relationship-cancel" />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.ink, paddingBottom: space.xs },
  note: {
    color: colors.muted,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  error: { color: colors.danger, paddingTop: space.sm },
  cancel: { marginTop: space.sm + 2 },
});
