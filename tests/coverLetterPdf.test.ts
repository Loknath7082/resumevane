import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock pdfmake
vi.mock('pdfmake/build/pdfmake', () => {
  const mockPdfMake = {
    createPdf: vi.fn(() => ({
      getBlob: vi.fn((cb: (blob: Blob) => void) => cb(new Blob(['pdf content'], { type: 'application/pdf' }))),
      getStream: () => {
        const listeners: Record<string, (value?: Uint8Array) => void> = {};
        return {
          on: (event: string, listener: (value?: Uint8Array) => void) => { listeners[event] = listener; },
          end: () => { listeners['data']?.(new TextEncoder().encode('pdf content')); listeners['end']?.(); },
          destroy: vi.fn(),
        };
      },
    })),
    addFontContainer: vi.fn(),
  };
  return { default: mockPdfMake };
});

// Mock pdfmake vfs_fonts
vi.mock('pdfmake/build/vfs_fonts', () => ({ vfs: {} }));

// Mock file-saver
vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

// Import after mocks
const { buildCoverLetterDocDefinition, generateCoverLetterPdf, downloadCoverLetterPdf } = 
  await import('@/lib/export/coverLetterPdf');

const sampleCoverLetter = {
  greeting: 'Dear Hiring Manager,',
  paragraphs: [
    'I am writing to apply for the Software Engineer position at TechCorp. With 5 years of experience in full-stack development, I am confident in my ability to contribute to your team.',
    'In my current role at TechCorp, I led a team of 5 engineers and built scalable APIs handling 1M requests per day. I reduced latency by 40% through optimization.',
  ],
  signOff: 'Sincerely,',
  fullText: 'Dear Hiring Manager,\n\nI am writing to apply for the Software Engineer position at TechCorp. With 5 years of experience in full-stack development, I am confident in my ability to contribute to your team.\n\nIn my current role at TechCorp, I led a team of 5 engineers and built scalable APIs handling 1M requests per day. I reduced latency by 40% through optimization.\n\nSincerely,\nJohn Doe',
};

const sampleCandidateData = {
  name: 'John Doe',
  contact: 'john@example.com | +91-9876543210 | Bangalore',
};

describe('Cover Letter PDF Export', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('buildCoverLetterDocDefinition', () => {
    it('produces valid pdfmake document definition', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData);
      
      expect(def).toBeDefined();
      expect(def.pageSize).toBe('A4');
      expect(def.pageMargins).toEqual([72, 72, 72, 72]);
      expect(def.defaultStyle.font).toBe('Roboto');
      expect(def.defaultStyle.fontSize).toBe(11);
      expect(def.defaultStyle.lineHeight).toBe(1.5);
      expect(Array.isArray(def.content)).toBe(true);
      expect(def.content.length).toBeGreaterThan(0);
      expect(def.styles).toBeDefined();
    });

    it('includes candidate name and contact in header', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData);
      const textContent = JSON.stringify(def.content);
      
      expect(textContent).toContain('John Doe');
      expect(textContent).toContain('john@example.com');
    });

    it('includes cover letter greeting, body, and sign-off', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData);
      const textContent = JSON.stringify(def.content);
      
      expect(textContent).toContain('Dear Hiring Manager');
      expect(textContent).toContain('Software Engineer position');
      expect(textContent).toContain('Sincerely');
    });

    it('supports LETTER page size', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData, { pageSize: 'LETTER' });
      expect(def.pageSize).toBe('LETTER');
    });

    it('supports custom margins', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData, { 
        pageSize: 'A4',
        margins: [54, 54, 54, 54] 
      });
      expect(def.pageMargins).toEqual([54, 54, 54, 54]);
    });

    it('uses only bundled Roboto font (no external CDN)', () => {
      const def = buildCoverLetterDocDefinition(sampleCoverLetter, sampleCandidateData);
      
      // Verify only Helvetica font is used (bundled in pdfmake VFS)
      expect(def.defaultStyle.font).toBe('Roboto');
      // Check that no custom fonts are referenced
      const fontNames = Object.keys(def.styles || {}).flatMap(key => {
        const style = def.styles[key];
        return style.font ? [style.font] : [];
      });
      // All styles should use Helvetica or inherit default
      for (const font of fontNames) {
        expect(font).toBe('Roboto');
      }
    });
  });

  describe('generateCoverLetterPdf', () => {
    it('returns a Blob', async () => {
      const blob = await generateCoverLetterPdf(sampleCoverLetter, sampleCandidateData);
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('application/pdf');
    });
  });

  describe('downloadCoverLetterPdf', () => {
    it('calls saveAs with blob and filename', async () => {
      const { saveAs } = await import('file-saver');
      await downloadCoverLetterPdf(sampleCoverLetter, sampleCandidateData, 'test_cover_letter.pdf');
      
      expect(saveAs).toHaveBeenCalled();
      const callArgs = (saveAs as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(callArgs[0]).toBeInstanceOf(Blob);
      expect(callArgs[1]).toBe('test_cover_letter.pdf');
    });

    it('uses default filename when not provided', async () => {
      const { saveAs } = await import('file-saver');
      await downloadCoverLetterPdf(sampleCoverLetter, sampleCandidateData);
      
      expect(saveAs).toHaveBeenCalled();
      const callArgs = (saveAs as ReturnType<typeof vi.fn>).mock.calls[0];
      expect(callArgs[1]).toBe('Cover_Letter.pdf');
    });
  });
});
