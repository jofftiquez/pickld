// What the moment viewer swipes through (FR-SOC-04, D-54): a jar page, or the owner's own day with photos still on
// the phone, turned into the timeline's post rows (FeedMoment) so one component draws every moment.
import { useQuery } from '@tanstack/react-query';

import { buildJarPage, isLiked, type JarPageData } from '@/features/jar/jarPage';
import type { CommentPreview } from '@/features/moments/momentsModel';
import { commentPreviews } from '@/features/moments/useMomentsFeed';
import { useAuthStore } from '@/lib/authStore';

import type { PreviewItem } from './momentPreview';
import type { ViewerItem } from './MomentViewer';

/** The jar's shown moments in slot order (the same list as the Jar page: never another viewer's private or unchecked
 * moment), each with its newest comments when loaded. */
export function jarViewerItems(
  data: JarPageData,
  previews: ReadonlyMap<string, CommentPreview[]> | undefined,
): ViewerItem[] {
  const page = buildJarPage(data);
  return page.moments.map((m) => ({
    key: m.id,
    isCover: page.isOwner && m.id === page.cover?.id,
    moment: {
      moment_id: m.id,
      jar_id: data.jar.id,
      author_id: data.jar.user_id,
      author_username: data.author.username,
      author_display_name: data.author.display_name,
      author_avatar_path: data.author.avatar_path ?? null,
      slot: m.slot,
      caption: m.caption,
      captured_at: m.captured_at,
      added_at: m.added_at,
      is_backfilled: m.is_backfilled,
      visibility: m.visibility,
      edits: m.edits,
      like_count: m.like_count,
      liked: isLiked(data, { kind: 'moment', id: m.id }),
      comment_count: m.comment_count ?? 0,
      jar_tz: data.jar.tz,
      jar_local_date: data.jar.local_date,
      jar_visible: data.jar.open !== false,
      fullUrl: m.fullUrl,
      mediumUrl: m.mediumUrl ?? null,
      thumbUrl: m.thumbUrl,
      comments: previews?.get(m.id) ?? [],
    },
  }));
}

/**
 * The owner's day as the preview builds it (Today's tiles and queue, `buildPreviewItems`): live moments as posts with
 * their likes and comments, photos still on the phone as posts with none (`local`).
 */
export function ownViewerItems(
  items: readonly PreviewItem[],
  owner: { id: string; username: string; displayName: string },
  jar: { id: string | null; localDate: string; tz: string },
  previews: ReadonlyMap<string, CommentPreview[]> | undefined,
): ViewerItem[] {
  return items.map((item) => ({
    key: item.key,
    local: item.kind === 'queued',
    isCover: item.isCover,
    moment: {
      moment_id: item.key,
      jar_id: jar.id ?? '',
      author_id: owner.id,
      author_username: owner.username,
      author_display_name: owner.displayName,
      author_avatar_path: null,
      slot: item.slot,
      caption: item.caption,
      captured_at: item.time,
      added_at: item.time ?? new Date(0).toISOString(),
      is_backfilled: item.addedLater,
      visibility: item.visibility,
      edits: item.edits,
      like_count: item.likeCount ?? 0,
      liked: item.liked,
      comment_count: item.commentCount ?? 0,
      jar_tz: jar.tz,
      jar_local_date: jar.localDate,
      jar_visible: jar.id !== null,
      fullUrl: item.uri,
      mediumUrl: null,
      thumbUrl: item.uri,
      comments: previews?.get(item.key) ?? [],
    },
  }));
}

/** Each moment's two newest comments, oldest first (0186), for the viewer's posts; the posts show none until loaded. */
export function useCommentPreviews(momentIds: readonly string[]) {
  const viewerId = useAuthStore((s) => s.session?.user.id ?? null);
  const ids = [...momentIds].sort();
  const query = useQuery({
    queryKey: ['commentPreviews', viewerId ?? '', ids.join(',')],
    queryFn: () => commentPreviews(ids),
    enabled: viewerId !== null && ids.length > 0,
  });
  return query.data;
}
