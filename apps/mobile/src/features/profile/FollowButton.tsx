import { useTranslation } from 'react-i18next';

import { PillButton } from '@/components/PillButton';

import type { FollowAction } from './profileModel';

export type FollowButtonProps = {
  action: FollowAction;
  /** Whose name the screen reader hears with the button, e.g. "Mika Reyes". */
  name: string;
  onPress: () => void;
  /** The tap opens the relationship menu (Close friends, Read back, Stop reading) instead of acting at once. */
  menu?: boolean;
  disabled?: boolean;
  testID?: string;
};

/** Be a reader / Read back (brand green), Reading (subtle; tapping it stops reading) and Requested (subtle; tapping
 * it cancels the request, 0176). Copy per D-7, D-86.
 * With `menu`, a chevron follows the label and the tap opens the relationship menu.
 * The pill grows with its label and wraps to a second line rather than clipping at large text. */
export function FollowButton({ action, name, onPress, menu = false, disabled, testID }: FollowButtonProps) {
  const { t } = useTranslation();
  return (
    <PillButton
      variant={action === 'reading' || action === 'requested' ? 'subtle' : 'primary'}
      label={t(`follow.${action}`)}
      accessibilityLabel={t(`follow.${action}A11y`, { name })}
      accessibilityHint={menu ? t('follow.menuHint') : t(`follow.${action}Hint`)}
      icon={menu ? 'chevronDown' : undefined}
      iconPosition="end"
      onPress={onPress}
      disabled={disabled}
      testID={testID}
    />
  );
}
