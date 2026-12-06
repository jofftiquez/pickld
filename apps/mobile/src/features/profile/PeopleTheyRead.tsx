import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { useAuthStore } from '@/lib/authStore';
import { useAvatarUrls } from '@/lib/avatars';
import { hitSlopFor } from '@/lib/hitSlop';
import { getSupabase } from '@/lib/supabase';
import { textStyle } from '@/theme/text';
import { colors, explore as e, radius, space } from '@/theme/tokens';

import { FollowButton } from './FollowButton';
import { setReading, type ReadingResult } from './useFollow';

const MAX = 10;
const ICON = 16; // the ✕ on a card
const HEAD_ICON = 20; // (i) and ✕ beside the title
const HEAD_BOX = HEAD_ICON + 2 * space.xs;

const personRow = z.object({
  id: z.string(),
  username: z.string(),
  display_name: z.string(),
  avatar_path: z.string().nullable(),
});
type Person = z.infer<typeof personRow>;

async function fetchPeopleTheyRead(authorId: string): Promise<Person[]> {
  const { data, error } = await getSupabase().rpc('people_they_read', { p_author: authorId, max_count: MAX });
  if (error) throw new Error(error.message);
  return z.array(personRow).parse(data);
}

export type PeopleTheyReadProps = {
  /** The author just read: whose readers' list this is. */
  authorId: string;
  authorName: string;
  authorUsername: string;
  /** ✕: the row goes for this visit. */
  onClose: () => void;
  onOpenProfile: (username: string) => void;
  /** (i): Settings, where Show me in Discover (and so in suggestions) is switched off. */
  onOpenSettings: () => void;
};

/**
 * People Mika reads (design study #12): after you start reading someone, a short row of people they read, newest
 * first, so suggestions go through people you chose. Only people in Discover (adults with Show me in Discover on),
 * never anyone you already read; no counts. Each card says why it's there and has its own ✕; the (i) leads to the
 * switch that takes you out of suggestions. Nothing shows when the list is empty or can't be read.
 */
export function PeopleTheyRead({
  authorId,
  authorName,
  authorUsername,
  onClose,
  onOpenProfile,
  onOpenSettings,
}: PeopleTheyReadProps) {
  const { t } = useTranslation();
  const viewerId = useAuthStore((s) => s.session?.user.id ?? null);
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['peopleTheyRead', viewerId ?? '', authorId] as const,
    queryFn: () => fetchPeopleTheyRead(authorId),
    enabled: viewerId !== null,
  });
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const [pressed, setPressed] = useState<string | null>(null);
  const press = (key: string) => ({
    onPressIn: () => setPressed(key),
    onPressOut: () => setPressed(null),
  });
  const down = (key: string) => (pressed === key ? { opacity: PRESSED_OPACITY } : null);
  // Each card keeps what its button did, so a read stays in the row as Reading (or Requested) until the visit ends.
  const [results, setResults] = useState<Record<string, ReadingResult>>({});
  const read = useMutation({
    mutationFn: ({ id, reading }: { id: string; reading: boolean }) => setReading(viewerId ?? '', id, reading),
    onSuccess: (result, { id }) => setResults((r) => ({ ...r, [id]: result })),
    onSettled: () =>
      Promise.all(
        ['profile', 'followList', 'feed', 'feedAuthors', 'momentsFeed', 'explore', 'discover'].map((k) =>
          queryClient.invalidateQueries({ queryKey: [k] }),
        ),
      ),
  });
  const people = (data ?? []).filter((p) => !removed.has(p.id));
  const avatars = useAvatarUrls(people.map((p) => ({ id: p.id, path: p.avatar_path })));
  if (people.length === 0) return null;

  const title = t('peopleTheyRead.title', { name: authorName });
  return (
    <View style={styles.section} testID="people-they-read">
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[textStyle('body', '700'), styles.title]} numberOfLines={2}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('peopleTheyRead.info')}
          accessibilityHint={t('peopleTheyRead.infoHint')}
          onPress={onOpenSettings}
          {...press('info')}
          hitSlop={hitSlopFor(HEAD_BOX, HEAD_BOX)}
          style={[styles.headButton, down('info')]}
          testID="people-they-read-info"
        >
          <Icon name="info" color="muted" size={HEAD_ICON} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('peopleTheyRead.close', { title })}
          onPress={onClose}
          {...press('close')}
          hitSlop={hitSlopFor(HEAD_BOX, HEAD_BOX)}
          style={[styles.headButton, down('close')]}
          testID="people-they-read-close"
        >
          <Icon name="close" color="muted" size={HEAD_ICON} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {people.map((p) => {
          const reason = t('explore.readBy', { username: authorUsername });
          const result = results[p.id];
          const action = result === 'reading' ? 'reading' : result === 'requested' ? 'requested' : 'read';
          return (
            <View key={p.id} style={styles.card} testID={`people-they-read-${p.username}`}>
              <Pressable
                onPress={() => onOpenProfile(p.username)}
                accessibilityRole="button"
                accessibilityLabel={t('explore.authorLabel', { name: p.display_name, reason })}
                style={styles.person}
              >
                <Avatar name={p.display_name} uri={avatars[p.id] ?? null} size="lg" decorative />
                <Text style={[textStyle('cardTitle'), styles.name]} numberOfLines={1}>
                  {p.display_name}
                </Text>
                <Text style={[textStyle('label', '500'), styles.reason]} numberOfLines={1}>
                  {reason}
                </Text>
              </Pressable>
              <View style={styles.button}>
                <FollowButton
                  action={action}
                  name={p.display_name}
                  onPress={() => read.mutate({ id: p.id, reading: action === 'read' })}
                  disabled={read.isPending}
                  testID={`people-they-read-${p.username}-read`}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('peopleTheyRead.remove', { name: p.display_name })}
                onPress={() => setRemoved((r) => new Set(r).add(p.id))}
                {...press(`remove-${p.id}`)}
                hitSlop={hitSlopFor(ICON + space.sm, ICON + space.sm)}
                style={[styles.remove, down(`remove-${p.id}`)]}
                testID={`people-they-read-${p.username}-remove`}
              >
                <Icon name="close" color="muted" size={ICON} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// The profile's body is padded by space.xl; the row runs to the screen's edges and scrolls under them.
const BLEED = space.xl;

const styles = StyleSheet.create({
  section: { marginTop: space.lg, marginHorizontal: -BLEED, gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: BLEED },
  title: { flex: 1, color: colors.ink },
  headButton: { padding: space.xs },
  cards: { gap: e.cardGap, paddingHorizontal: BLEED },
  card: {
    width: e.cardWidth,
    alignItems: 'center',
    gap: space.sm + 2,
    paddingVertical: space.md + 2,
    paddingHorizontal: space.sm,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  person: { alignItems: 'center', gap: space.xs, alignSelf: 'stretch' },
  name: { color: colors.ink, marginTop: space.xs },
  reason: { color: colors.muted },
  button: { alignItems: 'center' },
  remove: { position: 'absolute', top: space.sm, right: space.sm, padding: space.xs },
});
