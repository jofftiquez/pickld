import 'react-native-gesture-handler/jestSetup';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import type { FeedAuthor } from '@/features/feed/feedModel';
import { useLikeCountsStore } from '@/features/settings/likeCounts';
import { useAuthStore } from '@/lib/authStore';
import type { Session } from '@supabase/supabase-js';

import type { FeedMoment } from '../momentsModel';
import { MomentsFeedView, type MomentsFeedViewProps } from '../MomentsFeedView';
import { withoutIcons } from '@/components/__tests__/testUtils';

const ME = 'me-id';

function moment(over: Partial<FeedMoment> & Pick<FeedMoment, 'moment_id'>): FeedMoment {
  return {
    jar_id: 'jar-mika',
    author_id: 'mika-id',
    author_username: 'mika',
    author_display_name: 'Mika Reyes',
    author_avatar_path: null,
    slot: 'ootd',
    caption: null,
    captured_at: '2026-11-08T23:30:00Z', // 7:30 AM on Mon, Nov 9 in Manila
    added_at: '2026-11-08T23:30:00Z',
    is_backfilled: false,
    visibility: 'readers',
    edits: {},
    like_count: 0,
    liked: false,
    comment_count: 0,
    jar_tz: 'Asia/Manila',
    jar_local_date: '2026-11-09',
    jar_visible: true,
    fullUrl: null,
    thumbUrl: null,
    ...over,
  };
}

const mika = moment({ moment_id: 'm1', caption: 'Green shirt day.', like_count: 4, liked: true, comment_count: 2 });
const mine = moment({
  moment_id: 'm2',
  author_id: ME,
  author_username: 'me',
  author_display_name: 'Dale Santos',
  slot: 'evening',
  visibility: 'only_me',
});
const authors: FeedAuthor[] = [
  { author_id: 'mika-id', username: 'mika', display_name: 'Mika Reyes', avatar_path: null, has_new: true },
];

/** A tap (or double tap) gesture on the photo, by its test id. */
async function tap(testID: string) {
  const gesture = createGestureController(testID);
  await act(() => {
    gesture.begin();
    gesture.activate();
    gesture.end();
  });
}

