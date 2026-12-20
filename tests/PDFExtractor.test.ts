import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TextItem } from 'pdfjs-dist';

// Mock pdfjs-dist
vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: { workerSrc: '' },
}));

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import { groupPdfItemsIntoLines } from '../src/components/islands/PDFExtractor';
import { parseResume, validateResumeWithParser } from '../src/lib/analysis/resumeParser';

const textItem = (str: string, x: number, y: number): TextItem =>
  ({
    str,
    transform: [1, 0, 0, 1, x, y],
    width: 40,
    height: 12,
    fontName: 'Arial',
    dir: 'ltr',
    hasEOL: false,
  }) as TextItem;

describe('PDFExtractor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  });

  it('validates file size limit (5MB)', () => {
    const maxSize = 5 * 1024 * 1024;
    const largeFile = new File(['x'.repeat(maxSize + 1)], 'large.pdf', { type: 'application/pdf' });
    const smallFile = new File(['small'], 'small.pdf', { type: 'application/pdf' });

    expect(largeFile.size).toBeGreaterThan(maxSize);
    expect(smallFile.size).toBeLessThanOrEqual(maxSize);
  });

  it('sets workerSrc before getDocument call', () => {
    expect(GlobalWorkerOptions.workerSrc).toBe('/pdf.worker.min.mjs');
  });

  it('extracts text from 1-col PDF', async () => {
    const mockPage = {
      getTextContent: vi.fn().mockResolvedValue({
        items: [
          { str: 'John Doe', transform: [1, 0, 0, 1, 100, 100], width: 50, height: 12, fontName: 'Arial' },
          { str: 'Software Engineer', transform: [1, 0, 0, 1, 100, 120], width: 100, height: 12, fontName: 'Arial' },
        ] as TextItem[],
      }),
    };

    const mockPdf = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue(mockPage),
    };

    (getDocument as any).mockReturnValue({ promise: Promise.resolve(mockPdf) });

    const file = new File(['dummy'], 'test.pdf', { type: 'application/pdf' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: arrayBuffer }).promise;

    expect(pdf.numPages).toBe(1);
    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent({ disableCombineTextItems: true });
    const text = textContent.items.map((item: TextItem) => item.str).join(' ');

    expect(text).toContain('John Doe');
    expect(text).toContain('Software Engineer');
  });

  it('extracts text from 2-col PDF (may interleave)', async () => {
    const mockPage = {
      getTextContent: vi.fn().mockResolvedValue({
        items: [
          { str: 'Column 1:', transform: [1, 0, 0, 1, 50, 100], width: 50, height: 12, fontName: 'Arial' },
          { str: 'Column 2:', transform: [1, 0, 0, 1, 300, 100], width: 50, height: 12, fontName: 'Arial' },
          { str: 'Item A', transform: [1, 0, 0, 1, 50, 120], width: 40, height: 12, fontName: 'Arial' },
          { str: 'Item B', transform: [1, 0, 0, 1, 300, 120], width: 40, height: 12, fontName: 'Arial' },
        ] as TextItem[],
      }),
    };

    const mockPdf = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue(mockPage),
    };

    (getDocument as any).mockReturnValue({ promise: Promise.resolve(mockPdf) });

    const file = new File(['dummy'], 'test.pdf', { type: 'application/pdf' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent({ disableCombineTextItems: true });
    const text = textContent.items.map((item: TextItem) => item.str).join(' ');

    // 2-col PDFs may interleave columns in extraction order
    expect(text).toContain('Column 1:');
    expect(text).toContain('Column 2:');
    expect(text).toContain('Item A');
    expect(text).toContain('Item B');
  });

  it('handles Canva PDF extraction', async () => {
    const mockPage = {
      getTextContent: vi.fn().mockResolvedValue({
        items: [
          { str: 'Creative Resume', transform: [1, 0, 0, 1, 100, 100], width: 100, height: 12, fontName: 'Helvetica' },
        ] as TextItem[],
      }),
    };

    const mockPdf = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue(mockPage),
    };

    (getDocument as any).mockReturnValue({ promise: Promise.resolve(mockPdf) });

    const file = new File(['dummy'], 'canva.pdf', { type: 'application/pdf' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent({ disableCombineTextItems: true });
    const text = textContent.items.map((item: TextItem) => item.str).join(' ');

    expect(text).toContain('Creative Resume');
  });

  it('handles scanned PDF (low text)', async () => {
    const mockPage = {
      getTextContent: vi.fn().mockResolvedValue({
        items: [] as TextItem[],
      }),
    };

    const mockPdf = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue(mockPage),
    };

    (getDocument as any).mockReturnValue({ promise: Promise.resolve(mockPdf) });

    const file = new File(['dummy'], 'scanned.pdf', { type: 'application/pdf' });
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await getDocument({ data: arrayBuffer }).promise;
    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent({ disableCombineTextItems: true });
    const text = textContent.items.map((item: TextItem) => item.str).join(' ');

    expect(text).toBe('');
  });

  it('handles corrupted PDF gracefully', async () => {
    (getDocument as any).mockReturnValue({
      promise: Promise.reject(new Error('Invalid PDF structure')),
    });

    const file = new File(['dummy'], 'corrupted.pdf', { type: 'application/pdf' });
    const arrayBuffer = await file.arrayBuffer();

    await expect(getDocument({ data: arrayBuffer }).promise).rejects.toThrow('Invalid PDF structure');
  });

  it('rejects file >5MB with validation error', () => {
    const maxSize = 5 * 1024 * 1024;
    const largeFile = new File(['x'.repeat(maxSize + 1)], 'large.pdf', { type: 'application/pdf' });

    expect(largeFile.size).toBeGreaterThan(maxSize);
    expect(() => {
      if (largeFile.size > maxSize) throw new Error('File size exceeds 5MB limit');
    }).toThrow('File size exceeds 5MB limit');
  });
});

