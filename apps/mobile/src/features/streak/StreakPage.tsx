import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { PrimaryButton } from '@/components/PrimaryButton';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { Toggle } from '@/components/Toggle';
import { deviceLocale, formatDate } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import { growthStage, MILESTONES, nextMilestone, REST_DAYS_PER_WEEK } from './streak';
import { streakCount } from './StreakButton';
import { StreakJarArt } from './StreakJarArt';
import { StreakWeek } from './StreakWeek';
import type { StreakView } from './useStreak';

export type StreakPageProps = {
  /** Undefined while loading; null when the streak is off or no day holds a moment yet. */
  view: StreakView | null | undefined;
  /** Show my streak (Settings → Calm); false shows the Turn it on card. */
  showStreak: boolean;
  /** Streak notes, the opt-in notifications. */
  notes: boolean;
  failed?: boolean;
  insets: EdgeInsets;
  locale?: string;
  onBack: () => void;
  onRetry: () => void;
  onNotes: (on: boolean) => void;
  onHide: () => void;
  onShow: () => void;
};

/**
 * The streak page (0194; Joff): the jar's plant grows with the run, the day count, the longest run, the next
 * milestone and the badges, this week, how it works, and the Streak notes and Hide my streak switches.
 */
export function StreakPage({
  view,
  showStreak,
  notes,
  failed = false,
  insets,
  locale = deviceLocale(),
  onBack,
  onRetry,
  onNotes,
  onHide,
  onShow,
}: StreakPageProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.screen}>
      <ScreenToolbar
        topInset={insets.top}
        back={{ accessibilityLabel: t('streak.page.back'), onPress: onBack, testID: 'streak-back' }}
        title={t('streak.page.title')}
      />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingTop: space.md, paddingBottom: Math.max(insets.bottom, space.lg) + space.lg }}
        testID="streak"
      >
        <View style={styles.content}>
          {view === undefined ? (
            <View style={styles.message}>
              {failed ? (
                <>
                  <Text style={[textStyle('body'), styles.center]}>{t('streak.page.failed')}</Text>
                  <SecondaryButton label={t('streak.page.retry')} onPress={onRetry} testID="streak-retry" />
                </>
              ) : (
                <>
                  <ActivityIndicator color={colors.muted} />
                  <Text style={[textStyle('body'), styles.center]}>{t('streak.page.loading')}</Text>
                </>
              )}
            </View>
          ) : view === null ? (
            <Card style={styles.emptyCard} testID={showStreak ? 'streak-none' : 'streak-off'}>
              <StreakJarArt stage={0} size={sizes.streakArt * 0.7} />
              <Text accessibilityRole="header" style={[textStyle('cardTitle'), styles.center, { color: colors.ink }]}>
                {showStreak ? t('streak.page.noneTitle') : t('streak.page.offTitle')}
              </Text>
              <Text style={[textStyle('body'), styles.center, { color: colors.muted }]}>
                {showStreak ? t('streak.page.noneBody') : t('streak.page.offBody')}
              </Text>
              {showStreak ? null : (
                <PrimaryButton label={t('streak.page.turnOn')} onPress={onShow} testID="streak-turn-on" />
              )}
            </Card>
          ) : (
            <>
              <Hero view={view} locale={locale} />
              <Stats view={view} />
              <Milestones view={view} />
              <Card style={styles.card}>
                <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
                  {t('streak.week')}
                </Text>
                <StreakWeek week={view.streak.week} locale={locale} />
              </Card>
              <Rules />
              <Card style={styles.listCard}>
                <View style={[styles.switchRow, styles.divider]}>
                  <View
                    style={styles.rowLabel}
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  >
                    <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('streak.page.notes')}</Text>
                    <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t('streak.page.notesBody')}</Text>
                  </View>
                  <Toggle
                    value={notes}
                    onValueChange={onNotes}
                    accessibilityLabel={`${t('streak.page.notes')}. ${t('streak.page.notesBody')}`}
                    testID="streak-notes"
                  />
                </View>
                <View style={styles.hideRow}>
                  <SecondaryButton
                    label={t('streak.hide')}
                    accessibilityHint={t('streak.hideHint')}
                    onPress={onHide}
                    testID="streak-hide"
                  />
                </View>
              </Card>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** The jar with its plant, the count and what the day means now. */
function Hero({ view, locale }: { view: StreakView; locale: string }) {
  const { t } = useTranslation();
  const count = streakCount(view);
  const { streak } = view;
  const title =
    view.kind === 'paused'
      ? t('streak.pausedTitle')
      : view.kind === 'fresh'
        ? t('streak.freshTitle')
        : streak.todayKept
          ? t('streak.page.keptTitle')
          : t('streak.page.openTitle');
  const body =
    view.kind === 'paused'
      ? t('streak.pausedBody', {
          count,
          // The break's last day: it ends at the start of the next.
          date: formatDate(new Date(view.breakEnds.getTime() - 1), undefined, locale),
        })
      : view.kind === 'fresh'
        ? t('streak.freshBody', { count: streak.lastRun })
        : streak.todayKept
          ? t('streak.page.keptBody')
          : t('streak.page.openBody');
  return (
    <LinearGradient colors={[colors.brandTint, colors.surface]} style={styles.hero} testID={`streak-hero-${view.kind}`}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <StreakJarArt stage={growthStage(count)} asleep={view.kind === 'paused'} size={sizes.streakArt} />
      </View>
      <View accessible accessibilityLabel={t('streak.page.countLabel', { count })} style={styles.countRow}>
        <Text style={[textStyle('streakCount'), { color: colors.brandText }]} testID="streak-count">
          {count}
        </Text>
        <Text style={[textStyle('cardTitle', '600'), { color: colors.brandText }]}>
          {t('streak.page.unit', { count })}
        </Text>
      </View>
      <Text accessibilityRole="header" style={[textStyle('cardTitle'), styles.center, { color: colors.ink }]}>
        {title}
      </Text>
      <Text style={[textStyle('body'), styles.center, { color: colors.muted }]}>{body}</Text>
    </LinearGradient>
  );
}

