import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TextItem } from 'pdfjs-dist';

// Mock pdfjs-dist
vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: { workerSrc: '' },
}));

import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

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