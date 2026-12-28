import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SideBySideDiff } from '@/components/islands/SideBySideDiff';
import { TurnstileWidget } from '@/components/islands/TurnstileWidget';

it('preserves original indices when reviewing bullets out of order', () => {
  const onAccept = vi.fn();
  const diffs = ['one','two','three'].map(original => ({ original, tailored: original, changes: [] }));
  const props = { diffs, onAccept, onReject: vi.fn() };
  const { rerender } = render(<SideBySideDiff {...props} />);
  fireEvent.click(screen.getAllByText('Reject')[1]!);
  rerender(<SideBySideDiff {...props} rejectedIndices={[1]} />);
  fireEvent.click(screen.getAllByText('Accept')[1]!);
  expect(onAccept).toHaveBeenCalledWith(2);
});

it('requests Turnstile when shown', () => {
  render(<TurnstileWidget isVisible />);
  expect(document.querySelector('script[src*="challenges.cloudflare.com"]')).toBeTruthy();
});
