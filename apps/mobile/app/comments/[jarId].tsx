import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buildThread, type ThreadComment } from '@/features/comments/commentsModel';
import { CommentsView } from '@/features/comments/CommentsView';
import { useComments } from '@/features/comments/useComments';
import { jarTitle } from '@/features/jar/shareJar';
import { useJarPage } from '@/features/jar/useJarPage';
import { useLike } from '@/features/jar/useLike';
import { fetchMe, todayQueryKeys } from '@/features/jar/useToday';
import { useMomentTags } from '@/features/moment/momentTags';
import { jarViewerItems } from '@/features/moment/viewerItems';
import { ReportSheet } from '@/features/safety/ReportSheet';
import { useBlockFlow } from '@/features/safety/useBlockFlow';
import { useAvatarUrls } from '@/lib/avatars';

// /comments/[jarId] (M3-11; FR-SOC-06): the jar's thread, from the comment pill on the Jar page.
// /comments/[jarId]?momentId=… (0068; D-51): the moment page, that moment as the standard post above its own
// thread, from the comment button on a moment or a comment notification. Both read the jar page query (title,
// owner, count, likes); a moment thread reads it as the moment viewer does, so a moment a reader may see before
// its jar is published still opens (D-48, D-67). Only a live moment the viewer may see comes back, so a checking,
// removed or hidden moment stays "not available". Every name opens that person's profile. RLS decides.
export default function CommentsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { jarId, momentId } = useLocalSearchParams<{ jarId: string; momentId?: string }>();
  const page = useJarPage(jarId, { fromMoment: momentId !== undefined });
  const comments = useComments(jarId, momentId);
  const { viewerId } = comments;
  const me = useQuery({
    queryKey: todayQueryKeys.me(viewerId ?? ''),
    queryFn: () => fetchMe(viewerId ?? ''),
    enabled: viewerId !== null,
  });
  const jar = page.data;
  const like = useLike(jar?.viewerId ?? null, jar?.jar.id ?? null);
  // The moment as the timeline's post, without comment previews (the thread is under it); null when it isn't in
  // what the jar page returned for this viewer.
  const post =
    momentId && jar ? (jarViewerItems(jar, undefined).find((i) => i.key === momentId)?.moment ?? null) : null;
  const [reporting, setReporting] = useState<ThreadComment | null>(null);
  // Their comments drop out when the thread is read again.
  const blockFlow = useBlockFlow();

  const ownerId = jar?.jar.user_id;
  // The owner and every commenter, re-signed when someone changes their photo (D-93).
  const avatars = useAvatarUrls([
    ...(jar ? [{ id: jar.jar.user_id, path: jar.author.avatar_path }] : []),
    ...(comments.comments ?? []).map((c) => ({ id: c.user_id, path: c.author?.avatar_path })),
  ]);
  const tags = useMomentTags(post ? [post.moment_id] : []);

  return (
    <>
      <CommentsView
        jarTitle={jar ? jarTitle(jar, t) : null}
        count={momentId ? (post?.comment_count ?? null) : (jar?.jar.comment_count ?? null)}
        moment={
          post
            ? {
                post,
                avatarUrl: avatars[post.author_id] ?? null,
                tags: tags.data?.[post.moment_id] ?? [],
                onToggleLike: () => like.toggle({ kind: 'moment', id: post.moment_id }),
              }
            : null
        }
        thread={
          ownerId !== undefined && comments.comments && viewerId !== null
            ? buildThread(comments.comments, viewerId, ownerId)
            : undefined
        }
        failed={comments.failed || page.failed}
        unavailable={jar === null || (momentId !== undefined && jar !== undefined && post === null)}
        viewerId={viewerId}
        myName={me.data?.displayName ?? null}
        myAvatarUrl={me.data?.avatarUrl ?? null}
        avatars={avatars}
        now={new Date()}
        insets={insets}
        isSending={comments.isSending}
        sendFailed={comments.sendFailed}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/jars'))}
        onRetry={() => {
          void comments.refresh();
          void page.refresh();
        }}
        onSend={comments.add}
        onDelete={comments.remove}
        onReport={setReporting}
        onOpenProfile={(username) => router.push({ pathname: '/u/[username]', params: { username } })}
      />
      <ReportSheet
        visible={reporting !== null}
        subject={reporting ? { target: 'comment', targetId: reporting.id } : null}
        name={reporting?.author?.display_name ?? t('comments.someone')}
        onClose={() => setReporting(null)}
        onBlock={
          reporting?.author
            ? () => {
                if (reporting.author) blockFlow.open({ id: reporting.user_id, name: reporting.author.display_name });
              }
            : undefined
        }
      />
      {blockFlow.dialog}
    </>
  );
}
