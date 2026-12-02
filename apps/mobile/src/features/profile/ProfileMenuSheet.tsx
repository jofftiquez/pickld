import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/components/icons';
import { OptionRow } from '@/features/moment/OptionRow';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

export type ProfileMenuSheetProps = {
  visible: boolean;
  onClose: () => void;
  onOpenInvite?: () => void;
  /** Codes left to give, shown on the Invite friends row. */
  invitesLeft?: number;
  onOpenStickers?: () => void;
  onOpenSettings?: () => void;
};

type Row = { key: string; icon: IconName; label: string; value?: string; hint?: string; onPress: () => void };

/**
 * My profile's menu (Joff, after Instagram's ☰): Invite friends, Stickers and Settings, moved off the page so the
 * grid starts higher. A row closes the sheet first and opens its page once the sheet is gone, since iOS can't
 * show a new screen over a closing modal.
 */
export function ProfileMenuSheet({
  visible,
  onClose,
  onOpenInvite,
  invitesLeft,
  onOpenStickers,
  onOpenSettings,
}: ProfileMenuSheetProps) {
  const { t } = useTranslation();
  const pending = useRef<(() => void) | null>(null);
  const rows: Row[] = [];
  if (onOpenInvite) {
    const value = invitesLeft === undefined ? undefined : t('invite.rowLeft', { count: invitesLeft });
    rows.push({ key: 'invite', icon: 'send', label: t('invite.rowTitle'), value, onPress: onOpenInvite });
  }
  if (onOpenStickers) {
    const hint = t('profile.stickersHint');
    rows.push({ key: 'stickers', icon: 'stickers', label: t('profile.stickers'), hint, onPress: onOpenStickers });
  }
  if (onOpenSettings)
    rows.push({ key: 'settings', icon: 'settings', label: t('settings.open'), onPress: onOpenSettings });

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const open = pending.current;
        pending.current = null;
        open?.();
      }}
      accessibilityLabel={t('profile.menu')}
      testID="profile-menu-sheet"
    >
      <Text accessibilityRole="header" style={[textStyle('body', '700'), styles.title]}>
        {t('profile.menu')}
      </Text>
      {rows.map((row, i) => (
        <OptionRow
          key={row.key}
          icon={row.icon}
          label={row.label}
          accessibilityLabel={row.value ? `${row.label}, ${row.value}` : row.label}
          accessibilityHint={row.hint}
          onPress={() => {
            pending.current = row.onPress;
            onClose();
          }}
          trailing={
            <View style={styles.trailing}>
              {row.value ? <Text style={[textStyle('bodyMedium'), styles.value]}>{row.value}</Text> : null}
              <Icon name="chevronRight" color="chevron" size={16} />
            </View>
          }
          divider={i < rows.length - 1}
          testID={`profile-menu-${row.key}`}
        />
      ))}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.ink, paddingBottom: space.xs },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  value: { color: colors.muted },
});
