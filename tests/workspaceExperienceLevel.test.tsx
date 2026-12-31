import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Workspace } from '@/components/Workspace';

vi.mock('@/lib/storage/idb', () => ({}));

const resume = `Alex Smith
alex@example.com
Work Experience
Engineer, Example (2021 - 2024)
- Built React dashboards for 30 users.
Education
BSc Computer Science, Example College
Skills
React, TypeScript`;

function loadResumeAndOpenTailor() {
  fireEvent.click(screen.getByText(/Paste resume text instead/i));
  fireEvent.change(document.querySelector('#paste-text')!, { target: { value: resume } });
  fireEvent.click(screen.getByText('Use Resume Text'));
  fireEvent.click(screen.getByText('Check Resume'));
  fireEvent.click(screen.getByRole('tab', { name: /Export & AI Tailor/ }));
}

describe('Experience Level selector', () => {
  it('toggles the inline selector on Change, selects another level, and updates the generated prompt immediately', () => {
    render(<Workspace />);
    loadResumeAndOpenTailor();

    fireEvent.click(screen.getByText('Generate Prompt'));
    const before = (screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value;
    expect(before).toContain('Experience Level: junior');

    // Open the inline selector right inside the card.
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(screen.getByRole('radio', { name: 'Senior 6+ Years' })).toBeInTheDocument();

    // Picking a level closes the selector, updates the pill, and regenerates the prompt immediately.
    fireEvent.click(screen.getByRole('radio', { name: 'Senior 6+ Years' }));
    expect(screen.queryByRole('radio', { name: 'Senior 6+ Years' })).not.toBeInTheDocument();
    expect(screen.getByText('Senior 6+ Years')).toBeInTheDocument();

    const after = (screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value;
    expect(after).toContain('Experience Level: senior');
    expect(after).not.toContain('Experience Level: junior');
  });
});
