import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { z } from 'zod';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { BottomSheet } from '@/components/BottomSheet';
import { SecondaryButton } from '@/components/SecondaryButton';
import { useAuthStore } from '@/lib/authStore';
import { useAvatarUrls } from '@/lib/avatars';
import { getSupabase } from '@/lib/supabase';
import { textStyle } from '@/theme/text';
import { colors, sizes, space } from '@/theme/tokens';

/** What was liked: one of the viewer's own moments or jars. */
export type WhoLikedTarget = { kind: 'moment' | 'jar'; id: string };

const likerRow = z.object({
  id: z.string(),
  username: z.string(),
  display_name: z.string(),
  avatar_path: z.string().nullable(),
});
export type Liker = z.infer<typeof likerRow>;

async function fetchWhoLiked(target: WhoLikedTarget): Promise<Liker[]> {
  const { data, error } = await getSupabase().rpc('who_liked', { p_target: target.kind, p_target_id: target.id });
  if (error) throw new Error(error.message);
  return z.array(likerRow).parse(data);
}

/** Who liked one of the viewer's own posts, newest first (0195); read when the sheet opens. */
export function useWhoLiked(target: WhoLikedTarget, enabled: boolean) {
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  return useQuery({
    queryKey: ['whoLiked', userId ?? '', target.kind, target.id] as const,
    queryFn: () => fetchWhoLiked(target),
    enabled: enabled && userId !== null,
  });
}

export type WhoLikedSheetProps = {
  visible: boolean;
  target: WhoLikedTarget;
  onClose: () => void;
  /** A name opens that person's profile, once the sheet has gone. */
  onOpenProfile?: (username: string) => void;
};

/**
 * Liked by (design study #2): the owner taps their own like count and sees who liked it, as names, newest first,
 * with no total. The heart beside the count still likes. Nothing mounts (or reads) until the sheet first opens,
 * so a timeline of cards costs nothing.
 */
export function WhoLikedSheet({ visible, target, onClose, onOpenProfile }: WhoLikedSheetProps) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // iOS can't push a screen under a modal that is still closing: open the profile once the sheet is gone.
  const opening = useRef<string | null>(null);
  if (!mounted) return null;
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        setMounted(false);
        if (opening.current !== null) onOpenProfile?.(opening.current);
        opening.current = null;
      }}
      accessibilityLabel={t('whoLiked.title')}
      scrollable
      testID="who-liked-sheet"
    >
      <Text accessibilityRole="header" style={[textStyle('body', '700'), styles.title]}>
        {t('whoLiked.title')}
      </Text>
      <Likers
        target={target}
        canOpen={onOpenProfile !== undefined}
        onPick={(username) => {
          opening.current = username;
          onClose();
        }}
      />
    </BottomSheet>
  );
}

function Likers({
  target,
  canOpen,
  onPick,
}: {
  target: WhoLikedTarget;
  canOpen: boolean;
  onPick: (username: string) => void;
}) {
  const { t } = useTranslation();
  const [pressedId, setPressedId] = useState<string | null>(null);
  const { data, isError, refetch } = useWhoLiked(target, true);
  const avatars = useAvatarUrls((data ?? []).map((p) => ({ id: p.id, path: p.avatar_path })));
  if (data === undefined) {
    return isError ? (
      <View style={styles.message}>
        <Text style={[textStyle('bodySmall'), styles.muted]}>{t('whoLiked.failed')}</Text>
        <SecondaryButton label={t('whoLiked.retry')} onPress={() => void refetch()} testID="who-liked-retry" />
      </View>
    ) : (
      <ActivityIndicator color={colors.muted} style={styles.message} testID="who-liked-loading" />
    );
  }
  if (data.length === 0) {
    return <Text style={[textStyle('bodySmall'), styles.muted, styles.message]}>{t('whoLiked.empty')}</Text>;
  }
  return (
    <>
      {data.map((person) => (
        <Pressable
          key={person.id}
          accessibilityRole="button"
          accessibilityLabel={t('whoLiked.row', { name: person.display_name, username: person.username })}
          accessibilityHint={canOpen ? t('whoLiked.rowHint') : undefined}
          disabled={!canOpen}
          onPress={() => onPick(person.username)}
          onPressIn={() => setPressedId(person.id)}
          onPressOut={() => setPressedId(null)}
          style={[styles.row, pressedId === person.id ? { opacity: PRESSED_OPACITY } : null]}
          testID={`who-liked-${person.username}`}
        >
          <Avatar name={person.display_name} uri={avatars[person.id] ?? null} size="header" decorative />
          <View style={styles.names}>
            <Text style={[textStyle('bodyMedium', '700'), { color: colors.ink }]} numberOfLines={1}>
              {person.display_name}
            </Text>
            <Text style={[textStyle('bodySmall'), styles.muted]} numberOfLines={1}>
              {t('profile.username', { username: person.username })}
            </Text>
          </View>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.ink, marginBottom: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: sizes.minTap,
    paddingVertical: space.sm,
  },
  names: { flex: 1, gap: 2 },
  muted: { color: colors.muted },
  message: { paddingVertical: space.lg, alignItems: 'center', gap: space.md },
});
