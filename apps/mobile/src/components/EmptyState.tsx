import { StyleSheet, Text, View } from 'react-native';

import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import { Icon } from './Icon';
import type { IconName } from './icons';
import { JarGraphic } from './JarGraphic';
import { PillButton } from './PillButton';
import { PullToRefreshHint } from './PullToRefreshHint';

export type EmptyStateProps = {
  /** An icon in a tinted circle, or `jar` for the empty jar graphic. */
  illustration: IconName | 'jar';
  title: string;
  /** One short line, only when the title alone leaves a new user asking what goes here or what to do. */
  body?: string;
  /** What to do next, when there is something (Find people, Add a moment). */
  action?: { label: string; onPress: () => void; accessibilityHint?: string; testID?: string };
  /** The list refreshes when pulled down: adds the muted "Pull down to refresh" hint. */
  refreshable?: boolean;
  testID?: string;
};

/**
 * An empty list (D-87): a small illustration, a short title, at most one short line, an action where one exists,
 * and on lists that refresh when pulled, a hint saying so. Put it inside the refreshable scroll so pulling works.
 */
export function EmptyState({ illustration, title, body, action, refreshable = false, testID }: EmptyStateProps) {
  return (
    <View style={styles.root} testID={testID}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {illustration === 'jar' ? (
          <JarGraphic count={0} size={sizes.emptyJar} decorative />
        ) : (
          <View style={styles.well}>
            <Icon name={illustration} color="brandText" size={24} />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <Text accessibilityRole="header" style={[textStyle('sectionTitle', '700'), styles.title]}>
          {title}
        </Text>
        {body ? <Text style={[textStyle('bodyMedium'), styles.body]}>{body}</Text> : null}
      </View>
      {action ? (
        <View style={styles.action}>
          <PillButton
            label={action.label}
            accessibilityHint={action.accessibilityHint}
            onPress={action.onPress}
            testID={action.testID}
          />
        </View>
      ) : null}
      {refreshable ? <PullToRefreshHint testID={testID ? `${testID}-refresh-hint` : undefined} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.xxl,
    paddingBottom: space.xl,
    paddingHorizontal: space.xl,
  },
  text: { alignItems: 'center', gap: space.sm },
  well: {
    width: sizes.emptyWell,
    height: sizes.emptyWell,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  title: { color: colors.ink, textAlign: 'center' },
  body: { color: colors.inkSoft, textAlign: 'center' },
  action: { marginTop: space.sm, maxWidth: '100%' },
});
