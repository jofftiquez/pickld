import 'react-native-gesture-handler/jestSetup';

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { buildThread, COMMENT_MAX, type CommentRow } from '../commentsModel';
import { CommentsView, type CommentsViewProps } from '../CommentsView';
import { withoutIcons } from '@/components/__tests__/testUtils';
import type { TaggablePerson } from '@/features/edit/mention/useTaggablePeople';
import type { FeedMoment } from '@/features/moments/momentsModel';

const people: TaggablePerson[] = [
  { id: 'u1', username: 'marco_dl', displayName: 'Marco Dela Cruz', avatarUrl: null, closeFriend: false },
];
jest.mock('@/features/edit/mention/useTaggablePeople', () => ({
  useTaggablePeople: (_query: string, { enabled }: { enabled: boolean }) => ({ data: enabled ? people : undefined }),
}));

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const NOW = new Date('2026-11-08T12:00:00Z');
const ME = 'dale-id';

const rows: CommentRow[] = [
  {
    id: 'c1',
    jar_id: 'jar-1',
    user_id: 'mika-id',
    parent_id: null,
    body: 'Lola’s house always looks like the best Sunday.',
    is_hidden: false,
    created_at: '2026-11-08T10:00:00Z',
    author: { display_name: 'Mika Reyes', username: 'mika' },
  },
  {
    id: 'c2',
    jar_id: 'jar-1',
    user_id: ME,
    parent_id: 'c1',
    body: 'Next time you’re coming with us',
    is_hidden: true,
    created_at: '2026-11-08T11:00:00Z',
    author: { display_name: 'Dale Santos', username: 'dale' },
  },
];

