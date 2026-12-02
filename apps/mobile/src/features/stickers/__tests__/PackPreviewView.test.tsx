import { fireEvent, render, screen } from '@testing-library/react-native';

import { PackPreviewView, type PackPreviewViewProps } from '../PackPreviewView';
import { buildPacks } from '../shop';
import { shopPackRows, shopStickerRows } from './shopRows';

// Pack preview (FR-STK-07; design: PackPreview): what it says for a pack on sale, an owned pack, and a pack the
// store can't price; its cover shows the pack's stickers, large, and no photo (D-81).

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const NOV = new Date('2026-11-12T03:00:00Z');
const pack = (slug: string) => buildPacks(shopPackRows(), shopStickerRows(), NOV).find((p) => p.slug === slug)!;
/** The pack with `count` made-up stickers (their art isn't bundled, so each draws as a square box). */
const withStickers = (slug: string, count: number) => {
  const stickers = Array.from({ length: count }, (_, i) => ({ asset: `stickers/test/s${i}.png`, label: `S${i}` }));
  return { ...pack(slug), stickers, labels: stickers.map((s) => s.label), stickerCount: count };
};
/** The width and height a cover sticker draws at. */
const size = (spot: { children: unknown[] }) =>
  (spot.children[0] as { props: { style: { width: number; height: number } } }).props.style;

async function setup(over: Partial<PackPreviewViewProps>) {
  const props: PackPreviewViewProps = {
    pack: pack('pinoy-life'),
    insets,
    onBack: jest.fn(),
    onRetry: jest.fn(),
    onBuy: jest.fn(),
    onShare: jest.fn(),
    ...over,
  };
  await render(<PackPreviewView {...props} />);
  return props;
}

describe('PackPreviewView', () => {
  it('sells a paid pack with its store price in the pill beside the name', async () => {
    const props = await setup({ price: '₱49' });
    expect(screen.getByText('Pinoy Life')).toBeTruthy();
    const get = screen.getByRole('button', { name: 'Get Pinoy Life · ₱49' });
    expect(get).toHaveTextContent('₱49');
    expect(screen.queryByText('Free for now')).toBeNull();
    await fireEvent.press(get);
    expect(props.onBuy).toHaveBeenCalledTimes(1);
  });

  it('shows Owned or Earned instead of Get once the pack is yours, and nothing to buy without a price', async () => {
    await setup({ pack: pack('everyday'), price: '₱49' });
    expect(screen.queryByTestId('pack-preview-buy')).toBeNull();
    expect(screen.getByTestId('pack-preview-owned')).toHaveTextContent('Owned');
    await setup({ pack: pack('milestones') });
    expect(screen.getByTestId('pack-preview-owned')).toHaveTextContent('Earned');
    await setup({});
    expect(screen.queryByTestId('pack-preview-buy')).toBeNull();
    expect(screen.getByText('This pack isn’t for sale right now.')).toBeTruthy();
  });

  it('while the pack is free, says Free with the store price struck through, inside the pill only', async () => {
    const props = await setup({ pack: { ...withStickers('pinoy-life', 30), free: true }, price: '₱49' });
    const get = screen.getByRole('button', { name: 'Get Pinoy Life for free, usually ₱49' });
    expect(get).toHaveTextContent('Free₱49');
    const was = screen.getByTestId('pack-preview-was');
    expect(was).toHaveTextContent('₱49');
    expect(was).toHaveStyle({ textDecorationLine: 'line-through' });
    expect(screen.queryByText('Free for now')).toBeNull();
    await fireEvent.press(get);
    expect(props.onBuy).toHaveBeenCalledTimes(1);
    // Below the header the only control is See all.
    expect(screen.getAllByRole('button').map((b) => b.props.testID)).toEqual([
      'pack-preview-back',
      'pack-preview-share',
      'pack-preview-buy',
      'pack-preview-show-all',
    ]);
    // Without a store price it is still free, just with nothing to strike through.
    await setup({ pack: { ...pack('pinoy-life'), free: true } });
    expect(screen.queryByTestId('pack-preview-was')).toBeNull();
    expect(screen.getByRole('button', { name: 'Get Pinoy Life for free' })).toHaveTextContent('Free');
  });

  it('shows the first twelve stickers and every one after See all', async () => {
    const samples = () => screen.getByTestId('pack-preview-stickers').children.length;
    await setup({ pack: withStickers('pinoy-life', 30), price: '₱49' });
    expect(samples()).toBe(12);
    // The last row fades out under See all; the fade goes once every sticker shows.
    expect(screen.getByTestId('pack-preview-fade')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'See all 30 stickers' }));
    expect(samples()).toBe(30);
    expect(screen.queryByTestId('pack-preview-fade')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show fewer' }));
    expect(samples()).toBe(12);
    await setup({ pack: withStickers('pinoy-life', 12), price: '₱49' });
    expect(samples()).toBe(12);
    expect(screen.queryByTestId('pack-preview-show-all')).toBeNull();
    expect(screen.queryByTestId('pack-preview-fade')).toBeNull();
  });

  it('shows a failed purchase under the name and disables Get while buying', async () => {
    await setup({ price: '₱49', buyFailed: true });
    expect(screen.getByText('That didn’t go through. Try again in a moment.')).toBeTruthy();
    await setup({ price: '₱49', buying: true });
    expect(screen.getByTestId('pack-preview-buy')).toBeDisabled();
  });

  it("covers the page with the pack's stickers, large, and no photo", async () => {
    await setup({ pack: withStickers('pinoy-life', 9), price: '₱49' });
    expect(screen.queryByTestId('pack-preview-photo')).toBeNull();
    expect(screen.queryByText('Preview on your photo')).toBeNull();
    const spots = screen.getAllByTestId('pack-preview-cover-sticker');
    expect(spots).toHaveLength(5);
    // Over twice a card sticker's 44 points, so the cover reads as a big cluster.
    expect(spots.every((spot) => size(spot).height >= 84)).toBe(true);
    // The title and Get stay as they were.
    expect(screen.getByText('Pinoy Life')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Get Pinoy Life · ₱49' })).toBeTruthy();
  });

  it('fills the cover for small packs, bigger as the pack gets smaller', async () => {
    await setup({ pack: withStickers('pinoy-life', 1) });
    const one = screen.getAllByTestId('pack-preview-cover-sticker');
    expect(one).toHaveLength(1);
    expect(size(one[0]!).height).toBe(140);
    await setup({ pack: withStickers('pinoy-life', 3) });
    const three = screen.getAllByTestId('pack-preview-cover-sticker');
    expect(three).toHaveLength(3);
    expect(size(three[0]!).height).toBe(96);
  });

  it('shows the like heart with its count, and nothing until the count is known', async () => {
    const props = await setup({ thumbs: { thumbs: 12, mine: false }, onThumb: jest.fn() });
    const thumb = screen.getByTestId('pack-like');
    expect(thumb.props.accessibilityLabel).toBe('12 likes');
    await fireEvent.press(thumb);
    expect(props.onThumb).toHaveBeenCalledTimes(1);
    await setup({ onThumb: jest.fn() });
    expect(screen.queryByTestId('pack-like')).toBeNull();
  });
});
