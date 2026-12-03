import 'react-native-gesture-handler/jestSetup';

import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import type { JarMoment, JarPageData } from '@/features/jar/jarPage';
import type { CommentPreview } from '@/features/moments/momentsModel';
import { commentPreviews, type CommentPreviews } from '@/features/moments/useMomentsFeed';
import { createQueryClient, persistOptions } from '@/lib/queryClient';
import { withoutIcons } from '@/components/__tests__/testUtils';

import { MomentTagsPanel, type MomentTagsPanelProps } from '../MomentTagsPanel';
import { MomentViewer, type MomentViewerProps } from '../MomentViewer';
import { jarViewerItems } from '../viewerItems';

// The saved query cache (expo-sqlite's key-value store) and the comment previews RPC, for the relaunch test.
const mockDisk = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockDisk.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockDisk.set(k, v),
    removeItem: async (k: string) => void mockDisk.delete(k),
  },
}));
const mockPreviewRows: CommentPreview[] = [];
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({ rpc: async () => ({ data: mockPreviewRows, error: null }) }),
}));

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const READER = 'reader-id';
const DALE = 'dale-id';

function moment(over: Partial<JarMoment> & Pick<JarMoment, 'id' | 'slot'>): JarMoment {
  return {
    status: 'live',
    visibility: 'readers',
    is_backfilled: false,
    caption: null,
    captured_at: '2026-11-08T23:30:00Z', // 7:30 AM on Mon, Nov 9 in Manila
    added_at: '2026-11-08T23:30:00Z',
    edits: {},
    like_count: 0,
    thumbUrl: null,
    fullUrl: `https://photos.test/${over.id}.webp`,
    ...over,
  };
}

// Slot order: whereami, mebusywith, whoamiwith, ootd, selfie, morning, afternoon, evening.
const jar: JarPageData = {
  jar: {
    id: 'jar-1',
    user_id: DALE,
    local_date: '2026-11-09',
    tz: 'Asia/Manila',
    moment_count: 6,
    visible_count: 3,
    like_count: 0,
    comment_count: 3,
  },
  author: { username: 'dale', display_name: 'Dale Santos' },
  moments: [
    moment({ id: 'evening', slot: 'evening' }),
    moment({ id: 'ootd', slot: 'ootd', caption: 'Green shirt with @mika.', like_count: 12, comment_count: 3 }),
    moment({ id: 'private', slot: 'selfie', visibility: 'only_me' }),
    moment({ id: 'checking', slot: 'morning', status: 'checking' }),
    moment({ id: 'removed', slot: 'afternoon', status: 'removed' }),
    moment({ id: 'whereami', slot: 'whereami' }),
  ],
  viewerId: READER,
  liked: { jar: false, moments: [] },
};

const loveIt: CommentPreview = {
  moment_id: 'ootd',
  comment_id: 'c1',
  body: 'love it',
  created_at: '2026-11-09T01:00:00Z',
  author_username: 'jun',
  author_display_name: 'Jun Cruz',
};
const previews: CommentPreviews = { ootd: [loveIt] };

async function setup(
  props: Partial<MomentViewerProps> & { data?: JarPageData; previews?: CommentPreviews | undefined } = {},
) {
  const { data = jar, previews: shown = previews, ...rest } = props;
  const handlers = {
    onBack: jest.fn(),
    onToggleLike: jest.fn(),
    onOpenComments: jest.fn(),
    onOpenProfile: jest.fn(),
  };
  await render(
    <MomentViewer
      items={jarViewerItems(data, shown)}
      startKey="ootd"
      title="Dale’s Monday"
      viewerId={data.viewerId}
      insets={insets}
      locale="en-US"
      {...handlers}
      {...rest}
    />,
  );
  return handlers;
}

const current = () => screen.getByTestId('viewer-thumb-current');

