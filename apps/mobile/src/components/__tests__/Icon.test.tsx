import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Icon } from '../Icon';
import { colors } from '@/theme/tokens';

const hidden = { includeHiddenElements: true };
const style = (name: string) => StyleSheet.flatten(screen.getByTestId(`icon-${name}`, hidden).props.style);

describe('Icon', () => {
  it('draws the Phosphor glyph for its name in a color token, hidden from screen readers', async () => {
    await render(<Icon name="heart" color="brandText" size={24} />);
    const icon = screen.getByTestId('icon-heart', hidden);
    // Phosphor's heart is U+E2A8 in every weight.
    expect(icon.props.children).toContain('\u{E2A8}');
    expect(style('heart')).toMatchObject({ fontFamily: 'Phosphor', fontSize: 24, width: 24, color: colors.brandText });
    expect(icon.props.accessible).toBe(false);
    expect(icon.props.allowFontScaling).toBe(false);
    expect(screen.queryByTestId('icon-heart')).toBeNull();
  });

  it('uses the bold weight at 16 and under, and the fill weight when filled at any size', async () => {
    const { rerender } = await render(<Icon name="heart" size={20} />);
    expect(style('heart').fontFamily).toBe('Phosphor');
    await rerender(<Icon name="heart" size={16} />);
    expect(style('heart').fontFamily).toBe('Phosphor-Bold');
    await rerender(<Icon name="heart" size={14} filled />);
    expect(style('heart').fontFamily).toBe('Phosphor-Fill');
    await rerender(<Icon name="heart" size={32} filled />);
    expect(style('heart').fontFamily).toBe('Phosphor-Fill');
  });

  it('shows the Pickld "P" for Today as a tinted image, not a glyph', async () => {
    await render(<Icon name="today" color="muted" size={24} />);
    const icon = screen.getByTestId('icon-today', hidden);
    expect(icon.props.source).toBeDefined();
    expect(style('today')).toMatchObject({ width: 24, height: 24, tintColor: colors.muted });
  });
});