/** Longest run and rest days left this week. */
function Stats({ view }: { view: StreakView }) {
  const { t } = useTranslation();
  const restUsed = view.streak.week.filter((d) => d.state === 'rest').length;
  const restLeft = Math.max(0, REST_DAYS_PER_WEEK - restUsed);
  const items = [
    { icon: 'sparkle', value: view.streak.longest, label: t('streak.page.longest', { count: view.streak.longest }) },
    { icon: 'evening', value: restLeft, label: t('streak.page.restLeft', { count: restLeft }) },
  ] as const;
  return (
    <View style={styles.stats}>
      {items.map((item) => (
        <Card key={item.icon} style={styles.stat}>
          <View accessible accessibilityLabel={`${item.value} ${item.label}`} style={styles.statInner}>
            <View style={styles.statIcon}>
              <Icon name={item.icon} size={20} color="brandText" />
            </View>
            <Text style={[textStyle('screenTitle'), { color: colors.ink }]}>{item.value}</Text>
            <Text style={[textStyle('label', '500'), { color: colors.muted }]}>{item.label}</Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

/** The next milestone's bar and a badge for each milestone, earned ones in green. */
function Milestones({ view }: { view: StreakView }) {
  const { t } = useTranslation();
  const count = streakCount(view);
  const next = nextMilestone(count);
  const before = [0, ...MILESTONES].filter((m) => m <= count).at(-1) ?? 0;
  const progress = next > before ? (count - before) / (next - before) : 0;
  return (
    <Card style={styles.card}>
      <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
        {t('streak.page.milestones')}
      </Text>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('streak.page.toNext', { count: next - count, next })}
        accessibilityValue={{ min: 0, max: next, now: count }}
      >
        <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]}>
          {t('streak.page.toNext', { count: next - count, next })}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      </View>
      <View style={styles.badges}>
        {MILESTONES.map((m) => {
          const earned = view.streak.longest >= m;
          return (
            <View
              key={m}
              accessible
              accessibilityLabel={t(earned ? 'streak.page.badgeEarned' : 'streak.page.badgeAhead', { count: m })}
              style={styles.badgeCell}
              testID={`streak-badge-${m}${earned ? '-earned' : ''}`}
            >
              <View style={[styles.badge, earned ? styles.badgeEarned : styles.badgeAhead]}>
                <Icon name="streak" size={16} color={earned ? 'brandText' : 'chevron'} filled={earned} />
                {/* a11y-fixed-size: the number inside a fixed badge; the badge's label speaks it */}
                <Text
                  allowFontScaling={false}
                  style={[textStyle('label', '800'), { color: earned ? colors.brandText : colors.muted }]}
                >
                  {m}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function Rules() {
  const { t } = useTranslation();
  const rules = [
    { key: 'day', icon: 'check' },
    { key: 'rest', icon: 'evening' },
    { key: 'break', icon: 'pause' },
    { key: 'notes', icon: 'bell' },
    { key: 'private', icon: 'lock' },
  ] as const;
  return (
    <View style={styles.rules}>
      <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
        {t('streak.rulesTitle')}
      </Text>
      {rules.map((rule) => (
        <View key={rule.key} style={styles.rule}>
          <Icon name={rule.icon} size={20} color="brandText" />
          <Text style={[textStyle('bodySmall'), styles.ruleText]}>{t(`streak.rules.${rule.key}`)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, gap: space.md },
  message: { alignItems: 'center', gap: space.md, paddingVertical: space.xxl },
  center: { textAlign: 'center' },
  emptyCard: { alignItems: 'center', gap: space.md, padding: space.xl },
  hero: {
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xl,
    borderRadius: radius.card,
  },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, padding: space.lg },
  statInner: { gap: space.xs },
  statIcon: {
    width: sizes.roundButton - space.sm,
    height: sizes.roundButton - space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  card: { padding: space.lg, gap: space.md },
  track: {
    height: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.subtle,
    marginTop: space.sm,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.brand },
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  badgeCell: { width: '25%', alignItems: 'center' },
  badge: {
    width: sizes.streakBadge,
    height: sizes.streakBadge,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEarned: { backgroundColor: colors.brandTint },
  badgeAhead: { backgroundColor: colors.surface, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.dashed },
  rules: { backgroundColor: colors.subtle, borderRadius: radius.streakRules, padding: space.lg, gap: space.md },
  rule: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  ruleText: { flex: 1, color: colors.ink },
  listCard: { paddingVertical: space.xs },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  rowLabel: { flex: 1, gap: 2 },
  hideRow: { padding: space.lg },
});
