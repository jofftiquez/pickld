import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { jarTitle } from '@/features/jar/shareJar';
import { useJarPage } from '@/features/jar/useJarPage';
import { useLike } from '@/features/jar/useLike';
import { MomentTagsPanel } from '@/features/moment/MomentTagsPanel';
import { MomentViewer } from '@/features/moment/MomentViewer';
import { OwnMomentView } from '@/features/moment/OwnMomentView';
import { useMomentTags, useRemoveTag } from '@/features/moment/momentTags';
import { useMomentTogether, useTogetherAction } from '@/features/moment/momentTogether';
import { useOwnMoment } from '@/features/moment/useOwnMoment';
import { jarViewerItems, useCommentPreviews } from '@/features/moment/viewerItems';
import { ReportSheet } from '@/features/safety/ReportSheet';
import { useBlockFlow } from '@/features/safety/useBlockFlow';
import { useAvatarUrls } from '@/lib/avatars';

// /moment/[id]?jar=<jar id>: the moment viewer (FR-SOC-04, D-54) on someone else's moment, swiping through the
// jar's shown moments. Every screen that opens one moment comes here: the jar page, profiles, Together, Memories,
// notifications. From the Moments timeline the jar may be one the viewer can't open yet; its moments they may see
// still open here (D-67). The owner's own live moment opens the preview route instead, which has their actions;
// their checking or removed moment shows its own screen (M2-21; FR-PUB-07, FR-SAF-03). `&comments=1` (a comment
// notification) opens the moment's thread over it. Ids are validated with Zod in the hooks; a bad id is "not
// available".
export default function MomentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, jar, comments } = useLocalSearchParams<{ id: string; jar?: string; comments?: string }>();
  // Without a jar it is the owner's own moment.
  const own = useOwnMoment(jar ? undefined : id);
  const ownLiveJar = own.kind === 'found' && own.moment.status === 'live' ? own.moment.jarId : undefined;
  const jarId = jar ?? ownLiveJar;
  const page = useJarPage(jarId, { fromMoment: true });
  const data = page.data;
  const like = useLike(data?.viewerId ?? null, data?.jar.id ?? null);
  const [reporting, setReporting] = useState<string | null>(null);
  // Re-signed when the author changes their photo (D-93).
  const avatars = useAvatarUrls(data ? [{ id: data.jar.user_id, path: data.author.avatar_path }] : []);
  const blockFlow = useBlockFlow(() => router.replace('/jars'));
  const momentIds = data?.moments.map((m) => m.id) ?? [];
  const tags = useMomentTags(momentIds);
  const removeTag = useRemoveTag(() => void tags.refetch());
  const together = useMomentTogether(momentIds);
  const togetherAction = useTogetherAction();
  const previews = useCommentPreviews(momentIds);

  const openComments = (momentId: string) => {
    if (data) router.push({ pathname: '/comments/[jarId]', params: { jarId: data.jar.id, momentId } });
  };
  // A comment notification: the thread opens over the moment, once.
  const openedComments = useRef(false);
  const startId = (id ?? '').toLowerCase();
  const mine = data?.moments.find((m) => m.id === startId);
  const isOwner = data != null && data.jar.user_id === data.viewerId && mine !== undefined && data.jar.open !== false;
  const ready = data != null && data.moments.some((m) => m.id === startId) && !isOwner;
  useEffect(() => {
    if (comments !== '1' || !ready || openedComments.current || !data) return;
    openedComments.current = true;
    router.push({ pathname: '/comments/[jarId]', params: { jarId: data.jar.id, momentId: startId } });
  }, [comments, ready, data, router, startId]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/today');
  };

  if (jarId === undefined) return <OwnMomentView result={own} insets={insets} onClose={close} />;
  // The owner's own moment: the same viewer with their actions (Moment options, Share, Cover).
  if (data && isOwner && mine) {
    return (
      <Redirect
        href={{
          pathname: '/moment/preview',
          params: { slot: mine.slot, date: data.jar.local_date, ...(comments === '1' ? { comments: '1' } : {}) },
        }}
      />
    );
  }

  const authorName = data?.author.display_name ?? '';
  return (
    <>
      <MomentViewer
        items={data ? jarViewerItems(data, previews) : data}
        failed={page.failed}
        startKey={startId}
        title={data ? jarTitle(data, t) : null}
        viewerId={data?.viewerId ?? null}
        avatarUrl={data ? (avatars[data.jar.user_id] ?? null) : null}
        insets={insets}
        onBack={close}
        onRetry={() => void page.refresh()}
        onToggleLike={(item) => like.toggle({ kind: 'moment', id: item.key })}
        onOpenComments={(item) => openComments(item.key)}
        onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
        onMore={(item) => () => setReporting(item.key)}
        tags={tags.data}
        footer={(item) =>
          data ? (
            <MomentTagsPanel
              momentId={item.key}
              authorId={data.jar.user_id}
              authorName={authorName}
              viewerId={data.viewerId}
              tags={tags.data?.[item.key] ?? []}
              onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
              onRemoveTag={(momentId) => removeTag.mutate(momentId)}
              removingTag={removeTag.isPending}
              together={together.data?.[item.key] ?? []}
              onTogether={(action) => togetherAction.mutate(action)}
              togetherBusy={togetherAction.isPending}
              togetherFailed={togetherAction.isError}
            />
          ) : null
        }
      />
      <ReportSheet
        visible={reporting !== null}
        subject={reporting ? { target: 'moment', targetId: reporting } : null}
        name={authorName}
        onClose={() => setReporting(null)}
        onBlock={() => {
          if (data) blockFlow.open({ id: data.jar.user_id, name: data.author.display_name });
        }}
      />
      {blockFlow.dialog}
    </>
  );
}
