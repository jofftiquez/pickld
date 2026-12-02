// The Moments timeline's rows (FR-SOC-01, D-53): `moments_feed_page` (0067) parsed at the boundary, the
// cursor for the next page and the optimistic like (FR-SOC-05).
import { z } from 'zod';

import { visibilitySchema } from '@/lib/visibility';
import { slots } from '@/theme/tokens';

export const MOMENTS_PAGE_SIZE = 20;

export const momentsFeedRow = z.object({
  moment_id: z.string(),
  jar_id: z.string(),
  author_id: z.string(),
  author_username: z.string(),
  author_display_name: z.string(),
  author_avatar_path: z.string().nullable(),
  slot: z.enum(slots),
  caption: z.string().nullable(),
  captured_at: z.string().nullable(),
  added_at: z.string(),
  is_backfilled: z.boolean(),
  visibility: visibilitySchema,
  edits: z.unknown(),
  like_count: z.number(),
  liked: z.boolean(),
  /** The moment's own thread (0068). */
  comment_count: z.number(),
  jar_tz: z.string(),
  jar_local_date: z.string(),
  /** Whether the viewer may open the moment's jar (published and visible to them). */
  jar_visible: z.boolean(),
  /** Discover only (0150): the poster is read by one of the viewer's authors, `via_username` (first by username). */
  in_network: z.boolean().optional(),
  via_username: z.string().nullish(),
});
export type MomentsFeedRow = z.infer<typeof momentsFeedRow>;

/** One of a moment's newest comments shown under its photo in the timeline (`moment_comment_previews`, 0186). */
export const commentPreview = z.object({
  moment_id: z.string(),
  comment_id: z.string(),
  body: z.string(),
  created_at: z.string(),
  author_username: z.string(),
  author_display_name: z.string(),
});
export type CommentPreview = z.infer<typeof commentPreview>;

/** A card: the row plus signed photo URLs from `fn:photo-urls` (null when signing failed). */
export type FeedMoment = MomentsFeedRow & {
  fullUrl: string | null;
  /** The 1080 × 1440 copy the card shows (NFR-PERF-02); absent in a timeline cached before it existed. */
  mediumUrl?: string | null;
  thumbUrl: string | null;
  /** The timeline's two newest comments, oldest first; absent on Discover and in a timeline cached before them. */
  comments?: CommentPreview[];
};

/** `network`: Discover's last row was in the viewer's network (0150); the server pages the network first. */
export type MomentsCursor = { at: string; id: string; network?: boolean };
export type MomentsPage = { moments: FeedMoment[]; nextCursor: MomentsCursor | null };

/** The next page starts after the last row; a short page is the end of the timeline. */
export function nextMomentsCursor(
  rows: Pick<MomentsFeedRow, 'added_at' | 'moment_id' | 'in_network'>[],
): MomentsCursor | null {
  const last = rows[rows.length - 1];
  if (rows.length < MOMENTS_PAGE_SIZE || last === undefined) return null;
  return {
    at: last.added_at,
    id: last.moment_id,
    ...(last.in_network === undefined ? {} : { network: last.in_network }),
  };
}

/**
 * The pages with the viewer's like on `momentId` set to `liked` and its count moved by one. Setting the state
 * it already has changes nothing, so a count never moves twice.
 */
export function withMomentLike(pages: MomentsPage[], momentId: string, liked: boolean): MomentsPage[] {
  return pages.map((page) => ({
    ...page,
    moments: page.moments.map((m) =>
      m.moment_id === momentId && m.liked !== liked
        ? { ...m, liked, like_count: Math.max(0, m.like_count + (liked ? 1 : -1)) }
        : m,
    ),
  }));
}

/** The photo a timeline card draws: the 1080 × 1440 copy, else the full photo, else the thumbnail (NFR-PERF-02). */
export function cardPhotoUrl(m: Pick<FeedMoment, 'fullUrl' | 'mediumUrl' | 'thumbUrl'>): string | null {
  return m.mediumUrl ?? m.fullUrl ?? m.thumbUrl;
}
