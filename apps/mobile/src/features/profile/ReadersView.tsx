import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { DangerButton } from '@/components/DangerButton';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SecondaryButton } from '@/components/SecondaryButton';
import { SegmentedControl } from '@/components/SegmentedControl';
import type { AvatarUrls } from '@/lib/avatars';
import { deviceLocale } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import { FollowRow } from './FollowRow';
import { compactCount, type ProfileRow } from './profileModel';
import { ReaderSheet } from './ReaderSheet';
import { RequestsCard } from './RequestsCard';
import type { FollowList, FollowListRow } from './useFollowList';
import type { ReaderRequest } from './useReaderRequests';

export type ReadersViewProps = {
  /** Whose lists these are; undefined while loading, null when the profile isn't available. */
  profile: ProfileRow | null | undefined;
  viewerId: string | null;
  list: FollowList;
  onSelectList: (list: FollowList) => void;
  query: string;
  onChangeQuery: (query: string) => void;
  /** Undefined while the first load runs. */
  rows: FollowListRow[] | undefined;
  /** Signed avatars by profile id; initials for anyone missing. */
  avatars?: AvatarUrls;
  failed?: boolean;
  /** A follow request is in flight. */
  busy?: boolean;
  insets: EdgeInsets;
  onBack: () => void;
  onOpenProfile: (username: string) => void;
  onToggleReading: (row: FollowListRow) => void;
  onRemoveReader: (row: FollowListRow) => void;
  /** Your own Readers list: who you've muted (0151), for the ··· sheet's Mute or Unmute. */
  mutedIds?: ReadonlySet<string>;
  onToggleMute?: (row: FollowListRow, muted: boolean) => void;
  /** Opens the Block confirmation for this reader. */
  onBlockReader?: (row: FollowListRow) => void;
  /** Your own Readers list: people waiting for your approval (0176). Empty or undefined shows no card. */
  requests?: ReaderRequest[];
  requestsBusy?: boolean;
  onAnswerRequest?: (request: ReaderRequest, approve: boolean) => void;
  /** Your own empty Authors list: Find people opens Explore (D-87). */
  onFindPeople?: () => void;
  onRetry: () => void;
  locale?: string;
};

/**
 * Readers & authors (Readers; FR-SOC-09, FR-SOC-07): the person's username, a switch between their readers
 * and authors with counts, a search field and a card of rows with Read / Read back / Reading. On your own
 * Readers list, people waiting for your approval come first with Approve and Decline (0176), and each row's ···
 * opens Mute, Remove reader and Block (ReaderSheet), so they're one tap away.
 */
