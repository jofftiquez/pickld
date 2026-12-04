import 'react-native-gesture-handler/jestSetup';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import { filterMatrices } from '@/features/edit/filters';
import { colors, sizes, space } from '@/theme/tokens';

import { buildTodayGrid, type ServerMoment } from '../todayGrid';
import { TodayView, type TodayViewProps } from '../TodayView';
import { withoutIcons } from '@/components/__tests__/testUtils';

const TZ = 'Asia/Manila';
const NOW = new Date('2026-11-10T08:15:00+08:00'); // Tue, Nov 10, morning

function live(slot: ServerMoment['slot']): ServerMoment {
  return {
    id: `m-${slot}`,
    slot,
    status: 'live',
    visibility: 'readers' as const,
    is_backfilled: false,
    captured_at: '2026-11-09T23:30:00Z',
    added_at: '2026-11-09T23:31:00Z',
    thumbUrl: null,
  };
}

async function renderToday(props: Partial<TodayViewProps> = {}) {
  const onCapture = jest.fn();
  const onOpenMyDays = jest.fn();
  const onRetry = jest.fn();
  const onOpenMoment = jest.fn();
  await render(
    <TodayView
      now={NOW}
      tz={TZ}
      tiles={buildTodayGrid({ localDate: '2026-11-10', moments: [], queue: [], nowSlot: 'morning' })}
      hasAnyJar={false}
      displayName="Dale Cruz"
      avatarUrl={null}
      readerCount={0}
      insets={{ top: 47, bottom: 34 }}
      onCapture={onCapture}
      onOpenMyDays={onOpenMyDays}
      onRetry={onRetry}
      onOpenMoment={onOpenMoment}
      {...props}
    />,
  );
  return { onCapture, onOpenMyDays, onRetry, onOpenMoment };
}

/** A sideways drag on the page, as far and as fast as given. */
async function swipe(translationX: number, velocityX = 0, translationY = 0) {
  const pan = createGestureController('day-swipe');
  await act(() => {
    pan.begin({ translationX: 0, translationY: 0 });
    pan.activate({ translationX: 0, translationY: 0 });
    pan.update({ translationX, translationY, velocityX });
    pan.end({ translationX, translationY, velocityX });
  });
}

