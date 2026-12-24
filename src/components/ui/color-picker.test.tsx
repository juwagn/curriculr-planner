import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ColorPicker } from './color-picker';
import { CATEGORY_PALETTE } from '@/lib/colors';

describe('ColorPicker', () => {
  it('renders one swatch per palette color', () => {
    render(<ColorPicker value={CATEGORY_PALETTE[0]} onChange={() => {}} />);
    expect(screen.getAllByRole('button')).toHaveLength(CATEGORY_PALETTE.length);
  });

  it('gives every palette color a German name instead of its hex value', () => {
    render(<ColorPicker value={CATEGORY_PALETTE[0]} onChange={() => {}} />);
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? '');
    expect(names[0]).toBe('Marineblau');
    expect(names.some((n) => n.startsWith('#'))).toBe(false);
    expect(new Set(names).size).toBe(names.length);
  });

  it('marks the active swatch via aria-pressed', () => {
    render(<ColorPicker value={CATEGORY_PALETTE[2]} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Türkis' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Marineblau' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('calls onChange when a preset swatch is clicked', async () => {
    const onChange = vi.fn();
    render(<ColorPicker value={CATEGORY_PALETTE[0]} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Bernstein' }));
    expect(onChange).toHaveBeenCalledWith(CATEGORY_PALETTE[4]);
  });
});