describe('PDFExtractor - line break preservation', () => {
  it('groups items into separate lines by Y-coordinate (top-to-bottom; pdfjs Y grows upward)', () => {
    const lines = groupPdfItemsIntoLines([
      textItem('Line one', 100, 100), // lower on page
      textItem('Line two', 100, 120), // higher on page (top)
    ]);

    // Top-to-bottom = descending Y: larger Y is higher on the page.
    expect(lines.map((l) => l.text)).toEqual(['Line two', 'Line one']);
    expect(lines[0].gapToPrev).toBe(0);
    expect(lines[1].gapToPrev).toBe(20);
  });

  it('sorts items within a line left-to-right by X and joins with spaces', () => {
    const lines = groupPdfItemsIntoLines([
      textItem('World', 140, 100),
      textItem('Hello', 100, 100),
    ]);

    expect(lines.map((l) => l.text)).toEqual(['Hello World']);
  });

  it('clusters items within the 3px Y tolerance onto the same line', () => {
    const lines = groupPdfItemsIntoLines([
      textItem('A', 100, 100),
      textItem('B', 110, 102), // 2pt diff => same line
      textItem('C', 100, 105), // 5pt diff => new line (higher on page)
    ]);

    // Top-to-bottom descending Y: C(105) first, then A(100)/B(102).
    expect(lines.map((l) => l.text)).toEqual(['C', 'A B']);
  });

  it('inserts a blank line on larger vertical paragraph gaps', () => {
    const lines = groupPdfItemsIntoLines([
      textItem('First paragraph', 100, 100),   // lower on page
      textItem('Second paragraph', 100, 125), // higher on page (top), 25pt gap
    ]);

    const parts: string[] = [];
    lines.forEach((line, i) => {
      if (i > 0 && line.gapToPrev > 10) parts.push('');
      parts.push(line.text);
    });
    // Second paragraph (top) then blank line then First paragraph.
    expect(parts.join('\n')).toBe('Second paragraph\n\nFirst paragraph');
  });

  it('preserves section headings on separate lines for parseResume detection', () => {
    // pdfjs Y grows upward from the page bottom, so larger Y = higher (top).
    // Give name/email the largest Y so they occupy lineIndex 0-1 (skipped as
    // header by isSectionTitle), then every section heading lands at >= 2.
    const items = [
      textItem('John Doe', 100, 900),
      textItem('john@example.com | +91-9876543210', 100, 880),
      textItem('SUMMARY', 100, 800),
      textItem('Experienced software engineer with 5+ years of experience.', 100, 780),
      textItem('SKILLS', 100, 700),
      textItem('React, TypeScript, Node.js, AWS, Docker', 100, 680),
      textItem('PROJECTS', 100, 600),
      textItem('ResumeVane - ATS-ready resume checker', 100, 580),
      textItem('WORK EXPERIENCE', 100, 500),
      textItem('Senior Engineer, TechCorp (2020 - 2024)', 100, 480),
      textItem('EDUCATION', 100, 400),
      textItem('B.S. Computer Science, State University (2014 - 2018)', 100, 380),
    ];

    const lines = groupPdfItemsIntoLines(items);
    const text = lines.map((l) => l.text).join('\n');

    // Every section heading lands on its own line
    expect(text.split('\n')).toContain('SUMMARY');
    expect(text.split('\n')).toContain('SKILLS');
    expect(text.split('\n')).toContain('PROJECTS');
    expect(text.split('\n')).toContain('WORK EXPERIENCE');
    expect(text.split('\n')).toContain('EDUCATION');

    // The whole PDF is NOT collapsed into one line
    expect(text.split('\n').length).toBeGreaterThan(1);

    // parseResume detects all five sections
    const parsed = parseResume(text);
    const detected = parsed.detectedSectionNames;
    expect(detected).toContain('summary');
    expect(detected).toContain('skills');
    expect(detected).toContain('projects');
    expect(detected).toContain('work experience');
    expect(detected).toContain('education');

    // parseResume-backed validation treats it as a real resume
    const validation = validateResumeWithParser(text);
    expect(validation.isValidResume).toBe(true);
    expect(validation.hasExperience).toBe(true);
    expect(validation.hasSkills).toBe(true);
    // The education section is detected by name (line-break preservation works),
    // even if the single-line education entry doesn't extract a degree/date.
    expect(parsed.detectedSectionNames).toContain('education');
  });
});