describe('TodayView', () => {
  // Joff: swiping right steps to the day before, left to the day after, like ‹ and ›.
  it('a swipe right steps to the day before and a swipe left to the day after; a short drag does nothing', async () => {
    const onStep = jest.fn();
    await renderToday({
      day: { date: '2026-11-08', onBack: jest.fn() },
      step: { previous: '2026-11-07', next: '2026-11-09', onStep },
    });
    await swipe(30);
    expect(onStep).not.toHaveBeenCalled();
    await swipe(120);
    expect(onStep).toHaveBeenLastCalledWith('2026-11-07');
    await swipe(-120);
    expect(onStep).toHaveBeenLastCalledWith('2026-11-09');
    // A quick flick counts even when it is short.
    await swipe(-40, -900);
    expect(onStep).toHaveBeenCalledTimes(3);
  });

  it('on Today a swipe left does nothing: there are no future days', async () => {
    const onStep = jest.fn();
    await renderToday({ step: { previous: '2026-11-09', next: null, onStep } });
    await swipe(-120);
    expect(onStep).not.toHaveBeenCalled();
    await swipe(120);
    expect(onStep).toHaveBeenCalledWith('2026-11-09');
  });

  it('shows the Pending uploads button with its count only when something is pending', async () => {
    const onOpenPending = jest.fn();
    await renderToday({ onOpenPending, pendingCount: 0 });
    expect(screen.queryByTestId('today-pending')).toBeNull();
    await renderToday({ onOpenPending, pendingCount: 3 });
    // The count is drawn over the button and spoken in its label, so it is hidden from VoiceOver.
    expect(screen.getByTestId('today-pending-count', { includeHiddenElements: true })).toHaveTextContent('3');
    await fireEvent.press(screen.getByLabelText('Pending uploads, 3 moments'));
    expect(onOpenPending).toHaveBeenCalled();
  });

  it('has the notifications bell, with the unread dot only when something is unread', async () => {
    const onOpenNotifications = jest.fn();
    await renderToday({ onOpenNotifications, hasUnread: false });
    expect(screen.queryByTestId('today-notifications-dot')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Notifications' }));
    expect(onOpenNotifications).toHaveBeenCalledTimes(1);
    await renderToday({ onOpenNotifications, hasUnread: true });
    expect(screen.getByTestId('today-notifications-dot')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Notifications, unread' }));
    expect(onOpenNotifications).toHaveBeenCalledTimes(2);
  });

  it('first day: shows "Your first jar" and no count or Publish', async () => {
    await renderToday();
    expect(screen.getByText('Your first jar')).toBeTruthy();
    expect(screen.getByText('Eight moments fill it up. Start with whatever’s in front of you right now.')).toBeTruthy();
    expect(screen.queryByText(/of 8 moments/)).toBeNull();
    expect(screen.queryByTestId('today-publish')).toBeNull();
    expect(screen.getByText('Tue, Nov 10 · Good morning, Dale')).toBeTruthy();
    expect(screen.getByTestId('screen-title')).toHaveTextContent('Today');
  });

  it('a queued first moment replaces the first-day card with the count', async () => {
    await renderToday({
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        moments: [],
        nowSlot: 'morning',
        queue: [
          {
            id: 1,
            slot: 'ootd',
            state: 'queued',
            localDate: '2026-11-10',
            photoUri: 'file:///q/ootd.webp',
            thumbUri: null,
            capturedAt: null,
            visibility: 'readers' as const,
          },
        ],
      }),
    });
    expect(screen.queryByText('Your first jar')).toBeNull();
    expect(screen.getByText('1 of 8 moments')).toBeTruthy();
  });

  it('published, Only me: the card says who, then likes and when, 1 like reads singular, no promise of sharing', async () => {
    const onOpenVisibility = jest.fn();
    await renderToday({
      hasAnyJar: true,
      tiles: buildTodayGrid({ localDate: '2026-11-10', moments: [live('ootd')], queue: [], nowSlot: 'morning' }),
      published: { visibility: 'only_me', publishedAt: '2026-11-09T23:05:00Z', likeCount: 1 },
      onOpenVisibility,
    });
    // Inside the jar card, not a banner above it.
    const card = within(screen.getByTestId('jar-card'));
    expect(card.getByText('Only you')).toBeTruthy();
    expect(card.getByText('1 like ·')).toBeTruthy();
    expect(card.getByText('Published 7:05 AM')).toBeTruthy();
    expect(screen.queryByText(/go out automatically/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Published, Only you' }));
    expect(onOpenVisibility).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('today-published-text'));
    expect(onOpenVisibility).toHaveBeenCalledTimes(2);
  });

  it('normal day: count, readers, a disabled Publish, and the 8 tiles in order', async () => {
    const moments = (['whereami', 'mebusywith', 'ootd', 'selfie', 'morning'] as const).map(live);
    await renderToday({
      hasAnyJar: true,
      readerCount: 312,
      tiles: buildTodayGrid({ localDate: '2026-11-10', moments, queue: [], nowSlot: 'afternoon' }),
    });
    expect(screen.queryByText('Your first jar')).toBeNull();
    expect(screen.getByText('5 of 8 moments')).toBeTruthy();
    expect(screen.getByText('in today’s jar · 312 readers')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    const tileIds = screen.getAllByTestId(
      /^tile-(whereami|mebusywith|whoamiwith|ootd|selfie|morning|afternoon|evening)$/,
    );
    expect(tileIds.map((el) => el.props.testID)).toEqual([
      'tile-whereami',
      'tile-mebusywith',
      'tile-whoamiwith',
      'tile-ootd',
      'tile-selfie',
      'tile-morning',
      'tile-afternoon',
      'tile-evening',
    ]);
    expect(screen.getAllByText('Tap to capture')).toHaveLength(1);
    expect(screen.getByRole('button', { name: '#afternoon, now, tap to capture' })).toBeTruthy();
  });

  it('says "1 reader" for one reader and leaves the count out while it is unknown', async () => {
    await renderToday({ hasAnyJar: true, readerCount: 1 });
    expect(screen.getByText('in today’s jar · 1 reader')).toBeTruthy();
    await renderToday({ hasAnyJar: true, readerCount: null });
    expect(screen.getByText('in today’s jar')).toBeTruthy();
  });

  it('greets without a name while signed out', async () => {
    await renderToday({ displayName: null, hasAnyJar: null });
    expect(screen.getByText('Tue, Nov 10 · Good morning')).toBeTruthy();
    expect(screen.queryByTestId('today-avatar')).toBeNull();
  });

  it('empty and Now tiles open Capture for their slot; the calendar opens My days', async () => {
    const { onCapture, onOpenMyDays } = await renderToday();
    await fireEvent.press(screen.getByRole('button', { name: '#morning, now, tap to capture' }));
    await fireEvent.press(screen.getByRole('button', { name: '#evening, empty' }));
    expect(onCapture.mock.calls).toEqual([['morning'], ['evening']]);
    await fireEvent.press(screen.getByRole('button', { name: 'My jars' }));
    expect(onOpenMyDays).toHaveBeenCalledTimes(1);
  });

  it('the stickers button beside the calendar opens the Stickers page (D-61)', async () => {
    const onOpenStickers = jest.fn();
    await renderToday({ onOpenStickers });
    await fireEvent.press(screen.getByRole('button', { name: 'Stickers' }));
    expect(onOpenStickers).toHaveBeenCalledTimes(1);
  });

  it('offline: the banner says how many moments are saved, above the jar card (UploadStates)', async () => {
    await renderToday({ hasAnyJar: true, offlineCount: 2 });
    const banner = screen.getByTestId('offline-banner');
    expect(banner).toHaveTextContent(
      'You’re offline. 2 moments are saved on your phone and will upload when you’re back.',
      withoutIcons,
    );
    expect(banner.props.accessibilityLabel).toBe(
      'You’re offline. 2 moments are saved on your phone and will upload when you’re back.',
    );
    await renderToday({ hasAnyJar: true, offlineCount: 1 });
    expect(screen.getByTestId('offline-banner')).toHaveTextContent(
      'You’re offline. 1 moment is saved on your phone and will upload when you’re back.',
      withoutIcons,
    );
  });

  it('no banner while online', async () => {
    await renderToday({ hasAnyJar: true, offlineCount: null });
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    expect(screen.queryByText(/offline/)).toBeNull();
  });

  it('upload states: waiting, uploading and failed tiles; Retry passes the queue item id', async () => {
    const item = (
      id: number,
      slot: 'whereami' | 'selfie' | 'morning' | 'ootd',
      state: 'queued' | 'uploading' | 'failed' | 'conflict',
    ) => ({
      id,
      slot,
      state,
      localDate: '2026-11-10',
      photoUri: `file:///q/${slot}.webp`,
      thumbUri: null,
      capturedAt: null,
      visibility: 'readers' as const,
    });
    const { onRetry, onCapture } = await renderToday({
      hasAnyJar: true,
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        moments: [live('ootd')],
        queue: [
          item(11, 'whereami', 'queued'),
          item(12, 'selfie', 'uploading'),
          item(13, 'morning', 'failed'),
          item(14, 'ootd', 'conflict'),
        ],
        nowSlot: 'afternoon',
      }),
    });
    expect(screen.getByText('Waiting for connection')).toBeTruthy();
    expect(screen.getByText('Uploading')).toBeTruthy(); // the worker reports no progress: indeterminate
    expect(screen.getByText('Didn’t upload')).toBeTruthy();
    // Only the failed tile has Retry; the conflict leaves the server moment showing.
    expect(screen.getAllByRole('button', { name: /^Retry / })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry #morning' }));
    expect(onRetry.mock.calls).toEqual([[13]]);
    expect(onCapture).not.toHaveBeenCalled();
  });

  it('pads the bottom so the last row clears the floating tab bar', async () => {
    await renderToday();
    const style = screen.getByTestId('today-scroll').props.contentContainerStyle as object[];
    const bottom = Object.assign({}, ...style) as { paddingBottom: number };
    expect(bottom.paddingBottom).toBe(34 + sizes.tabBar + space.lg);
  });

  it('checking and removed server moments open their moment; filled and queued checking tiles do not (M2-21)', async () => {
    const { onOpenMoment, onCapture } = await renderToday({
      hasAnyJar: true,
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        moments: [
          live('whereami'),
          { ...live('mebusywith'), id: 'm-checking', status: 'checking' },
          { ...live('ootd'), id: 'm-removed', status: 'removed' },
        ],
        queue: [
          {
            id: 7,
            slot: 'selfie',
            state: 'uploaded',
            localDate: '2026-11-10',
            photoUri: 'file:///q/selfie.webp',
            thumbUri: null,
            capturedAt: '2026-11-10T00:10:00Z',
            visibility: 'readers' as const,
          },
        ],
        nowSlot: 'morning',
      }),
    });

    await fireEvent.press(screen.getByTestId('tile-mebusywith'));
    expect(onOpenMoment).toHaveBeenLastCalledWith('m-checking');
    await fireEvent.press(screen.getByTestId('tile-ootd'));
    expect(onOpenMoment).toHaveBeenLastCalledWith('m-removed');
    expect(screen.getByRole('button', { name: '#ootd, removed, tap to see why' })).toBeTruthy();

    // Not pressable: a live tile (Moment detail is M3-08) and a checking tile still waiting for its server row.
    expect(screen.getByTestId('tile-whereami')).toBeDisabled();
    expect(screen.getByTestId('tile-selfie')).toBeDisabled();
    expect(onOpenMoment).toHaveBeenCalledTimes(2);
    expect(onCapture).not.toHaveBeenCalled();
    // A removed moment doesn't count toward the jar.
    expect(screen.getByText('3 of 8 moments')).toBeTruthy();
  });
});

