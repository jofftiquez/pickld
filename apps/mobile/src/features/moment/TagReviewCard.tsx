import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { textStyle } from '@/theme/text';
import { colors, radius, space } from '@/theme/tokens';

export type TagReviewCardProps = {
  /** The author's first name. */
  name: string;
  /** `open`: not answered yet; `added`: on the viewer's Together page; `declined`: the author took it back. */
  state: 'open' | 'added' | 'declined';
  busy?: boolean;
  onAdd: () => void;
  /** Asks first (RemoveTagDialog), then takes the viewer's tag off the moment. */
  onRemove: () => void;
  /** Takes it off the viewer's Together page; the tag stays. */
  onTakeOff: () => void;
};

/**
 * What the tagged person sees on a moment they're tagged in (0191; as on Instagram): "Dale tagged you" with
 * Add to profile and Remove tag until they answer, then a quiet line saying it's on their profile. Adding is
 * enough: the author agreed when they tagged them.
 */
export function TagReviewCard({ name, state, busy = false, onAdd, onRemove, onTakeOff }: TagReviewCardProps) {
  const { t } = useTranslation();
  if (state !== 'open') {
    return (
      <View style={styles.line} testID={`moment-tag-${state}`}>
        {state === 'added' ? (
          <View style={styles.line} accessible>
            <Icon name="check" color="brandText" size={16} />
            <Text style={[textStyle('bodySmall', '600'), { color: colors.brandText }]}>{t('tagAnswer.added')}</Text>
          </View>
        ) : null}
        {state === 'added' ? (
          <Pressable
            onPress={onTakeOff}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={t('tagAnswer.takeOff')}
            accessibilityHint={t('tagAnswer.takeOffHint', { name })}
            hitSlop={space.md}
            testID="moment-tag-take-off"
          >
            <Text style={[textStyle('bodySmall', '700'), { color: colors.brandLink }]}>{t('tagAnswer.takeOff')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onRemove}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('tagAnswer.removeTag')}
          accessibilityHint={t('tagAnswer.removeHint', { name })}
          hitSlop={space.md}
          testID="moment-remove-tag"
        >
          <Text style={[textStyle('bodySmall', '700'), { color: colors.danger }]}>{t('tagAnswer.removeTag')}</Text>
        </Pressable>
      </View>
    );
  }
  // Compact (one line of words, one row of pills), so the like and comment buttons under it stay on screen.
  return (
    <View style={styles.card} testID="moment-tag-review">
      <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>
        <Text style={[textStyle('bodySmall', '700'), { color: colors.ink }]}>{t('tagAnswer.title', { name })}</Text>
        {` · ${t('tagAnswer.body')}`}
      </Text>
      <View style={styles.buttons}>
        <PillButton
          label={t('tagAnswer.add')}
          accessibilityHint={t('tagAnswer.addHint')}
          onPress={onAdd}
          disabled={busy}
          testID="moment-tag-add"
        />
        <PillButton
          variant="subtle"
          label={t('tagAnswer.removeTag')}
          accessibilityHint={t('tagAnswer.removeHint', { name })}
          onPress={onRemove}
          disabled={busy}
          testID="moment-tag-remove"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    borderRadius: radius.tagCard,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
    paddingVertical: space.sm + 2,
    paddingHorizontal: space.md,
  },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md },
});
