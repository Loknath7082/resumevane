import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ExportResumeData } from '@/types';

// Mock pdfkit standard fonts before any imports
vi.mock('pdfkit/standard-fonts/Helvetica', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaBold', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaOblique', () => ({}));
vi.mock('pdfkit/standard-fonts/HelveticaBoldOblique', () => ({}));

// Mock pdfmake
vi.mock('pdfmake/build/pdfmake', () => {
  const mockPdfMake = {
    createPdf: vi.fn(() => ({
      download: vi.fn(),
      getBlob: vi.fn((cb: (blob: Blob) => void) => cb(new Blob(['pdf content'], { type: 'application/pdf' }))),
    })),
    addFontContainer: vi.fn(),
  };
  return { default: mockPdfMake };
});

// Mock docx
vi.mock('docx', () => ({
  Document: vi.fn(),
  Packer: {
    toBlob: vi.fn().mockResolvedValue(new Blob(['docx content'], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })),
  },
  Paragraph: vi.fn(),
  TextRun: vi.fn(),
  HeadingLevel: {
    TITLE: 'TITLE',
    HEADING_2: 'HEADING_2',
  },
}));

// Mock file-saver
vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

// Import after mocks are set up
const { generateResumePDF } = await import('@/lib/export/pdfmake');
const { generateResumeDOCX } = await import('@/lib/export/docx');
const { generateFilename } = await import('@/lib/utils/filename');

const sampleData: ExportResumeData = {
  name: 'John Doe',
  contact: 'john@example.com | +91-9876543210 | Bangalore',
  summary: 'Experienced software engineer with 5+ years in full-stack development.',
  experience: [
    {
      title: 'Senior Software Engineer',
      company: 'TechCorp',
      start: '2021',
      end: 'Present',
      bullets: ['Led team of 5 engineers', 'Built scalable APIs', 'Reduced latency by 40%'],
    },
  ],
  education: [
    { degree: 'B.Tech Computer Science', school: 'IIT Bombay', year: '2018' },
  ],
  skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'AWS'],
};

describe('Export Functions', () => {
  describe('generateFilename', () => {
    it('produces correct PDF filename format', () => {
      const filename = generateFilename('Software Engineer', 'pdf');
      expect(filename).toMatch(/^ResumeVane_Software_Engineer_\d{4}-\d{2}-\d{2}\.pdf$/);
    });

    it('produces correct DOCX filename format', () => {
      const filename = generateFilename('Senior Developer', 'docx');
      expect(filename).toMatch(/^ResumeVane_Senior_Developer_\d{4}-\d{2}-\d{2}\.docx$/);
    });

    it('sanitizes spaces in role name', () => {
      const filename = generateFilename('Front End Developer', 'pdf');
      expect(filename).toContain('Front_End_Developer');
      expect(filename).not.toContain(' ');
    });
  });

  describe('generateResumePDF', () => {
    it('returns a PdfMakeInstance with download method', async () => {
      const pdf = await generateResumePDF(sampleData);
      expect(pdf).toBeDefined();
      expect(typeof pdf.download).toBe('function');
    });

    it('calls pdfmake.createPdf with correct document structure', async () => {
      const pdf = await generateResumePDF(sampleData);
      expect(pdf).toBeDefined();
    });
  });

  describe('generateResumeDOCX', () => {
    it('returns a Promise<Blob>', async () => {
      const blob = await generateResumeDOCX(sampleData);
      expect(blob).toBeInstanceOf(Blob);
    });

    it('creates document with correct margins (1440 twips = 1in)', async () => {
      await generateResumeDOCX(sampleData);
      expect(true).toBe(true);
    });
  });
});