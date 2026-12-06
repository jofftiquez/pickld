import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { hitSlopFor } from '@/lib/hitSlop';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import type { FinishStep, FinishSteps } from './finishJar';

const STEPS: readonly FinishStep[] = ['lid', 'people'];
const CLOSE_BOX = 20 + 2 * space.xs;

export type FinishJarCardProps = {
  steps: FinishSteps;
  onOpen: (step: FinishStep) => void;
  onDismiss: () => void;
};

/**
 * Finish your jar (design study #6): the two setup steps that no longer stand between a new account and its first
 * photo. Each row opens its screen and ticks off once saved or skipped; ✕ hides the card for good. No progress
 * count, no nagging: it only shows on Today after the first moment.
 */
export function FinishJarCard({ steps, onOpen, onDismiss }: FinishJarCardProps) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState<string | null>(null);
  const down = (key: string) => (pressed === key ? { opacity: PRESSED_OPACITY } : null);
  return (
    <Card style={styles.card} testID="finish-jar">
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
            {t('finishJar.title')}
          </Text>
          <Text style={[textStyle('label', '500'), { color: colors.muted }]}>{t('finishJar.body')}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('finishJar.dismiss')}
          onPress={onDismiss}
          onPressIn={() => setPressed('dismiss')}
          onPressOut={() => setPressed(null)}
          hitSlop={hitSlopFor(CLOSE_BOX, CLOSE_BOX)}
          style={[styles.close, down('dismiss')]}
          testID="finish-jar-dismiss"
        >
          <Icon name="close" color="muted" size={20} />
        </Pressable>
      </View>
      {STEPS.map((step) => {
        const done = steps[step];
        const label = t(`finishJar.${step}`);
        return (
          <Pressable
            key={step}
            accessibilityRole="button"
            accessibilityLabel={done ? t('finishJar.doneLabel', { step: label }) : label}
            accessibilityState={{ checked: done }}
            onPress={() => onOpen(step)}
            onPressIn={() => setPressed(step)}
            onPressOut={() => setPressed(null)}
            style={[styles.row, down(step)]}
            testID={`finish-jar-${step}`}
          >
            <View style={[styles.tick, done ? styles.tickDone : null]}>
              {done ? <Icon name="check" color="surface" size={14} /> : null}
            </View>
            <Text style={[textStyle('bodyMedium', '600'), { color: done ? colors.muted : colors.ink }, styles.rowText]}>
              {label}
            </Text>
            <Icon name="chevronRight" color="chevron" size={20} />
          </Pressable>
        );
      })}
    </Card>
  );
}

const TICK = 22;

const styles = StyleSheet.create({
  card: { gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, marginBottom: space.xs },
  headText: { flex: 1, gap: 2 },
  close: { padding: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: sizes.minTap },
  rowText: { flex: 1 },
  tick: {
    width: TICK,
    height: TICK,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickDone: { backgroundColor: colors.brand, borderColor: colors.brand },
});
