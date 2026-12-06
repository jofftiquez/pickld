import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { BottomSheet } from '@/components/BottomSheet';
import { Card } from '@/components/Card';
import { DangerButton } from '@/components/DangerButton';
import { Dialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { ListRow } from '@/components/ListRow';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { SelectField } from '@/components/SelectField';
import { Toggle } from '@/components/Toggle';
import { timeOptions } from '@/features/onboarding/dayPresets';
import type { Visibility } from '@/features/publish/publishJar';
import { VisibilityOptions } from '@/features/publish/VisibilityOptions';
import type { ReminderSetting } from '@/features/reminders/reminderPlan';
import { parseLocalTime } from '@/features/reminders/reminderPlan';
import { formatMemberNumber, formatShortDate, formatTime } from '@/lib/format';
import { hitSlopFor } from '@/lib/hitSlop';
import type { DaySlot } from '@/lib/jars';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';
import { useLargeText } from '@/lib/useLargeText';

import type { BreakDays, NotificationPrefs, PrefKey, SettingsAccount } from './useSettings';
import { BREAK_DAYS, PUSH_TYPES } from './useSettings';

export type SettingsViewProps = {
  insets: EdgeInsets;
  account: SettingsAccount | undefined;
  email: string | null;
  reminders: ReminderSetting[] | undefined;
  prefs: NotificationPrefs | undefined;
  blockedCount: number | undefined;
  /** How many people are on the Close friends list (0179); undefined while unknown. */
  closeFriendsCount: number | undefined;
  version: string;
  failed: boolean;
  saveFailed: boolean;
  onBack: () => void;
  onRetry: () => void;
  onEditProfile: () => void;
  onReminder: (slot: DaySlot, change: { minutes?: number; enabled?: boolean }) => void;
  onPref: (key: PrefKey, value: boolean) => void;
  /** Hide like counts (calm controls), saved on this phone for this account. */
  hideLikeCounts: boolean;
  onHideLikeCounts: (hide: boolean) => void;
  /** Take a break for a number of days, or null to end it now (0180). */
  onBreak: (days: BreakDays | null) => void;
  /** Saved on this phone only (D-66). */
  mirrorSelfies: boolean;
  onMirrorSelfies: (on: boolean) => void;
  /** Pending uploads (FR-CAP-04): moments still on this phone; the count shows on the row when there are any. */
  pendingCount?: number;
  onPending?: () => void;
  onVisibility: (visibility: Visibility) => void;
  onDiscoverable: (on: boolean) => void;
  /** Private account (0176). */
  onPrivate: (on: boolean) => void;
  /** Show my member number (0182). */
  onShowMemberNumber: (on: boolean) => void;
  onBlocked: () => void;
  onCloseFriends: () => void;
  onMyStickers: () => void;
  /** Invite friends (INV-07): opens the Invite page. */
  onInvite?: () => void;
  /** Codes left to give, shown on the row; undefined while loading or while invites are locked or paused. */
  invitesLeft?: number;
  onHelp: () => void;
  /** Rate Pickld: the App Store review page. Undefined hides the row (iOS only for now). */
  onRate?: () => void;
  onHowItWorks: () => void;
  /** What's new: every update's notes and screenshots. */
  onWhatsNew: () => void;
  onLegal: () => void;
  onSignOut: () => void;
  onDelete: () => void;
};

/** A wall-clock time in the phone's locale, e.g. "7:30 PM". */
const clock = (minutes: number) => formatTime(new Date(Date.UTC(2000, 0, 1, 0, minutes)), 'UTC');

/** Settings (FR-SET-01, FR-NOT-04, FR-STK-08; design: Settings). */
export function SettingsView(props: SettingsViewProps) {
  const { t } = useTranslation();
  const { insets, account, reminders, prefs } = props;
  const large = useLargeText();
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [breakOpen, setBreakOpen] = useState(false);
  // Read once per visit: Settings is reopened to see a break that ended meanwhile.
  const [openedAt] = useState(() => Date.now());
  // A break whose end has passed is over; the column keeps the old date until the next change.
  const breakEnd = prefs?.break_until ? new Date(prefs.break_until) : null;
  const onBreak = breakEnd !== null && breakEnd.getTime() > openedAt;
  // Its last day: the end is the midnight after it.
  const breakLastDay = onBreak ? formatShortDate(new Date(breakEnd.getTime() - 60_000)) : null;
  const loading = account === undefined || reminders === undefined || prefs === undefined;
  const memberNumberBody =
    account?.memberNumber != null
      ? t('settings.memberNumberBody', { number: formatMemberNumber(account.memberNumber) })
      : '';
  const privateBody = account?.minor ? 'settings.privateMinor' : 'settings.privateBody';
  const discoverableBody = account?.minor
    ? 'settings.discoverableMinor'
    : account?.isPrivate
      ? 'settings.discoverablePrivate'
      : 'settings.discoverableBody';

  return (
    <View style={styles.screen} testID="settings-screen">
      <ScreenToolbar
        topInset={insets.top}
        back={{ accessibilityLabel: t('settings.back'), onPress: props.onBack, testID: 'settings-back' }}
        title={t('settings.title')}
      />
      {loading ? (
        <View style={styles.message}>
          {props.failed ? (
            <>
              <Text style={[textStyle('body'), styles.center, { color: colors.muted }]}>{t('settings.failed')}</Text>
              <SecondaryButton label={t('settings.retry')} onPress={props.onRetry} testID="settings-retry" />
            </>
          ) : (
            <ActivityIndicator color={colors.muted} testID="settings-loading" />
          )}
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}>
          <Card style={styles.accountCard} testID="settings-account">
            <Avatar name={account.displayName} uri={account.avatar} size="md" decorative />
            <View style={styles.accountText}>
              <Text style={[textStyle('cardTitle', '800'), { color: colors.ink }]} numberOfLines={1}>
                {account.displayName}
              </Text>
              <Text style={[textStyle('bodySmall'), { color: colors.muted }]} numberOfLines={1}>
                {props.email
                  ? t('settings.account', { username: account.username, email: props.email })
                  : t('settings.accountNoEmail', { username: account.username })}
              </Text>
            </View>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('settings.edit')}
              accessibilityHint={t('settings.editHint')}
              onPress={props.onEditProfile}
              hitSlop={hitSlopFor(undefined, 20)}
              testID="settings-edit"
            >
              <Text style={[textStyle('bodyMedium', '700'), styles.link]}>{t('settings.edit')}</Text>
            </Pressable>
          </Card>

          {props.onInvite ? (
            <Card style={styles.listCard}>
              <ListRow
                label={t('invite.rowTitle')}
                value={props.invitesLeft === undefined ? undefined : t('invite.rowLeft', { count: props.invitesLeft })}
                onPress={props.onInvite}
                divider={false}
                testID="settings-invite"
              />
            </Card>
          ) : null}

          {props.saveFailed ? (
            <Text
              accessibilityRole="alert"
              style={[textStyle('bodySmall', '600'), styles.error]}
              testID="settings-save-failed"
            >
              {t('settings.saveFailed')}
            </Text>
          ) : null}

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.reminders')}
          </Text>
          <Card style={styles.listCard}>
            {reminders.map((r, i) => {
              const slot = t(`settings.slot.${r.slot}`);
              return (
                <View
                  key={r.slot}
                  style={[styles.reminderRow, large && styles.rowWrap, i < reminders.length - 1 && styles.divider]}
                  testID={`settings-reminder-${r.slot}`}
                >
                  <View style={styles.iconWell}>
                    <Icon name={r.slot} size={20} />
                  </View>
                  <Text style={[textStyle('body', '600'), styles.rowLabel, large && styles.rowLabelLarge]}>{slot}</Text>
                  <SelectField
                    variant="chip"
                    label={t('settings.reminderTime', { slot })}
                    placeholder={clock(r.minutes)}
                    options={timeOptions(r.slot).map((m) => ({ value: m, label: clock(m) }))}
                    value={r.minutes}
                    onChange={(minutes) => props.onReminder(r.slot, { minutes })}
                    testID={`settings-reminder-${r.slot}-time`}
                  />
                  <Toggle
                    value={r.enabled}
                    onValueChange={(enabled) => props.onReminder(r.slot, { enabled })}
                    accessibilityLabel={t('settings.reminderToggle', { slot })}
                    testID={`settings-reminder-${r.slot}-toggle`}
                  />
                </View>
              );
            })}
          </Card>

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.notifications')}
          </Text>
          <Card style={styles.listCard}>
            {PUSH_TYPES.map((key) => (
              <View key={key} style={[styles.switchRow, styles.divider]}>
                <Text style={[textStyle('body', '600'), styles.rowLabel]}>{t(`settings.push.${key}`)}</Text>
                <Toggle
                  value={prefs[key]}
                  onValueChange={(v) => props.onPref(key, v)}
                  accessibilityLabel={t(`settings.push.${key}`)}
                  testID={`settings-push-${key}`}
                />
              </View>
            ))}
            <View style={styles.switchRow}>
              <View style={styles.rowLabel}>
                <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.quietHours')}</Text>
                <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>
                  {t('settings.quietHoursBody', {
                    start: clock(parseLocalTime(prefs.quiet_start) ?? 22 * 60),
                    end: clock(parseLocalTime(prefs.quiet_end) ?? 7 * 60),
                  })}
                </Text>
              </View>
              <Toggle
                value={prefs.quiet_hours}
                onValueChange={(v) => props.onPref('quiet_hours', v)}
                accessibilityLabel={t('settings.quietHours')}
                testID="settings-quiet-hours"
              />
            </View>
          </Card>

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.calm')}
          </Text>
          <Card style={styles.listCard}>
            <View style={[styles.switchRow, styles.divider]}>
              <View style={styles.rowLabel} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.hideLikes')}</Text>
                <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t('settings.hideLikesBody')}</Text>
              </View>
              <Toggle
                value={props.hideLikeCounts}
                onValueChange={props.onHideLikeCounts}
                accessibilityLabel={`${t('settings.hideLikes')}. ${t('settings.hideLikesBody')}`}
                testID="settings-hide-likes"
              />
            </View>
            {prefs ? (
              <View style={[styles.switchRow, styles.divider]}>
                <View
                  style={styles.rowLabel}
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                >
                  <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.showStreak')}</Text>
                  <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t('settings.showStreakBody')}</Text>
                </View>
                <Toggle
                  value={prefs.show_streak}
                  onValueChange={(v) => props.onPref('show_streak', v)}
                  accessibilityLabel={`${t('settings.showStreak')}. ${t('settings.showStreakBody')}`}
                  testID="settings-show-streak"
                />
              </View>
            ) : null}
            {prefs?.show_streak ? (
              <View style={[styles.switchRow, styles.divider]}>
                <View
                  style={styles.rowLabel}
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                >
                  <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.streakNotes')}</Text>
                  <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t('settings.streakNotesBody')}</Text>
                </View>
                <Toggle
                  value={prefs.streak_notes}
                  onValueChange={(v) => props.onPref('streak_notes', v)}
                  accessibilityLabel={`${t('settings.streakNotes')}. ${t('settings.streakNotesBody')}`}
                  testID="settings-streak-notes"
                />
              </View>
            ) : null}
            <ListRow
              label={t('settings.takeBreak')}
              value={breakLastDay ? t('settings.breakUntil', { date: breakLastDay }) : t('settings.breakOff')}
              accessibilityHint={t('settings.takeBreakHint')}
              onPress={() => setBreakOpen(true)}
              divider={false}
              testID="settings-break"
            />
          </Card>

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.camera')}
          </Text>
          <Card style={styles.listCard}>
            {props.onPending ? (
              <ListRow
                label={t('settings.pending')}
                value={props.pendingCount ? String(props.pendingCount) : undefined}
                onPress={props.onPending}
                testID="settings-pending"
              />
            ) : null}
            <View style={styles.switchRow}>
              <View style={styles.rowLabel} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.mirrorSelfies')}</Text>
                <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t('settings.mirrorSelfiesBody')}</Text>
              </View>
              <Toggle
                value={props.mirrorSelfies}
                onValueChange={props.onMirrorSelfies}
                accessibilityLabel={`${t('settings.mirrorSelfies')}. ${t('settings.mirrorSelfiesBody')}`}
                testID="settings-mirror-selfies"
              />
            </View>
          </Card>

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.privacy')}
          </Text>
          <Card style={styles.listCard}>
            <ListRow
              label={t('settings.defaultVisibility')}
              value={t(`settings.visibility.${account.defaultVisibility}`)}
              accessibilityHint={t('settings.defaultVisibilityHint')}
              onPress={() => setVisibilityOpen(true)}
              testID="settings-visibility"
            />
            <ListRow
              label={t('settings.closeFriends')}
              value={props.closeFriendsCount ? String(props.closeFriendsCount) : undefined}
              accessibilityHint={t('settings.closeFriendsHint')}
              onPress={props.onCloseFriends}
              testID="settings-close-friends"
            />
            <View style={styles.switchRow}>
              <View style={styles.rowLabel} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.private')}</Text>
                <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t(privateBody)}</Text>
              </View>
              <Toggle
                value={account.isPrivate}
                onValueChange={props.onPrivate}
                accessibilityLabel={`${t('settings.private')}. ${t(privateBody)}`}
                testID="settings-private"
              />
            </View>
            <View style={styles.switchRow}>
              <View style={styles.rowLabel} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.discoverable')}</Text>
                <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{t(discoverableBody)}</Text>
              </View>
              <Toggle
                value={account.discoverable && !account.minor && !account.isPrivate}
                onValueChange={props.onDiscoverable}
                disabled={account.minor || account.isPrivate}
                accessibilityLabel={`${t('settings.discoverable')}. ${t(discoverableBody)}`}
                testID="settings-discoverable"
              />
            </View>
            {account.memberNumber !== null ? (
              <View style={styles.switchRow}>
                <View
                  style={styles.rowLabel}
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                >
                  <Text style={[textStyle('body', '600'), { color: colors.ink }]}>{t('settings.memberNumber')}</Text>
                  <Text style={[textStyle('bodySmall'), { color: colors.muted }]}>{memberNumberBody}</Text>
                </View>
                <Toggle
                  value={account.showMemberNumber}
                  onValueChange={props.onShowMemberNumber}
                  accessibilityLabel={`${t('settings.memberNumber')}. ${memberNumberBody}`}
                  testID="settings-member-number"
                />
              </View>
            ) : null}
            <ListRow
              label={t('settings.blocked')}
              value={props.blockedCount ? String(props.blockedCount) : undefined}
              onPress={props.onBlocked}
              testID="settings-blocked"
            />
            <ListRow
              label={t('settings.myStickers')}
              onPress={props.onMyStickers}
              divider={false}
              testID="settings-my-stickers"
            />
          </Card>

          <Text accessibilityRole="header" style={[textStyle('bodySmall', '700'), styles.section]}>
            {t('settings.accountSection')}
          </Text>
          <Card style={styles.listCard}>
            <ListRow label={t('settings.whatsNew')} onPress={props.onWhatsNew} testID="settings-whats-new" />
            <ListRow label={t('settings.howItWorks')} onPress={props.onHowItWorks} testID="settings-guide" />
            <ListRow label={t('settings.help')} onPress={props.onHelp} testID="settings-help" />
            {props.onRate ? (
              <ListRow
                label={t('settings.rate')}
                onPress={props.onRate}
                accessibilityHint={t('settings.rateHint')}
                testID="settings-rate"
              />
            ) : null}
            <ListRow label={t('settings.legal')} onPress={props.onLegal} testID="settings-legal" />
            <ListRow
              label={t('settings.signOut')}
              tone="danger"
              onPress={() => setConfirmSignOut(true)}
              testID="settings-sign-out"
            />
            <ListRow
              label={t('settings.delete')}
              tone="danger"
              onPress={props.onDelete}
              divider={false}
              testID="settings-delete"
            />
          </Card>
          <Text style={[textStyle('bodySmall'), styles.version]}>
            {t('settings.version', { version: props.version })}
          </Text>
        </ScrollView>
      )}

      {account ? (
        <BottomSheet
          visible={visibilityOpen}
          onClose={() => setVisibilityOpen(false)}
          accessibilityLabel={t('settings.visibilityTitle')}
          testID="settings-visibility-sheet"
        >
          <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
            {t('settings.visibilityTitle')}
          </Text>
          <Text style={[textStyle('label', '500'), styles.sheetBody]}>{t('settings.visibilityBody')}</Text>
          <View accessibilityRole="radiogroup">
            <VisibilityOptions
              visibility={account.defaultVisibility}
              readerCount={null}
              onChange={(v) => {
                setVisibilityOpen(false);
                if (v !== account.defaultVisibility) props.onVisibility(v);
              }}
              testIDPrefix="settings-visibility"
            />
          </View>
        </BottomSheet>
      ) : null}

      <BottomSheet
        visible={breakOpen}
        onClose={() => setBreakOpen(false)}
        accessibilityLabel={t('settings.takeBreak')}
        testID="settings-break-sheet"
      >
        <Text accessibilityRole="header" style={[textStyle('body', '700'), { color: colors.ink }]}>
          {t('settings.takeBreak')}
        </Text>
        <Text style={[textStyle('label', '500'), styles.sheetBody]}>
          {breakLastDay ? t('settings.breakOnBody', { date: breakLastDay }) : t('settings.breakBody')}
        </Text>
        <View>
          {BREAK_DAYS.map((days, i) => (
            <ListRow
              key={days}
              label={t(`settings.breakFor.${days}`)}
              onPress={() => {
                setBreakOpen(false);
                props.onBreak(days);
              }}
              divider={onBreak || i < BREAK_DAYS.length - 1}
              testID={`settings-break-${days}`}
            />
          ))}
          {onBreak ? (
            <ListRow
              label={t('settings.breakEnd')}
              onPress={() => {
                setBreakOpen(false);
                props.onBreak(null);
              }}
              divider={false}
              testID="settings-break-end"
            />
          ) : null}
        </View>
      </BottomSheet>

      <Dialog
        visible={confirmSignOut}
        onClose={() => setConfirmSignOut(false)}
        title={t('settings.signOutTitle')}
        message={t('settings.signOutBody')}
        cancelLabel={t('settings.cancel')}
        testID="settings-sign-out-dialog"
      >
        <DangerButton
          label={t('settings.signOutConfirm')}
          onPress={() => {
            setConfirmSignOut(false);
            props.onSignOut();
          }}
          testID="settings-sign-out-confirm"
        />
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingTop: space.md, paddingHorizontal: space.xl, gap: space.sm + 2 },
  accountCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  accountText: { flex: 1, gap: 2 },
  link: { color: colors.brandLink, textDecorationLine: 'underline' },
  section: { color: colors.muted, marginTop: space.sm, marginHorizontal: space.xs },
  listCard: { paddingVertical: 2 },
  reminderRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
  // Large text: the time and switch wrap under the slot name instead of squeezing it letter by letter.
  rowWrap: { flexWrap: 'wrap', rowGap: space.sm },
  rowLabelLarge: { flexBasis: '70%' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingVertical: space.sm },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.divider },
  iconWell: {
    width: sizes.settingsIcon,
    height: sizes.settingsIcon,
    borderRadius: radius.settingsIcon,
    backgroundColor: colors.tileIconWell,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, color: colors.ink },
  sheetBody: { color: colors.muted, marginTop: 2, marginBottom: space.xs },
  error: { color: colors.danger, marginHorizontal: space.xs },
  message: { marginTop: space.xxl, gap: space.md, paddingHorizontal: space.xl, alignItems: 'center' },
  center: { textAlign: 'center' },
  version: { color: colors.muted, textAlign: 'center', marginTop: space.sm },
});