describe('TodayView: the line for the day, then the eight slots, three 3:4 tiles to a row', () => {
  const slotOrLine = /^(day-line|tile-(whereami|mebusywith|whoamiwith|ootd|selfie|morning|afternoon|evening))$/;
  function rows(label = 'Today’s moments') {
    // Each grid row holds its cells; read them back as testIDs (spacer cells have none).
    return screen.getByLabelText(label).children.map((row) =>
      within(row as never)
        .queryAllByTestId(slotOrLine)
        .map((cell) => cell.props.testID),
    );
  }
  const full = [
    ['day-line', 'tile-whereami', 'tile-mebusywith'],
    ['tile-whoamiwith', 'tile-ootd', 'tile-selfie'],
    ['tile-morning', 'tile-afternoon', 'tile-evening'],
  ];
  const slotsAlone = [
    ['tile-whereami', 'tile-mebusywith', 'tile-whoamiwith'],
    ['tile-ootd', 'tile-selfie', 'tile-morning'],
    ['tile-afternoon', 'tile-evening'],
  ];

  it('the line is the first cell on Today and a day page, so the grid is a full 3×3', async () => {
    const dayLine = { id: '2026-11-10', line: 'Rain all day', onSave: jest.fn() };
    await renderToday({ hasAnyJar: true, dayLine });
    expect(rows()).toEqual(full);
    expect(screen.getByTestId('day-line-text')).toHaveTextContent('“Rain all day”');
    await renderToday({ hasAnyJar: true, dayLine, day: { date: '2026-11-08', onBack: jest.fn() } });
    expect(rows('This day’s moments')).toEqual(full);
  });

  it('a tap opens the field above the grid; Save puts the line back in its cell', async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    await renderToday({ hasAnyJar: true, dayLine: { id: '2026-11-10', line: null, onSave } });
    await fireEvent.press(screen.getByRole('button', { name: 'Add a line for the day' }));
    expect(screen.getByLabelText('Line for the day').props.value).toBe('');
    expect(rows()).toEqual(slotsAlone);
    await fireEvent.changeText(screen.getByLabelText('Line for the day'), 'Moved in');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith('Moved in');
    expect(screen.queryByTestId('day-line-editor')).toBeNull();
    expect(rows()).toEqual(full);
  });

  it('before the day can take a line the cell stays, turned off, so the slots never shift', async () => {
    await renderToday({ hasAnyJar: true, dayLine: null });
    expect(rows()).toEqual(full);
    expect(screen.getByRole('button', { name: 'Add a line for the day' })).toBeDisabled();
  });

  it('large text keeps the line as a row above the grid and the slots alone in it', async () => {
    Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 2 } });
    try {
      await renderToday({ hasAnyJar: true, dayLine: { id: '2026-11-10', line: 'Rain all day', onSave: jest.fn() } });
      expect(rows()).toEqual(slotsAlone);
      expect(screen.getByTestId('day-line-text')).toHaveTextContent('“Rain all day”');
    } finally {
      Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 1 } });
    }
  });
});

