import { useTranslation } from 'react-i18next';

import { DangerButton } from '@/components/DangerButton';
import { Dialog } from '@/components/Dialog';

export type RemoveTagDialogProps = {
  visible: boolean;
  /** The author's first name. */
  name: string;
  onClose: () => void;
  onConfirm: () => void;
};

/** Asks once before the tagged person takes their tag off a moment (0191): it can't be put back (0172). */
export function RemoveTagDialog({ visible, name, onClose, onConfirm }: RemoveTagDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={t('tagAnswer.removeTitle')}
      message={t('tagAnswer.removeMessage', { name })}
      testID="remove-tag-dialog"
    >
      <DangerButton label={t('tagAnswer.removeConfirm')} onPress={onConfirm} testID="remove-tag-confirm" />
    </Dialog>
  );
}
