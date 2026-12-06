import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { PillButton } from '@/components/PillButton';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { deviceLocale } from '@/lib/format';
import type { DaySlot } from '@/lib/jars';
import { useLargeText } from '@/lib/useLargeText';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import { NotificationRow } from './NotificationRow';
import {
  ageLabel,
  availableFilters,
  buildSections,
  targetOf,
  type NotificationEntry,
  type NotificationFilter,
  type NotificationTarget,
} from './notificationsModel';
import type { NotificationsData } from './useNotifications';

export type NotificationsViewProps = {
  /** Undefined while the first load runs. */
  data: NotificationsData | undefined;
  failed?: boolean;
  isRefreshing?: boolean;
  /** The current day slot while it is still empty: the pinned reminder card. */
  reminderSlot: Extract<DaySlot, 'morning' | 'afternoon' | 'evening'> | null;
  now: Date;
  tz: string;
  insets: EdgeInsets;
  onClose: () => void;
  onRefresh: () => void;
  onCapture: (slot: DaySlot) => void;
  onOpen: (target: NotificationTarget) => void;
  onFollow: (entry: NotificationEntry) => void;
  /** Approve or Decline a request to read you (0176). */
  onAnswerRequest?: (entry: NotificationEntry, approve: boolean) => void;
  /** Add to profile (true) or Remove (false) on a tag (0191). */
  onTagAnswer?: (entry: NotificationEntry, add: boolean) => void;
  locale?: string;
};

/**
 * Notifications (FR-NOT-03): a pinned reminder while the current slot is empty, chips to show one kind (when
 * there are at least two), then Today, Yesterday, This week and Earlier. Likes on the same jar or moment are
 * one row; tapping a row opens what it is about.
 */