describe('TodayView: tiles open the moment preview (QA item 3, D-54)', () => {
  const queued = (id: number, slot: ServerMoment['slot'], state: 'queued' | 'uploading' | 'failed' | 'uploaded') => ({
    id,
    slot,
    state,
    localDate: '2026-11-10',
    photoUri: `file:///q/${slot}.webp`,
    thumbUri: null,
    capturedAt: '2026-11-10T00:10:00Z',
    visibility: 'readers' as const,
  });

  it('live moments and waiting or failed photos open the preview; uploading, checking, removed and empty tiles do not', async () => {
    const onOpenPreview = jest.fn();
    const { onOpenMoment, onCapture } = await renderToday({
      hasAnyJar: true,
      onOpenPreview,
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        moments: [
          live('whereami'),
          { ...live('mebusywith'), id: 'm-checking', status: 'checking' },
          { ...live('ootd'), id: 'm-removed', status: 'removed' },
        ],
        queue: [
          queued(21, 'whoamiwith', 'queued'),
          queued(22, 'selfie', 'uploading'),
          queued(23, 'morning', 'failed'),
          queued(24, 'afternoon', 'uploaded'),
        ],
        nowSlot: 'evening',
      }),
    });

    await fireEvent.press(screen.getByTestId('tile-whereami'));
    await fireEvent.press(screen.getByTestId('tile-whoamiwith'));
    await fireEvent.press(screen.getByTestId('tile-morning'));
    expect(onOpenPreview.mock.calls.map(([tile]) => [tile.slot, tile.momentId, tile.queueId])).toEqual([
      ['whereami', 'm-whereami', null],
      ['whoamiwith', null, 21],
      ['morning', null, 23],
    ]);
    expect(screen.getByTestId('tile-whereami').props.accessibilityHint).toBe('Opens the moment preview');

    // Uploading right now (changing it would race the upload) and uploaded-but-not-loaded: not pressable.
    expect(screen.getByTestId('tile-selfie')).toBeDisabled();
    expect(screen.getByTestId('tile-afternoon')).toBeDisabled();
    // Checking and removed keep opening their moment; Now still opens the camera.
    await fireEvent.press(screen.getByTestId('tile-mebusywith'));
    await fireEvent.press(screen.getByTestId('tile-ootd'));
    await fireEvent.press(screen.getByTestId('tile-evening'));
    expect(onOpenMoment.mock.calls).toEqual([['m-checking'], ['m-removed']]);
    expect(onCapture.mock.calls).toEqual([['evening']]);
    expect(onOpenPreview).toHaveBeenCalledTimes(3);
  });
});

