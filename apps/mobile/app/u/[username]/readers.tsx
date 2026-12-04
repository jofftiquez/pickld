import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ReadersView } from '@/features/profile/ReadersView';
import { useFollow } from '@/features/profile/useFollow';
import { useFollowList, type FollowList } from '@/features/profile/useFollowList';
import { useMute } from '@/features/profile/useMute';
import { useProfile } from '@/features/profile/useProfile';
import { useReaderRequests } from '@/features/profile/useReaderRequests';
import { useBlockFlow } from '@/features/safety/useBlockFlow';
import { useAvatarUrls } from '@/lib/avatars';
import { getSupabase } from '@/lib/supabase';

// /u/[username]/readers?list=readers|authors (M3-14; FR-SOC-09, FR-SOC-07): Readers & authors, from a
// profile's counts. An unknown list falls back to readers.
export default function ReadersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ username: string; list?: string }>();
  const [list, setList] = useState<FollowList>(params.list === 'authors' ? 'authors' : 'readers');
  const [query, setQuery] = useState('');
  const profile = useProfile(params.username);
  const owner = profile.data?.profile ?? null;
  const { viewerId, rows, failed, refresh } = useFollowList(owner?.id ?? null, list, query);
  const follow = useFollow(viewerId);
  // Your own Readers list starts with who is waiting for your approval (0176).
  const ownReaders = owner !== null && owner.id === viewerId && list === 'readers';
  const requests = useReaderRequests(viewerId, ownReaders);
  // Who you've muted, for each reader's ··· (mutes is private to the muter by RLS, 0151).
  const muted = useQuery({
    queryKey: ['mutes', viewerId],
    queryFn: async () => {
      const { data, error } = await getSupabase()
        .from('mutes')
        .select('muted_id')
        .eq('muter_id', viewerId ?? '');
      if (error) throw new Error(error.message);
      return new Set(data.map((m) => m.muted_id));
    },
    enabled: viewerId !== null && ownReaders,
  });
  const mute = useMute(viewerId);
  const blockFlow = useBlockFlow();
  // Re-signed when someone changes their photo (D-93).
  const avatars = useAvatarUrls(
    [...(requests.requests ?? []), ...(rows ?? [])].map((r) => ({ id: r.id, path: r.avatar_path })),
  );

  return (
    <>
      <ReadersView
        profile={profile.data === undefined ? undefined : owner}
        viewerId={viewerId}
        list={list}
        onSelectList={(next) => {
          setList(next);
          setQuery('');
        }}
        query={query}
        onChangeQuery={setQuery}
        rows={rows}
        avatars={avatars}
        failed={failed || profile.failed}
        busy={follow.busy}
        insets={insets}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: '/u/[username]', params: { username: params.username } });
        }}
        onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
        onFindPeople={() => router.navigate('/discover')}
        onToggleReading={(row) =>
          follow.setReading({ authorId: row.id, username: row.username, reading: !(row.is_following || row.requested) })
        }
        onRemoveReader={(row) => follow.removeReader(row.id)}
        mutedIds={muted.data}
        onToggleMute={(row, on) => mute.setMuted(row.id, on)}
        onBlockReader={(row) => blockFlow.open({ id: row.id, name: row.display_name })}
        requests={requests.requests}
        requestsBusy={requests.busy}
        onAnswerRequest={requests.answer}
        onRetry={() => {
          void profile.refresh();
          void refresh();
        }}
      />
      {blockFlow.dialog}
    </>
  );
}
