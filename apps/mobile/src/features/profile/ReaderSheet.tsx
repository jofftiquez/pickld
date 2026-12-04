import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { OptionRow } from '@/features/moment/OptionRow';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

export type ReaderSheetProps = {
  visible: boolean;
  /** The reader the sheet is about; kept while the sheet slides away. */
  reader: { name: string; reading: boolean; muted: boolean };
  onClose: () => void;
  onToggleMute: () => void;
  onRemove: () => void;
  onBlock: () => void;
};

/**
 * A reader's ··· on your own Readers list (after Polarsteps): Mute (only for someone you also read, since mute
 * takes their posts out of your timelines), Remove reader and Block, so each is one tap from the list.
 * Remove and Block open their confirmation once the sheet is gone, since iOS can't show a dialog over a
 * closing modal.
 */
export function ReaderSheet({ visible, reader, onClose, onToggleMute, onRemove, onBlock }: ReaderSheetProps) {
  const { t } = useTranslation();
  const pending = useRef<(() => void) | null>(null);
  const name = reader.name;
  const closeThen = (action: () => void) => {
    pending.current = action;
    onClose();
  };
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const run = pending.current;
        pending.current = null;
        run?.();
      }}
      accessibilityLabel={name}
      testID="reader-sheet"
    >
      <Text accessibilityRole="header" style={[textStyle('body', '700'), styles.title]} numberOfLines={1}>
        {name}
      </Text>
      {reader.reading ? (
        <OptionRow
          icon={reader.muted ? 'eye' : 'eyeOff'}
          label={reader.muted ? t('profile.unmute', { name }) : t('profile.mute', { name })}
          accessibilityHint={reader.muted ? t('profile.unmuteHint') : t('profile.muteHint')}
          onPress={() => closeThen(onToggleMute)}
          testID="reader-sheet-mute"
        />
      ) : null}
      <OptionRow
        icon="userMinus"
        tone="danger"
        label={t('readers.remove')}
        accessibilityHint={t('readers.removeHint')}
        onPress={() => closeThen(onRemove)}
        testID="reader-sheet-remove"
      />
      <OptionRow
        icon="block"
        tone="danger"
        label={t('readers.block', { name })}
        accessibilityHint={t('readers.blockHint')}
        onPress={() => closeThen(onBlock)}
        divider={false}
        testID="reader-sheet-block"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.ink, paddingBottom: space.xs },
});