describe('TodayView: the cover badge (D-98)', () => {
  it('badges only the jar’s cover tile and says so', async () => {
    await renderToday({
      hasAnyJar: true,
      coverMomentId: 'm-ootd',
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        nowSlot: 'afternoon',
        jarTz: TZ,
        moments: [live('ootd'), live('whereami')],
        queue: [],
      }),
    });
    expect(within(screen.getByTestId('tile-ootd')).getByTestId('tile-cover')).toHaveTextContent('Cover');
    expect(within(screen.getByTestId('tile-whereami')).queryByTestId('tile-cover')).toBeNull();
    expect(screen.getByTestId('tile-ootd').props.accessibilityLabel).toContain('cover');
  });
});

describe('TodayView: tiles draw moments with their edits (M2-18)', () => {
  const hidden = { includeHiddenElements: true } as const;
  const sticker = {
    id: 's1',
    type: 'sticker',
    stickerId: '4fec3a86-8a82-4601-fe12-fdbf36bead43',
    asset: 'stickers/everyday/kape-muna.png',
    label: 'Kape muna',
    x: 0.3,
    y: 0.3,
    scale: 0.4,
    rotation: 0.2,
  };
  const stamp = { ...sticker, id: 'st', asset: 'stickers/stamps/time.png', label: 'Time', stamp: 'time' };
  const serverEdits = { v: 1, filter: 'merienda', overlays: [sticker, stamp] };

  async function renderWithEdits() {
    await renderToday({
      hasAnyJar: true,
      tiles: buildTodayGrid({
        localDate: '2026-11-10',
        nowSlot: 'afternoon',
        jarTz: TZ,
        moments: [
          { ...live('ootd'), thumbUrl: 'https://photos.test/ootd.webp', edits: serverEdits },
          { ...live('selfie'), status: 'checking', thumbUrl: 'https://photos.test/selfie.webp', edits: serverEdits },
          { ...live('whereami'), thumbUrl: 'https://photos.test/whereami.webp', edits: {} },
        ],
        queue: [
          {
            id: 4,
            slot: 'morning',
            state: 'queued',
            localDate: '2026-11-10',
            photoUri: 'file:///q/morning.webp',
            thumbUri: 'file:///q/morning-thumb.webp',
            capturedAt: '2026-11-10T00:05:00Z',
            visibility: 'readers' as const,
            tz: TZ,
            createdAt: Date.parse('2026-11-10T00:05:00Z'),
            edits: {
              v: 1,
              filter: 'original',
              overlays: [{ id: 'b1', type: 'bubble', text: 'hello', x: 0.5, y: 0.5, scale: 0.5, rotation: 0 }],
            },
          },
        ],
      }),
    });
    // The tile's width comes from the grid: lay the moment out in a 171 × 116 tile.
    for (const slot of ['ootd', 'morning']) {
      await fireEvent(screen.getByTestId(`tile-${slot}-moment`, hidden), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 171, height: 116 } },
      });
    }
  }

  it('a live moment shows its filter, its stickers and its stamp, cropped like the plain photo', async () => {
    await renderWithEdits();
    const tile = within(screen.getByTestId('tile-ootd-moment', hidden));
    expect(tile.getByTestId('moment-overlay-s1', hidden)).toBeTruthy();
    expect(tile.getByTestId('skia-image', hidden).props.accessibilityHint).toBe('https://photos.test/ootd.webp');
    expect(JSON.parse(tile.getByTestId('color-matrix', hidden).props.accessibilityValue.text)).toEqual([
      ...filterMatrices.merienda,
    ]);
    // Captured 23:30 UTC: 7:30 AM in the jar's zone.
    expect(within(tile.getByTestId('sticker-st', hidden)).getByText('7:30 AM', hidden)).toBeTruthy();
    // Drawn 3:4 at the tile's width and centred, so the overlays stay where they are on the photo.
    expect(tile.getByTestId('moment-overlay-s1', hidden).props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ width: 0.4 * 171 })]),
    );
    expect(within(screen.getByTestId('tile-ootd')).queryByTestId('photo-tile-image', hidden)).toBeNull();
    expect(within(screen.getByTestId('tile-whereami')).getByTestId('photo-tile-image', hidden)).toBeTruthy();
    // The tile still speaks for itself; the picture adds no extra stops.
    expect(screen.getByRole('image', { name: '#ootd, 7:30 AM, readers can see it' })).toBeTruthy();
  });

  it('a queued moment shows the edits saved on the phone', async () => {
    await renderWithEdits();
    const tile = within(screen.getByTestId('tile-morning-moment', hidden));
    expect(tile.getByTestId('bubble-b1', hidden)).toBeTruthy();
    expect(tile.getByTestId('moment-view-photo', hidden).props.source).toEqual([
      { uri: 'file:///q/morning-thumb.webp' },
    ]);
  });

  it('a checking moment stays plain and blurred, and a moment without edits keeps the plain photo', async () => {
    await renderWithEdits();
    expect(screen.queryByTestId('tile-selfie-moment', hidden)).toBeNull();
    expect(screen.queryByTestId('tile-whereami-moment', hidden)).toBeNull();
    expect(within(screen.getByTestId('tile-selfie')).queryByTestId('moment-overlay-s1', hidden)).toBeNull();
  });
});