async function setup(props: Partial<CommentsViewProps> = {}) {
  const handlers = {
    onBack: jest.fn(),
    onRetry: jest.fn(),
    onSend: jest.fn(async () => true),
    onDelete: jest.fn(),
  };
  await render(
    <CommentsView
      jarTitle="Mika’s Sunday"
      count={1}
      // Viewed by a reader (not the jar owner).
      thread={buildThread(rows, ME, 'mika-id')}
      failed={false}
      unavailable={false}
      myName="Dale Santos"
      now={NOW}
      insets={insets}
      isSending={false}
      sendFailed={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('CommentsView', () => {
  it('shows signed avatars for commenters and the composer, and initials without one (D-93)', async () => {
    await setup({ avatars: { 'mika-id': 'https://photos.test/mika.jpg' }, myAvatarUrl: 'https://photos.test/me.jpg' });
    const hidden = { includeHiddenElements: true };
    expect(within(screen.getByTestId('comment-c1')).queryByText('MR', hidden)).toBeNull();
    // My reply has no avatar in the map; the composer's comes from myAvatarUrl.
    expect(screen.getAllByText('DS', hidden)).toHaveLength(1);
    expect(within(screen.getByTestId('comment-c2')).getByText('DS', hidden)).toBeTruthy();
  });

  it('shows the header, the comment with its age, and my own reply as checking', async () => {
    await setup();
    expect(screen.getByRole('header', { name: 'Comments' })).toBeTruthy();
    expect(screen.getByTestId('comments-subtitle')).toHaveTextContent('Mika’s Sunday · 1');
    // Mika owns the jar, so her comment carries the Author tag; mine doesn't.
    expect(screen.getByTestId('comment-c1')).toHaveTextContent(/Mika Reyes Author · 2h/);
    expect(screen.getByTestId('comment-c2')).toHaveTextContent(/Dale Santos · Checking…/);
    expect(screen.getByTestId('comment-c2')).not.toHaveTextContent(/Author/);
  });

  it('a moment page draws the moment as the standard post above its comments, and its empty thread names the author', async () => {
    const onOpenProfile = jest.fn();
    const onToggleLike = jest.fn();
    const post: FeedMoment = {
      moment_id: 'm1',
      jar_id: 'jar-1',
      author_id: 'mika-id',
      author_username: 'mika',
      author_display_name: 'Mika Reyes',
      author_avatar_path: null,
      slot: 'whoamiwith',
      caption: 'with the barkada @dale',
      captured_at: '2026-12-04T03:00:00Z', // 11:00 AM on Fri, Dec 4 in Manila
      added_at: '2026-12-04T03:00:00Z',
      is_backfilled: false,
      visibility: 'readers',
      edits: {},
      like_count: 2,
      liked: false,
      comment_count: 0,
      jar_tz: 'Asia/Manila',
      jar_local_date: '2026-12-04',
      jar_visible: true,
      fullUrl: null,
      thumbUrl: null,
      comments: [],
    };
    await setup({
      thread: [],
      count: 0,
      onOpenProfile,
      moment: { post, avatarUrl: null, tags: [{ userId: ME, username: 'dale' }], onToggleLike },
    });
    // The same post as the timeline: author, slot and time, its like and comment buttons, the caption's links.
    expect(screen.getByTestId('moments-card-m1')).toHaveTextContent(/Mika Reyes.*11:00/);
    expect(screen.getByRole('header', { name: 'Comments' })).toBeTruthy();
    expect(screen.queryByTestId('comments-subtitle')).toBeNull();
    await fireEvent.press(screen.getByTestId('moments-like-m1'));
    expect(onToggleLike).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('moments-caption-mention-dale', { includeHiddenElements: true }));
    await fireEvent.press(screen.getByTestId('moments-open-m1'));
    expect(onOpenProfile.mock.calls).toEqual([['dale'], ['mika']]);
    expect(screen.getByTestId('comments-empty')).toHaveTextContent('No comments yet. Say something about Mika’s day.');
  });

  it('offers Reply on top-level comments only, and Delete on my own comments only', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Reply to Mika Reyes' })).toBeTruthy();
    expect(screen.queryByTestId('comment-c2-reply')).toBeNull();
    expect(screen.queryByTestId('comment-c1-delete')).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete Dale Santos’s comment' })).toBeTruthy();
  });

  it('replies to a comment and clears the input once it is saved', async () => {
    const { onSend } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Reply to Mika Reyes' }));
    expect(screen.getByTestId('comments-replying')).toHaveTextContent('Replying to Mika Reyes', withoutIcons);
    await fireEvent.changeText(screen.getByTestId('comments-input'), '  See you there  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith('See you there', 'c1');
    // The text is drawn as the input's children (green @names), not its value.
    expect(screen.getByTestId('comments-input')).toHaveTextContent(/^$/);
    expect(screen.queryByTestId('comments-replying')).toBeNull();
  });

  it('offers the people you can mention at an @, and sends the picked @username as plain text', async () => {
    const { onSend } = await setup();
    const input = screen.getByTestId('comments-input');
    await fireEvent.changeText(input, 'ask @ma');
    await fireEvent(input, 'selectionChange', { nativeEvent: { selection: { start: 7, end: 7 } } });
    await fireEvent.press(screen.getByTestId('editor-caption-mention-marco_dl'));
    expect(screen.queryByTestId('editor-caption-mentions')).toBeNull();
    await fireEvent.press(screen.getByTestId('comments-send'));
    expect(onSend).toHaveBeenCalledWith('ask @marco_dl', null);
  });

  it('keeps the text when saving failed', async () => {
    const onSend = jest.fn(async () => false);
    await setup({ onSend, sendFailed: true });
    await fireEvent.changeText(screen.getByTestId('comments-input'), 'Hello');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByTestId('comments-input')).toHaveTextContent('Hello');
    expect(screen.getByTestId('comments-send-failed')).toBeTruthy();
  });

  it('does not send empty text, and counts down near the 300-character limit', async () => {
    const { onSend } = await setup();
    await fireEvent.changeText(screen.getByTestId('comments-input'), '   ');
    await fireEvent.press(screen.getByTestId('comments-send'));
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByTestId('comments-input')).toHaveProp('maxLength', COMMENT_MAX);
    expect(screen.queryByTestId('comments-counter')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('comments-input'), 'x'.repeat(COMMENT_MAX - 1));
    expect(screen.getByTestId('comments-counter')).toHaveTextContent('1 character left');
  });

  it('deletes a comment only after confirming', async () => {
    const { onDelete } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete Dale Santos’s comment' }));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('comments-delete-confirm'));
    expect(onDelete).toHaveBeenCalledWith('c2');
  });

  it('opens each commenter’s profile from their avatar or name, and an @name in a comment', async () => {
    const onOpenProfile = jest.fn();
    const mention: CommentRow = {
      ...rows[0]!,
      id: 'c3',
      body: 'Ask @jun about it',
      created_at: '2026-11-08T10:30:00Z',
    };
    await setup({ onOpenProfile, thread: buildThread([...rows, mention], ME, 'mika-id') });
    await fireEvent.press(screen.getByTestId('comment-c1-avatar'));
    await fireEvent.press(screen.getByTestId('comment-c2-name'));
    await fireEvent.press(screen.getByTestId('comment-c3-mention-jun'));
    expect(onOpenProfile.mock.calls).toEqual([['mika'], ['dale'], ['jun']]);
  });

  it('draws no photo on a jar’s thread', async () => {
    await setup({ count: 4 });
    expect(screen.getByTestId('comments-subtitle')).toHaveTextContent('Mika’s Sunday · 4');
    expect(screen.queryByTestId('moment-view-photo', { includeHiddenElements: true })).toBeNull();
    expect(within(screen.getByTestId('comments-list')).getByTestId('comment-c1')).toBeTruthy();
    expect(screen.getByTestId('comments-input')).toBeTruthy();
  });

  it('shows an empty thread, and hides the input on a jar the viewer can’t see', async () => {
    await setup({ thread: [], count: 0 });
    expect(screen.getByTestId('comments-empty')).toHaveTextContent('No comments yet. Say something kind.');
    // No "· 0" in the header before the first comment.
    expect(screen.getByTestId('comments-subtitle')).toHaveTextContent(/^Mika’s Sunday$/);
    await setup({ unavailable: true, thread: undefined });
    expect(screen.getByTestId('comments-unavailable')).toBeTruthy();
    expect(screen.queryByTestId('comments-input')).toBeNull();
  });
});