export function ReadersView({
  profile,
  viewerId,
  list,
  onSelectList,
  query,
  onChangeQuery,
  rows,
  avatars = {},
  failed = false,
  busy = false,
  insets,
  onBack,
  onOpenProfile,
  onToggleReading,
  onRemoveReader,
  mutedIds,
  onToggleMute,
  onBlockReader,
  requests = [],
  requestsBusy = false,
  onAnswerRequest,
  onFindPeople,
  onRetry,
  locale = deviceLocale(),
}: ReadersViewProps) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<FollowListRow | null>(null);
  // The reader whose ··· was tapped; kept after the sheet closes so it doesn't empty while sliding away.
  const [options, setOptions] = useState<FollowListRow | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsMuted = options !== null && (mutedIds?.has(options.id) ?? false);
  const isOwner = profile?.id === viewerId;
  const countLabel = (n: number) => {
    const c = compactCount(n, locale);
    return c.thousands ? t('profile.thousands', { value: c.value }) : c.value;
  };

  return (
    <View style={styles.screen} testID="readers-screen">
      <ScreenToolbar
        topInset={insets.top}
        back={{ accessibilityLabel: t('readers.back'), onPress: onBack, testID: 'readers-back' }}
        title={profile?.username ?? ''}
        titleTestID="readers-title"
      />
      {profile === null ? (
        <View style={styles.message}>
          <Text style={[textStyle('body'), styles.centerText, { color: colors.muted }]} testID="readers-unavailable">
            {t('profile.unavailableTitle')}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxl }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <SegmentedControl
            segments={[
              {
                key: 'readers',
                label: profile
                  ? t('readers.readersTab', { count: profile.reader_count, value: countLabel(profile.reader_count) })
                  : t('profile.readers'),
              },
              {
                key: 'authors',
                label: profile
                  ? t('readers.authorsTab', { count: profile.author_count, value: countLabel(profile.author_count) })
                  : t('profile.authors'),
              },
            ]}
            selected={list}
            onSelect={onSelectList}
            accessibilityLabel={t('readers.lists')}
            testID="readers-tabs"
          />
          <View style={styles.search}>
            <Icon name="search" color="muted" size={16} />
            <TextInput
              value={query}
              onChangeText={onChangeQuery}
              placeholder={list === 'readers' ? t('readers.searchReaders') : t('readers.searchAuthors')}
              placeholderTextColor={colors.muted}
              accessibilityLabel={list === 'readers' ? t('readers.searchReaders') : t('readers.searchAuthors')}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              style={[textStyle('body'), styles.searchInput]}
              testID="readers-search"
            />
          </View>
          {isOwner && list === 'readers' && query.trim() === '' && requests.length > 0 && onAnswerRequest ? (
            <RequestsCard
              requests={requests}
              avatars={avatars}
              busy={requestsBusy}
              onOpenProfile={onOpenProfile}
              onAnswer={onAnswerRequest}
            />
          ) : null}
          {rows === undefined && failed ? (
            <View style={styles.message}>
              <Text style={[textStyle('body'), styles.centerText, { color: colors.muted }]}>{t('readers.failed')}</Text>
              <SecondaryButton label={t('profile.retry')} onPress={onRetry} testID="readers-retry" />
            </View>
          ) : rows === undefined ? (
            <ActivityIndicator color={colors.muted} style={styles.loading} testID="readers-loading" />
          ) : rows.length === 0 ? (
            query.trim() !== '' ? (
              <EmptyState illustration="search" title={t('readers.noMatchTitle')} testID="readers-empty" />
            ) : list === 'readers' ? (
              <EmptyState illustration="readers" title={t('readers.noReaders')} testID="readers-empty" />
            ) : (
              <EmptyState
                illustration="readers"
                title={t('readers.noAuthors')}
                action={
                  isOwner && onFindPeople
                    ? { label: t('readers.findPeople'), onPress: onFindPeople, testID: 'readers-find-people' }
                    : undefined
                }
                testID="readers-empty"
              />
            )
          ) : (
            <View style={styles.card} testID={`readers-list-${list}`}>
              {rows.map((row, i) => (
                <FollowRow
                  key={row.id}
                  row={row}
                  avatarUrl={avatars[row.id] ?? null}
                  isViewer={row.id === viewerId}
                  divider={i < rows.length - 1}
                  onOpen={() => onOpenProfile(row.username)}
                  onToggleReading={() => onToggleReading(row)}
                  onMore={
                    isOwner && list === 'readers'
                      ? () => {
                          setOptions(row);
                          setOptionsOpen(true);
                        }
                      : undefined
                  }
                  disabled={busy}
                />
              ))}
            </View>
          )}
          {isOwner && list === 'readers' && rows !== undefined && rows.length > 0 ? (
            <Text style={[textStyle('label', '500'), styles.centerText, { color: colors.muted }]}>
              {t('readers.whoSees')}
            </Text>
          ) : null}
        </ScrollView>
      )}
      <ReaderSheet
        visible={optionsOpen}
        reader={{
          name: options?.display_name ?? '',
          reading: (options?.is_following ?? false) && onToggleMute !== undefined,
          muted: optionsMuted,
        }}
        onClose={() => setOptionsOpen(false)}
        onToggleMute={() => {
          if (options) onToggleMute?.(options, !optionsMuted);
        }}
        onRemove={() => setRemoving(options)}
        onBlock={() => {
          if (options) onBlockReader?.(options);
        }}
      />
      <Dialog
        visible={removing !== null}
        onClose={() => setRemoving(null)}
        title={t('readers.removeTitle', { name: removing?.display_name ?? '' })}
        message={t('readers.removeMessage')}
        testID="readers-remove-dialog"
      >
        <DangerButton
          label={t('readers.remove')}
          onPress={() => {
            if (removing) onRemoveReader(removing);
            setRemoving(null);
          }}
          testID="readers-remove-confirm"
        />
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingTop: space.md, paddingHorizontal: space.xl, gap: space.md },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: sizes.searchField,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md + 2,
    ...shadow.card,
  },
  searchInput: { flex: 1, color: colors.ink, paddingVertical: 0 },
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    paddingVertical: space.xs + 2,
    paddingHorizontal: space.md + 2,
    ...shadow.card,
  },
  message: { gap: space.md, alignItems: 'center', paddingVertical: space.xxl },
  centerText: { textAlign: 'center' },
  loading: { paddingVertical: space.xxl },
});