// The day page (D-55, FR-DAY-02): the same view for a past date.
describe('TodayView for a past day', () => {
  const pastTiles = () =>
    buildTodayGrid({
      localDate: '2026-11-08',
      moments: [live('whereami'), { ...live('evening'), is_backfilled: true }],
      queue: [],
      nowSlot: null,
    });

  it('shows the date and Back instead of the greeting, calendar and avatar', async () => {
    const onBack = jest.fn();
    await renderToday({ hasAnyJar: true, tiles: pastTiles(), day: { date: '2026-11-08', onBack } });
    expect(screen.getByTestId('screen-title')).toHaveTextContent('Sunday');
    expect(screen.getByRole('header', { name: 'Sunday, Nov 8, 2026' })).toBeTruthy();
    expect(screen.getByTestId('day-subtitle')).toHaveTextContent('Nov 8, 2026');
    expect(screen.queryByText(/Good morning/)).toBeNull();
    expect(screen.queryByTestId('today-my-days')).toBeNull();
    expect(screen.queryByTestId('today-avatar')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('has no Now tile: every empty slot opens Capture, filled ones the preview', async () => {
    const onOpenPreview = jest.fn();
    const { onCapture } = await renderToday({
      hasAnyJar: true,
      tiles: pastTiles(),
      onOpenPreview,
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    expect(screen.queryByText('Tap to capture')).toBeNull();
    expect(screen.getAllByRole('button', { name: /, empty$/ })).toHaveLength(6);
    await fireEvent.press(screen.getByRole('button', { name: '#morning, empty' }));
    await fireEvent.press(screen.getByRole('button', { name: '#ootd, empty' }));
    expect(onCapture.mock.calls).toEqual([['morning'], ['ootd']]);
    await fireEvent.press(screen.getByTestId('tile-evening'));
    expect(onOpenPreview.mock.calls.map(([tile]) => tile.slot)).toEqual(['evening']);
    expect(screen.getByLabelText('This day’s moments')).toBeTruthy();
  });

  it('an empty day: the slim card says "0 of 8" only, never the first-day card; the tag says "Added later"', async () => {
    await renderToday({
      hasAnyJar: false,
      readerCount: 12,
      tiles: buildTodayGrid({ localDate: '2026-11-08', moments: [], queue: [], nowSlot: null }),
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    expect(screen.queryByText('Your first jar')).toBeNull();
    const card = within(screen.getByTestId('jar-card'));
    expect(card.getByText('0 of 8')).toBeTruthy();
    expect(card.getByLabelText('0 of 8 moments')).toBeTruthy();
    // Nothing to publish or open, and no readers line.
    expect(screen.queryByText(/readers/)).toBeNull();
    expect(screen.queryByTestId('today-publish')).toBeNull();
    expect(card.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('past-day-title')).toHaveTextContent('Past day · Added later');
    expect(
      screen.getByLabelText('This is a past day, not today. Moments you add here show as “Added later”.'),
    ).toBeTruthy();
  });

  // D-156: a past day never passes for Today.
  it('sits on warm paper with the past-day tag; Today has neither', async () => {
    await renderToday({
      hasAnyJar: true,
      tiles: pastTiles(),
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    expect(screen.getByTestId('past-day-screen')).toHaveStyle({ backgroundColor: colors.pastDayPaper });
    expect(screen.getByTestId('past-day-banner')).toBeTruthy();

    await renderToday();
    expect(screen.queryByTestId('past-day-banner')).toBeNull();
    expect(screen.queryByTestId('past-day-screen')).toBeNull();
  });

  it('a full past day reads "Past day", without "Added later"', async () => {
    const slots = [
      'whereami',
      'mebusywith',
      'whoamiwith',
      'ootd',
      'selfie',
      'morning',
      'afternoon',
      'evening',
    ] as const;
    await renderToday({
      hasAnyJar: true,
      tiles: buildTodayGrid({ localDate: '2026-11-08', moments: slots.map((s) => live(s)), queue: [], nowSlot: null }),
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    expect(screen.getByTestId('past-day-title')).toHaveTextContent(/^Past day$/);
    expect(screen.getByLabelText('This is a past day, not today. Every moment is in this jar.')).toBeTruthy();
  });

  // Joff: a past day's card is slim, as nobody reads it when scrolling back.
  it('a published day: the whole slim card opens the jar, with the count and a check and nothing else', async () => {
    const onViewJar = jest.fn();
    const onOpenVisibility = jest.fn();
    await renderToday({
      hasAnyJar: true,
      readerCount: 12,
      tiles: pastTiles(),
      published: { visibility: 'readers', publishedAt: '2026-11-08T13:05:00Z', likeCount: 21 },
      onOpenVisibility,
      day: { date: '2026-11-08', onBack: jest.fn(), onViewJar },
    });
    const card = screen.getByRole('button', { name: '2 of 8 moments, published' });
    expect(card.props.accessibilityHint).toBe('Opens this day’s jar page');
    expect(card).toHaveTextContent('2 of 8', withoutIcons);
    expect(screen.getByTestId('day-published', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('jar-lid', { includeHiddenElements: true })).toBeTruthy();
    // Today's words and buttons stay off it.
    for (const gone of [/likes?/, /Published/, /Readers/, /View jar/]) expect(screen.queryByText(gone)).toBeNull();
    expect(screen.queryByTestId('today-published')).toBeNull();
    expect(screen.queryByTestId('today-publish')).toBeNull();
    await fireEvent.press(card);
    expect(onViewJar).toHaveBeenCalledTimes(1);
    expect(onOpenVisibility).not.toHaveBeenCalled();
  });

  it('an unpublished day: no check, no lid, the card itself does nothing and Publish stays', async () => {
    const onPublish = jest.fn();
    await renderToday({
      hasAnyJar: true,
      tiles: pastTiles(),
      onPublish,
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    const card = within(screen.getByTestId('jar-card'));
    expect(card.getByLabelText('2 of 8 moments')).toBeTruthy();
    expect(screen.queryByTestId('day-published', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('jar-lid', { includeHiddenElements: true })).toBeNull();
    // Publish is the card's only button.
    expect(card.getAllByRole('button')).toHaveLength(1);
    const publish = card.getByRole('button', { name: 'Publish' });
    expect(publish.props.accessibilityHint).toBe('Review this day’s jar and choose who can see it');
    await fireEvent.press(publish);
    expect(onPublish).toHaveBeenCalledTimes(1);
  });

  it('Today keeps the full card: readers line, Publish, and no slim count', async () => {
    await renderToday({ hasAnyJar: true, readerCount: 12, tiles: pastTiles() });
    expect(screen.getByText('2 of 8 moments')).toBeTruthy();
    expect(screen.getByText('in today’s jar · 12 readers')).toBeTruthy();
    expect(screen.queryByText('2 of 8')).toBeNull();
  });

  it('offers Publish only when given one, and pads the bottom without the tab bar', async () => {
    const onPublish = jest.fn();
    await renderToday({
      hasAnyJar: true,
      tiles: pastTiles(),
      onPublish,
      day: { date: '2026-11-08', onBack: jest.fn() },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(onPublish).toHaveBeenCalledTimes(1);
    const style = screen.getByTestId('day-scroll').props.contentContainerStyle as object[];
    expect((Object.assign({}, ...style) as { paddingBottom: number }).paddingBottom).toBe(34);
  });
});
