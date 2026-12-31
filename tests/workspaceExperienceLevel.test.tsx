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
  it('selects senior from the native dropdown and regenerates the prompt immediately', () => {
    render(<Workspace />);
    loadResumeAndOpenTailor();

    fireEvent.click(screen.getByText('Generate Prompt'));
    const before = (screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value;
    expect(before).toContain('Experience Level: junior');

    // Pick "Senior (6+ Years)" from the native <select> dropdown.
    const select = screen.getByRole('combobox', { name: /experience level/i });
    fireEvent.change(select, { target: { value: 'senior' } });
    expect(select).toHaveValue('senior');

    const after = (screen.getByLabelText(/Generated prompt/i) as HTMLTextAreaElement).value;
    expect(after).toContain('Experience Level: senior');
    expect(after).not.toContain('Experience Level: junior');
  });
});
