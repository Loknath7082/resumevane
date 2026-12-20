import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ATSXRay } from '../src/components/islands/ATSXRay';
import { PageDataForDetection } from '../src/lib/algorithms/columnDetection';

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn().mockResolvedValue(undefined),
  },
});

const mockPageData: PageDataForDetection[] = [
  {
    pageNumber: 1,
    text: 'Column 1: Item A\nColumn 2: Item B',
    items: [
      { str: 'Column 1:', transform: [1, 0, 0, 1, 100, 100], width: 80, height: 12, fontName: 'Arial' },
      { str: 'Item A', transform: [1, 0, 0, 1, 100, 120], width: 50, height: 12, fontName: 'Arial' },
      { str: 'Column 2:', transform: [1, 0, 0, 1, 400, 100], width: 80, height: 12, fontName: 'Arial' },
      { str: 'Item B', transform: [1, 0, 0, 1, 400, 120], width: 50, height: 12, fontName: 'Arial' },
    ],
  },
];

const singleColPageData: PageDataForDetection[] = [
  {
    pageNumber: 1,
    text: 'Single Column Text\nLine 2\nLine 3',
    items: [
      { str: 'Single', transform: [1, 0, 0, 1, 100, 100], width: 50, height: 12, fontName: 'Arial' },
      { str: 'Column', transform: [1, 0, 0, 1, 110, 120], width: 50, height: 12, fontName: 'Arial' },
      { str: 'Text', transform: [1, 0, 0, 1, 120, 140], width: 40, height: 12, fontName: 'Arial' },
    ],
  },
];

describe('ATSXRay Integration', () => {
  const mockOnTextChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnTextChange.mockClear();
  });

  it('renders extracted text in textarea', () => {
    render(<ATSXRay text="Extracted resume text" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const textarea = screen.getByLabelText('ATS X-Ray view — extracted resume text');
    expect(textarea).toHaveValue('Extracted resume text');
  });

  it('shows warning banner for multi-column PDF', () => {
    render(<ATSXRay text="Multi-col text" pageData={mockPageData} onTextChange={mockOnTextChange} />);

    const warning = screen.getByRole('alert');
    expect(warning).toBeInTheDocument();
    expect(warning).toHaveTextContent('2-column PDF detected');
  });

  it('does not show warning for single-column PDF', () => {
    render(<ATSXRay text="Single col text" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('dismisses warning when dismiss button clicked', () => {
    render(<ATSXRay text="Multi-col text" pageData={mockPageData} onTextChange={mockOnTextChange} />);

    const dismissButton = screen.getByRole('button', { name: /dismiss warning/i });
    fireEvent.click(dismissButton);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('updates text when user types in textarea', () => {
    render(<ATSXRay text="Original" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const textarea = screen.getByLabelText('ATS X-Ray view — extracted resume text');
    fireEvent.change(textarea, { target: { value: 'Modified text' } });

    expect(mockOnTextChange).toHaveBeenCalledWith('Modified text');
  });

  it('renders text paste fallback textarea inside a <details> closed by default', () => {
    render(<ATSXRay text="Original" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const summary = screen.getByText(/PDF text look off/);
    expect(summary.tagName.toLowerCase()).toBe('summary');
    const details = summary.closest('details');
    expect(details).not.toHaveAttribute('open');
  });

  it('reveals the paste fallback textarea when the <summary> is opened', () => {
    render(<ATSXRay text="Original" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const summary = screen.getByText(/PDF text look off/);
    fireEvent.click(summary);

    const details = summary.closest('details');
    expect(details).toHaveAttribute('open');

    const pasteTextarea = screen.getByLabelText('Paste resume text directly');
    expect(pasteTextarea).toBeInTheDocument();
    expect(pasteTextarea).toHaveAttribute('placeholder', 'Paste your resume text here if PDF extraction doesn\'t work well...');
  });

  it('calls onTextChange when pasting text (after opening summary)', () => {
    render(<ATSXRay text="Original" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    fireEvent.click(screen.getByText(/PDF text look off/));
    const pasteTextarea = screen.getByLabelText('Paste resume text directly');
    fireEvent.change(pasteTextarea, { target: { value: 'Pasted resume content' } });

    expect(mockOnTextChange).toHaveBeenCalledWith('Pasted resume content');
  });

  it('copies text to clipboard when copy button clicked', async () => {
    render(<ATSXRay text="Text to copy" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const copyButton = screen.getByRole('button', { name: /copy/i });
    fireEvent.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Text to copy');
  });

  it('syncs localText with parent text prop changes', () => {
    const { rerender } = render(<ATSXRay text="Initial" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    const textarea = screen.getByLabelText('ATS X-Ray view — extracted resume text');
    expect(textarea).toHaveValue('Initial');

    rerender(<ATSXRay text="Updated from parent" pageData={singleColPageData} onTextChange={mockOnTextChange} />);

    expect(textarea).toHaveValue('Updated from parent');
  });
});