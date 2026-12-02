import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { SecondaryButton } from '@/components/SecondaryButton';
import { parseEdits } from '@/features/edit/edits';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

import { ProfileGridTile } from './ProfileGridTile';
import type { TogetherMoment } from './useTogetherPage';

export type TogetherGridProps = {
  /** Whose profile it is, e.g. "Mika Reyes". */
  name: string;
  isOwner: boolean;
  /** Undefined while loading. */
  moments: TogetherMoment[] | undefined;
  failed: boolean;
  onRetry: () => void;
  onOpenMoment: (momentId: string, jarId: string) => void;
  tileWidth: number;
  /** Shared with the profile's other tabs, which format their tile dates the same way. */
  formatTileDate: (localDate: string) => string;
};

/**
 * A profile's Together tab (0177), beside Jars and Moments as Instagram puts tagged posts: moments other people
 * tagged this person in and agreed to show here, newest first, as a 3-column grid like the profile's. Each tile
 * names its author and opens the moment in their jar; nothing here is in this person's own jars.
 */
export function TogetherGrid({
  name,
  isOwner,
  moments,
  failed,
  onRetry,
  onOpenMoment,
  tileWidth,
  formatTileDate,
}: TogetherGridProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.root} testID="together-tab">
      <Text style={[textStyle('bodySmall'), { color: colors.muted }]} testID="together-intro">
        {isOwner ? t('together.introMine') : t('together.introOther', { name })}
      </Text>
      {failed ? (
        <View style={styles.message}>
          <Text style={[textStyle('body'), styles.centerText, { color: colors.muted }]}>{t('together.failed')}</Text>
          <SecondaryButton label={t('together.retry')} onPress={onRetry} testID="together-retry" />
        </View>
      ) : moments === undefined ? (
        <ActivityIndicator color={colors.muted} style={styles.loading} testID="together-loading" />
      ) : moments.length === 0 ? (
        <EmptyState
          illustration="photo"
          title={t('together.emptyTitle')}
          body={isOwner ? t('together.emptyMine') : undefined}
          testID="together-empty"
        />
      ) : (
        <View style={styles.grid} testID="together-grid">
          {moments.map((m) => {
            const slot = t(`slots.${m.slot}`);
            const date = formatTileDate(m.local_date);
            return (
              <ProfileGridTile
                key={m.moment_id}
                uri={m.thumbUrl}
                edits={parseEdits(m.edits)}
                stamp={{ capturedAt: new Date(m.captured_at ?? m.added_at), tz: m.tz }}
                width={tileWidth}
                title={t('together.with', { username: m.author_username })}
                detail={date}
                accessibilityLabel={t('together.tile', { slot, name: m.author_name, date })}
                accessibilityHint={t('together.openHint', { name: m.author_name })}
                onPress={() => onOpenMoment(m.moment_id, m.jar_id)}
                testID={`together-moment-${m.moment_id}`}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  message: { gap: space.md, alignItems: 'center', paddingHorizontal: space.xxl, paddingTop: space.xxl },
  centerText: { textAlign: 'center' },
  loading: { marginTop: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm - 2 },
});