describe('MomentViewer', () => {
  it('opens on the moment as the timeline post, with one thumbnail per moment the reader may see', async () => {
    await setup();
    expect(screen.getByTestId('viewer-title')).toHaveTextContent('Dale’s Monday');
    expect(screen.getByTestId('moments-card-ootd')).toBeTruthy();
    expect(screen.getByLabelText('12 likes')).toBeTruthy();
    // The moment's own thread, not the jar's (D-51).
    expect(screen.getByLabelText('3 comments')).toBeTruthy();
    // whereami, ootd, evening: the private, checking and removed moments are nowhere, not even in the strip.
    expect(current()).toHaveProp('accessibilityLabel', 'Moment 2 of 3: #ootd');
    expect(screen.getByTestId('viewer-thumb-whereami')).toBeTruthy();
    expect(screen.getByTestId('viewer-thumb-evening')).toBeTruthy();
    for (const slot of ['selfie', 'morning', 'afternoon']) {
      expect(screen.queryByTestId(`viewer-thumb-${slot}`)).toBeNull();
      expect(screen.queryByTestId(`viewer-page-${slot}`)).toBeNull();
    }
  });

  it('jumps with the strip and follows a swipe', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('viewer-thumb-evening'));
    expect(current()).toHaveProp('accessibilityLabel', 'Moment 3 of 3: #evening');
    await fireEvent(screen.getByTestId('viewer-pager'), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: 0, y: 0 } },
    });
    expect(current()).toHaveProp('accessibilityLabel', 'Moment 1 of 3: #whereami');
    await fireEvent(screen.getByTestId('viewer-pager'), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: Dimensions.get('window').width, y: 0 } },
    });
    expect(current()).toHaveProp('accessibilityLabel', 'Moment 2 of 3: #ootd');
  });

  it('a single moment has no strip', async () => {
    await setup({ data: { ...jar, moments: [moment({ id: 'ootd', slot: 'ootd' })] } });
    expect(screen.getByTestId('moments-card-ootd')).toBeTruthy();
    expect(screen.queryByTestId('viewer-strip')).toBeNull();
  });

  it('never opens a private moment for a reader, but does for its owner', async () => {
    await setup({ startKey: 'private' });
    expect(screen.getByTestId('viewer-not-available')).toBeTruthy();
    expect(screen.queryByTestId('moments-card-private')).toBeNull();

    await setup({ startKey: 'private', data: { ...jar, viewerId: DALE } });
    expect(screen.getByTestId('moments-card-private')).toBeTruthy();
    expect(current()).toHaveProp('accessibilityLabel', 'Moment 3 of 4: #selfie');
  });

  it('likes, opens the thread and More for the moment on screen', async () => {
    const onMore = jest.fn();
    const { onToggleLike, onOpenComments } = await setup({ onMore: (item) => () => onMore(item.key) });
    await fireEvent.press(screen.getByTestId('moments-like-ootd'));
    await fireEvent.press(screen.getByTestId('moments-comments-ootd'));
    await fireEvent.press(screen.getByTestId('moments-more-ootd'));
    expect(onToggleLike.mock.calls.map(([item]) => item.key)).toEqual(['ootd']);
    expect(onOpenComments.mock.calls.map(([item]) => item.key)).toEqual(['ootd']);
    expect(onMore).toHaveBeenCalledWith('ootd');
    // Share only where the screen offers it (the owner's live, non-private moment, D-83).
    expect(screen.queryByTestId('moments-share-ootd')).toBeNull();
  });

  it('every name opens its profile: the author, a commenter and a tagged @name', async () => {
    const { onOpenProfile, onOpenComments } = await setup({
      tags: { ootd: [{ userId: 'mika-id', username: 'mika' }] },
    });
    await fireEvent.press(screen.getByTestId('moments-open-ootd'));
    await fireEvent.press(screen.getByTestId('moments-commenter-c1'));
    // The caption is read with the header, so its link is hidden from screen readers; the Tagged row has it too.
    await fireEvent.press(screen.getByTestId('moments-caption-mention-mika', { includeHiddenElements: true }));
    expect(onOpenProfile.mock.calls).toEqual([['dale'], ['jun'], ['mika']]);
    expect(onOpenComments).not.toHaveBeenCalled();
  });

  it('still opens after a relaunch, with comment previews read back from the saved query cache', async () => {
    const key = ['commentPreviews', READER, 'ootd'];
    const relaunch = async (data: unknown) => {
      const before = createQueryClient();
      before.setQueryData(key, data);
      await persistQueryClientSave({ queryClient: before, ...persistOptions });
      before.clear();
      const after = createQueryClient();
      await persistQueryClientRestore({ queryClient: after, ...persistOptions });
      const restored = after.getQueryData<CommentPreviews>(key);
      after.clear();
      return restored;
    };

    // What the viewer's query caches now, saved and read back.
    mockPreviewRows.splice(0, mockPreviewRows.length, loveIt);
    await setup({ previews: await relaunch(await commentPreviews(['ootd'])) });
    expect(screen.getByTestId('moments-comment-previews-ootd')).toHaveTextContent(/love it/);
    screen.unmount();

    // A cache 4.0.3 saved, when the previews were a Map: JSON kept it as {}. It opens with no previews until they load.
    await setup({ previews: await relaunch(new Map([['ootd', [loveIt]]])) });
    expect(screen.getByTestId('moments-open-ootd')).toBeTruthy();
    expect(screen.queryByTestId('moments-comment-previews-ootd')).toBeNull();
  });

  it('goes back', async () => {
    const { onBack } = await setup();
    await fireEvent.press(screen.getByTestId('viewer-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('MomentTagsPanel: answering a tag (0191)', () => {
  const tags = [{ userId: READER, username: 'rea' }];
  const together = (status: 'requested' | 'approved' | 'declined') => [
    { moment_id: 'ootd', user_id: READER, author_id: DALE, status },
  ];
  const panel = async (props: Partial<MomentTagsPanelProps> = {}) => {
    const handlers = { onTogether: jest.fn(), onRemoveTag: jest.fn(), onOpenProfile: jest.fn() };
    await render(
      <MomentTagsPanel
        momentId="ootd"
        authorId={DALE}
        authorName="Dale Santos"
        viewerId={READER}
        tags={tags}
        together={[]}
        {...handlers}
        {...props}
      />,
    );
    return handlers;
  };

  it('asks the person tagged to add it to their profile, or remove the tag after confirming', async () => {
    const { onTogether, onRemoveTag } = await panel();
    expect(screen.getByTestId('moment-tag-review')).toHaveTextContent(/Dale tagged you/);
    await fireEvent.press(screen.getByRole('button', { name: 'Add to profile' }));
    expect(onTogether).toHaveBeenLastCalledWith({ kind: 'request', momentId: 'ootd' });
    // Removing can't be undone, so it asks first.
    await fireEvent.press(screen.getByTestId('moment-tag-remove'));
    expect(onRemoveTag).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('remove-tag-confirm'));
    expect(onRemoveTag).toHaveBeenCalledWith('ootd');
  });

  it('says once it is on their profile, and can take it off', async () => {
    const { onTogether } = await panel({ together: together('approved') });
    expect(screen.queryByTestId('moment-tag-review')).toBeNull();
    expect(screen.getByTestId('moment-tag-added')).toHaveTextContent(/On your profile/, withoutIcons);
    await fireEvent.press(screen.getByRole('button', { name: 'Take off profile' }));
    expect(onTogether).toHaveBeenLastCalledWith({ kind: 'remove', momentId: 'ootd', userId: READER });
  });

  it('asks the author nothing: they see who added it, can take it off, and a tagged name opens its profile', async () => {
    const { onTogether, onOpenProfile } = await panel({ viewerId: DALE, together: together('approved') });
    expect(screen.queryByTestId('moment-tag-review')).toBeNull();
    expect(screen.getByTestId('moment-together-rea')).toHaveTextContent(/On @rea’s profile/);
    await fireEvent.press(screen.getByTestId('moment-together-remove-rea'));
    expect(onTogether).toHaveBeenLastCalledWith({ kind: 'remove', momentId: 'ootd', userId: READER });
    await fireEvent.press(screen.getByTestId('moment-tag-rea'));
    expect(onOpenProfile).toHaveBeenCalledWith('rea');
  });
});