export function NotificationsView({
  data,
  failed = false,
  isRefreshing = false,
  reminderSlot,
  now,
  tz,
  insets,
  onClose,
  onRefresh,
  onCapture,
  onOpen,
  onFollow,
  onAnswerRequest,
  onTagAnswer,
  locale = deviceLocale(),
}: NotificationsViewProps) {
  const { t } = useTranslation();
  const large = useLargeText();
  const filters = data ? availableFilters(data.rows) : [];
  const [picked, setPicked] = useState<NotificationFilter>('all');
  // A kind that has gone (its last row answered or removed) falls back to everything.
  const filter = filters.includes(picked) ? picked : 'all';
  const sections = data ? buildSections(data.rows, now, tz, filter) : [];
  const reading = new Set(data?.reading ?? []);

  const ageText = (createdAt: string) => {
    const age = ageLabel(createdAt, now, tz, locale);
    return age.kind === 'date' ? age.text : t(`notifications.age.${age.kind}`, { count: age.count });
  };

  return (
    <View style={styles.screen} testID="notifications-screen">
      <ScreenToolbar
        topInset={insets.top}
        back={{
          icon: 'close',
          accessibilityLabel: t('notifications.close'),
          onPress: onClose,
          testID: 'notifications-close',
        }}
        title={t('notifications.title')}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />}
      >
        {reminderSlot ? (
          <View style={[styles.reminder, large && styles.reminderWrap]} testID="notifications-reminder">
            <View style={styles.reminderIcon}>
              <Icon name={reminderSlot} color="surface" size={20} />
            </View>
            <View style={[styles.reminderText, large && styles.reminderTextLarge]}>
              <Text style={[textStyle('body', '700'), { color: colors.surface }]}>
                {t(`reminders.${reminderSlot}.0.title`)}
              </Text>
              <Text style={[textStyle('label', '500'), { color: colors.onDarkMuted }]}>
                {t(`notifications.reminderBody.${reminderSlot}`)}
              </Text>
            </View>
            <PillButton
              label={t('notifications.capture')}
              accessibilityLabel={t('notifications.captureA11y', { slot: t(`slots.${reminderSlot}`) })}
              onPress={() => onCapture(reminderSlot)}
              testID="notifications-capture"
            />
          </View>
        ) : null}
        {filters.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('notifications.filters.label')}
            contentContainerStyle={styles.filters}
            style={styles.filterRow}
            testID="notifications-filters"
          >
            {filters.map((f) => (
              <Chip
                key={f}
                role="radio"
                label={t(`notifications.filters.${f}`)}
                selected={f === filter}
                onPress={() => setPicked(f)}
                testID={`notifications-filter-${f}`}
              />
            ))}
          </ScrollView>
        ) : null}
        {data === undefined && failed ? (
          <View style={styles.message}>
            <Text style={[textStyle('body'), styles.center, { color: colors.muted }]}>{t('notifications.failed')}</Text>
            <SecondaryButton label={t('notifications.retry')} onPress={onRefresh} testID="notifications-retry" />
          </View>
        ) : data === undefined ? (
          <ActivityIndicator color={colors.muted} style={styles.message} testID="notifications-loading" />
        ) : sections.length === 0 ? (
          <EmptyState
            illustration="bell"
            title={t('notifications.emptyTitle')}
            refreshable
            testID="notifications-empty"
          />
        ) : (
          sections.map((section) => (
            <View key={section.key} style={styles.section} testID={`notifications-${section.key}`}>
              <Text accessibilityRole="header" style={[textStyle('bodyMedium', '700'), styles.sectionTitle]}>
                {t(`notifications.${section.key}`)}
              </Text>
              <View style={styles.card}>
                {section.entries.map((entry, i) => {
                  const actor = entry.actors[0];
                  const social =
                    entry.type === 'new_reader' || entry.type === 'friend_joined' || entry.type === 'invite_joined';
                  // Likes, comments, replies, tags, mentions and Together show the photo they are about (the jar's first one
                  // for the whole jar).
                  const photo =
                    entry.type === 'like' ||
                    entry.type === 'comment' ||
                    entry.type === 'reply' ||
                    entry.type === 'tag' ||
                    entry.type === 'comment_mention' ||
                    entry.type === 'together_request' ||
                    entry.type === 'together_added';
                  const momentId = photo
                    ? (entry.momentId ?? (entry.jarId ? data.jarMoment[entry.jarId] : undefined))
                    : undefined;
                  const target = targetOf(entry);
                  return (
                    <NotificationRow
                      key={entry.key}
                      entry={entry}
                      age={ageText(entry.createdAt)}
                      avatarUrl={actor ? (data.avatars[actor.id] ?? null) : null}
                      thumbUrl={momentId ? (data.thumbs[momentId] ?? null) : null}
                      follow={
                        social && actor && !reading.has(actor.id)
                          ? entry.type === 'new_reader'
                            ? 'readBack'
                            : 'read'
                          : null
                      }
                      divider={i < section.entries.length - 1}
                      onOpen={target ? () => onOpen(target) : null}
                      onFollow={() => onFollow(entry)}
                      onAnswer={onAnswerRequest ? (approve) => onAnswerRequest(entry, approve) : undefined}
                      tag={
                        entry.type === 'tag' && entry.momentId ? tagState(data.tagAnswers[entry.momentId]) : undefined
                      }
                      onTagAnswer={onTagAnswer ? (add) => onTagAnswer(entry, add) : undefined}
                      locale={locale}
                    />
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

/** A tag's row: open until the viewer answers (0191). */
function tagState(answer: 'approved' | 'declined' | undefined): 'open' | 'added' | 'declined' {
  return answer === 'approved' ? 'added' : (answer ?? 'open');
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingTop: space.md, paddingHorizontal: space.xl, gap: space.sm + 2 },
  // Full width under the screen's padding, so the chips scroll to the edges.
  filterRow: { marginHorizontal: -space.xl, flexGrow: 0 },
  filters: { paddingHorizontal: space.xl, gap: space.sm },
  reminder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: sizes.cardPadding,
    borderRadius: radius.reminderCard,
    backgroundColor: colors.ink,
  },
  reminderIcon: {
    width: sizes.notifyReminderIcon,
    height: sizes.notifyReminderIcon,
    borderRadius: radius.notifyIcon,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderText: { flex: 1, gap: 2 },
  // Large text: Capture wraps below, so the reminder keeps the card's width.
  reminderWrap: { flexWrap: 'wrap', rowGap: space.md },
  reminderTextLarge: { flexBasis: '70%' },
  section: { gap: space.sm + 2 },
  sectionTitle: { color: colors.muted, marginTop: space.sm, marginHorizontal: space.xs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: sizes.cardPadding,
    paddingVertical: 2,
    ...shadow.card,
  },
  message: { marginTop: space.xxl, gap: space.md },
  center: { textAlign: 'center' },
});