async function setup(props: Partial<MomentsFeedViewProps> = {}) {
  const handlers = {
    onRefresh: jest.fn(),
    onEndReached: jest.fn(),
    onBackToTop: jest.fn(),
    onOpenJar: jest.fn(),
    onToggleLike: jest.fn(),
    onOpenComments: jest.fn(),
    onOpenProfile: jest.fn(),
    onFindPeople: jest.fn(),
    onInvite: jest.fn(),
  };
  await render(
    <MomentsFeedView
      moments={[mika, mine]}
      authors={authors}
      viewerId={ME}
      insets={{ top: 0, bottom: 0 }}
      isLoading={false}
      isRefreshing={false}
      isFetchingNextPage={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('MomentsFeedView', () => {
  it('shows the title and one card per moment with author, #slot, time and caption', async () => {
    await setup();
    expect(screen.getByRole('header', { name: 'Moments' })).toBeTruthy();
    expect(screen.getByTestId('moments-card-m1')).toBeTruthy();
    expect(screen.getByTestId('moments-card-m2')).toBeTruthy();
    expect(screen.getByText('Mika Reyes')).toBeTruthy();
    expect(screen.getByText(/#ootd · 7:30/)).toBeTruthy();
    // The header reads the caption to screen readers, so the photo and caption below are hidden from them.
    expect(screen.getByText('Green shirt day.', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('moments-open-m1').props.accessibilityLabel).toMatch(
      /^Mika Reyes, #ootd, 7:30.*Green shirt day\.$/,
    );
  });

  it('a backfilled moment names its jar’s day with the year and says it was added later', async () => {
    // No capture time (a gallery photo without one): the day still comes from the jar, not from when it was added.
    const old = moment({
      moment_id: 'm3',
      captured_at: null,
      added_at: '2026-11-15T05:00:00Z',
      jar_local_date: '2023-03-03',
      is_backfilled: true,
    });
    await setup({ moments: [old, mika] });
    expect(screen.getByText(/^#ootd · For Mar\s3,\s2023 · Added later$/)).toBeTruthy();
    expect(screen.getByTestId('moments-open-m3').props.accessibilityLabel).toMatch(
      /^Mika Reyes, #ootd, Mar\s3,\s2023\. Added later$/,
    );
    // A moment added on its own day keeps the short date and no badge.
    expect(screen.getByTestId('moments-open-m1').props.accessibilityLabel).not.toMatch(/Added later/);
  });

  it('marks only the viewer’s own Only me moment with a lock, and says so to screen readers', async () => {
    await setup();
    expect(screen.getAllByTestId('moments-private', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByTestId('moments-open-m2').props.accessibilityLabel).toMatch(/Only you can see it/);
    expect(screen.getByTestId('moments-open-m1').props.accessibilityLabel).not.toMatch(/Only you/);
  });

  it('the header opens the author’s profile; a tap on the photo opens the moment’s thread (D-94)', async () => {
    const h = await setup();
    await fireEvent.press(screen.getByTestId('moments-open-m1'));
    expect(h.onOpenProfile).toHaveBeenCalledWith(mika);
    expect(h.onOpenComments).not.toHaveBeenCalled();
    expect(screen.getByTestId('moments-open-m1').props.accessibilityHint).toBe('Opens their profile');
    await tap('moments-photo-m1-tap');
    expect(h.onOpenComments).toHaveBeenCalledWith(mika);
    expect(h.onToggleLike).not.toHaveBeenCalled();
  });

  it('a double tap on the photo likes the moment and pops a heart, but never takes a like back', async () => {
    const unliked = moment({ moment_id: 'm3', liked: false, like_count: 1 });
    const h = await setup({ moments: [mika, unliked] });
    expect(screen.queryByTestId('moments-like-burst', { includeHiddenElements: true })).toBeNull();
    await tap('moments-photo-m3-double-tap');
    expect(h.onToggleLike).toHaveBeenCalledTimes(1);
    expect(h.onToggleLike).toHaveBeenCalledWith(unliked);
    expect(screen.getByTestId('moments-like-burst', { includeHiddenElements: true })).toBeTruthy();
    // Mika's moment is already liked: the heart still pops, the like stays.
    await tap('moments-photo-m1-double-tap');
    expect(h.onToggleLike).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId('moments-like-burst', { includeHiddenElements: true })).toHaveLength(2);
    expect(h.onOpenComments).not.toHaveBeenCalled();
  });

  it('a pinch zooms the photo: the list holds still and the photo hides under its copy until the fingers lift', async () => {
    // With Reduce Motion the photo is back in place the moment the fingers lift, with no animation to wait for.
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const h = await setup();
    const list = () => screen.getByTestId('moments-list');
    const photo = () => screen.getByTestId('moments-photo-m1', { includeHiddenElements: true });
    expect(list()).toHaveProp('scrollEnabled', true);
    const pinch = createGestureController('moments-photo-m1-pinch');
    await act(() => {
      pinch.begin({ scale: 1, focalX: 100, focalY: 120 });
      pinch.activate({ scale: 1, focalX: 100, focalY: 120 });
      pinch.update({ scale: 2, focalX: 110, focalY: 130 });
    });
    expect(list()).toHaveProp('scrollEnabled', false);
    expect(photo()).toHaveStyle({ opacity: 0 });
    await act(() => pinch.end({ scale: 2, focalX: 110, focalY: 130 }));
    expect(list()).toHaveProp('scrollEnabled', true);
    expect(photo()).not.toHaveStyle({ opacity: 0 });
    // Zooming neither likes nor opens the thread.
    expect(h.onToggleLike).not.toHaveBeenCalled();
    expect(h.onOpenComments).not.toHaveBeenCalled();
  });

  it('shows the two newest comments under the caption, oldest first, and how many more there are', async () => {
    const preview = (comment_id: string, author_display_name: string, body: string, created_at: string) => ({
      moment_id: 'm1',
      comment_id,
      body,
      created_at,
      author_username: author_display_name.toLowerCase(),
      author_display_name,
    });
    const withComments = {
      ...mika,
      comment_count: 5,
      comments: [
        preview('c4', 'Aya', 'so green', '2026-11-09T01:00:00Z'),
        preview('c5', 'Jun', 'where is this?', '2026-11-09T02:00:00Z'),
      ],
    };
    const allShown = moment({
      moment_id: 'm3',
      comment_count: 1,
      comments: [{ ...preview('c9', 'Lola', 'nice', '2026-11-09T03:00:00Z'), moment_id: 'm3' }],
    });
    const h = await setup({ moments: [withComments, allShown, mine] });
    const block = screen.getByTestId('moments-comment-previews-m1');
    expect(block).toHaveTextContent(/^View all 5 comments\s*Aya so green\s*Jun where is this\?$/);
    expect(block.props.accessibilityLabel).toBe('View all 5 comments. Aya: so green. Jun: where is this?');
    await fireEvent.press(block);
    expect(h.onOpenComments).toHaveBeenCalledWith(withComments);
    // Every comment already showing: no "View all".
    expect(screen.getByTestId('moments-comment-previews-m3')).toHaveTextContent(/^Lola nice$/);
    // No comments, no row.
    expect(screen.queryByTestId('moments-comment-previews-m2')).toBeNull();
  });

  it('Go to jar opens the moment’s jar, and only when the viewer may open it (D-94)', async () => {
    const hidden = moment({ moment_id: 'm3', jar_id: 'jar-hidden', jar_visible: false });
    const h = await setup({ moments: [mika, hidden] });
    await fireEvent.press(screen.getByRole('button', { name: 'Go to Mika Reyes’s jar' }));
    expect(h.onOpenJar).toHaveBeenCalledWith(mika);
    expect(h.onOpenComments).not.toHaveBeenCalled();
    expect(screen.getByTestId('moments-jar-m1')).toBeTruthy();
    expect(screen.queryByTestId('moments-jar-m3')).toBeNull();
  });

  it('shows the author’s signed avatar, and initials without one (D-93)', async () => {
    await setup({ avatars: { 'mika-id': 'https://photos.test/a.jpg' } });
    expect(screen.getByText('DS', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText('MR', { includeHiddenElements: true })).toBeNull();
  });

  it('likes it and opens its comments', async () => {
    const h = await setup();
    await fireEvent.press(screen.getByTestId('moments-like-m1'));
    expect(h.onToggleLike).toHaveBeenCalledWith(mika);
    await fireEvent.press(screen.getByTestId('moments-comments-m1'));
    expect(h.onOpenComments).toHaveBeenCalledWith(mika);
    expect(screen.getByTestId('moments-like-m1').props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByTestId('moments-like-m1').props.accessibilityLabel).toMatch(/4/);
    expect(screen.getByTestId('moments-comments-m1').props.accessibilityLabel).toMatch(/2/);
  });

  it('Hide like counts takes the number off the like pill, which still likes (calm controls)', async () => {
    useAuthStore.getState().setSession({ user: { id: ME } } as Session);
    useLikeCountsStore.setState({ userId: ME, hide: true });
    try {
      const h = await setup();
      const like = screen.getByTestId('moments-like-m1');
      expect(like.props.accessibilityLabel).toBe('Like');
      expect(screen.queryByText('4')).toBeNull();
      expect(screen.getByText('2')).toBeTruthy(); // comments keep their count
      await fireEvent.press(like);
      expect(h.onToggleLike).toHaveBeenCalledWith(mika);
    } finally {
      await act(async () => {
        useLikeCountsStore.setState({ userId: null, hide: false });
        useAuthStore.getState().setSession(null);
      });
    }
  });

  it('reading nobody, the user’s own moments sit under a Find people card (D-53)', async () => {
    const h = await setup({ moments: [mine], authors: [] });
    expect(screen.getByTestId('feed-find-people-card')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Read a few friends’ days' })).toBeTruthy();
    expect(screen.getByTestId('moments-card-m2')).toBeTruthy();
    expect(screen.queryByTestId('feed-empty')).toBeNull();
    await fireEvent.press(screen.getByTestId('feed-find-people'));
    expect(h.onFindPeople).toHaveBeenCalled();
  });

  it('shows the empty view only when there is nothing at all', async () => {
    await setup({ moments: [], authors: [] });
    expect(screen.getByTestId('feed-empty')).toBeTruthy();
    expect(screen.getByText('No moments yet')).toBeTruthy();
    expect(screen.queryByTestId('feed-find-people-card')).toBeNull();
    // Inside the refreshable list, with the hint (D-87).
    expect(screen.getByTestId('feed-empty-refresh-hint')).toHaveTextContent('Pull down to refresh', withoutIcons);
  });

  it('reading people with no moments yet shows the quiet state, and a spinner while loading', async () => {
    const h = await setup({ moments: [] });
    expect(screen.queryByTestId('feed-empty')).toBeNull();
    expect(screen.queryByTestId('feed-find-people-card')).toBeNull();
    expect(screen.getByRole('header', { name: 'No moments yet' })).toBeTruthy();
    expect(screen.getByText('People you read haven’t added one yet.')).toBeTruthy();
    expect(screen.getByTestId('moments-empty-refresh-hint')).toHaveTextContent('Pull down to refresh', withoutIcons);
    await fireEvent.press(screen.getByRole('button', { name: 'Find more people' }));
    expect(h.onFindPeople).toHaveBeenCalled();
    await setup({ moments: undefined, authors: undefined, isLoading: true });
    expect(screen.getByTestId('moments-loading')).toBeTruthy();
    expect(screen.queryByTestId('feed-empty')).toBeNull();
  });

  it('has no bell: it lives on Today', async () => {
    await setup();
    expect(screen.queryByRole('button', { name: 'Notifications' })).toBeNull();
  });

  it('has no compass: Discover is a tab (D-130)', async () => {
    await setup();
    expect(screen.queryByRole('button', { name: 'Discover' })).toBeNull();
  });

  // 6 rows: Nov 12 holds 3 (the top half of the rail), Nov 9 holds 2, Oct 30 holds 1 (the last sixth).
  const days = [
    { day: '2026-11-12', n: 3 },
    { day: '2026-11-09', n: 2 },
    { day: '2026-10-30', n: 1 },
  ];

  it('drags the date scrubber: a bubble names the day under the finger, and letting go jumps there', async () => {
    const onJump = jest.fn();
    await setup({ scrubber: { days, timeZone: 'Asia/Manila', anchorDay: null, onJump } });
    // 344 pt of rail less the 44 pt thumb: 300 pt of travel. With no row on screen yet the thumb rests at the top.
    await fireEvent(screen.getByTestId('moments-scrubber'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 344 } },
    });
    const thumb = createGestureController('moments-scrubber-thumb');
    await act(() => {
      thumb.begin({ translationY: 0 });
      thumb.activate({ translationY: 0 });
      thumb.update({ translationY: 160 });
    });
    expect(screen.getByTestId('moments-scrubber-bubble')).toHaveTextContent('Mon, Nov 9');
    await act(() => thumb.update({ translationY: 280 }));
    expect(screen.getByTestId('moments-scrubber-bubble')).toHaveTextContent('Fri, Oct 30');
    expect(onJump).not.toHaveBeenCalled();
    await act(() => thumb.end({ translationY: 280 }));
    expect(onJump).toHaveBeenCalledWith('2026-10-30');
    expect(screen.queryByTestId('moments-scrubber-bubble')).toBeNull();
  });

  it('steps the scrubber a day at a time for a screen reader, from the day the timeline jumped to', async () => {
    const onJump = jest.fn();
    await setup({ scrubber: { days, timeZone: 'Asia/Manila', anchorDay: '2026-11-09', onJump } });
    const handle = screen.getByTestId('moments-scrubber-handle');
    expect(handle.props.accessibilityLabel).toBe('Jump to a date');
    expect(handle.props.accessibilityValue).toEqual({ text: 'Mon, Nov 9' });
    await fireEvent(handle, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onJump).toHaveBeenCalledWith('2026-10-30');
    await fireEvent(handle, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onJump).toHaveBeenLastCalledWith('2026-11-12');
  });

  it('has no scrubber unless the screen gives it one', async () => {
    await setup();
    expect(screen.queryByTestId('moments-scrubber', { includeHiddenElements: true })).toBeNull();
  });
});
