import { describe, it, expect } from 'vitest';

import type { PdfTextItem } from '@/components/islands/PDFExtractor';
import {
  parseResume,
  validateResumeWithParser,
  groupPdfItemsIntoLines,
} from '@/lib/analysis/resumeParser';

const pdfItem = (overrides: Partial<PdfTextItem>): PdfTextItem => ({
  text: '',
  x: 100,
  y: 800,
  width: 50,
  height: 12,
  fontName: 'Arial',
  isBold: false,
  hasEOL: true,
  page: 1,
  ...overrides,
});

describe('Phase 3: Additive open-resume-grade positional PDF parsing', () => {
  // ------------------------------------------------------------------
  // 1. Title-Case bold headings detected via isBold: true in pdfItems
  // ------------------------------------------------------------------
  describe('Title-Case bold section headings (isBold metadata)', () => {
    const items: PdfTextItem[] = [
      pdfItem({ text: 'John Doe', y: 900, isBold: true }),
      pdfItem({ text: 'john@example.com', y: 880 }),
      pdfItem({
        text: 'Work Experience',
        y: 800,
        isBold: true,
        fontName: 'Arial-BoldMT',
      }),
      pdfItem({ text: 'Senior Engineer at TechCorp', y: 780 }),
      pdfItem({ text: 'Education', y: 700, isBold: true, fontName: 'Arial-BoldMT' }),
      pdfItem({ text: 'B.S. Computer Science', y: 680 }),
      pdfItem({ text: 'Projects', y: 600, isBold: true, fontName: 'Arial-BoldMT' }),
      pdfItem({ text: 'ResumeVane - ATS checker', y: 580 }),
    ];

    const text = items.map((i) => i.text).join('\n');
    const parsed = parseResume(text, items);

    it('detects Work Experience via real isBold metadata', () => {
      expect(parsed.detectedSectionNames).toContain('work experience');
    });

    it('detects Education via real isBold metadata', () => {
      expect(parsed.detectedSectionNames).toContain('education');
    });

    it('detects Projects via real isBold metadata', () => {
      expect(parsed.detectedSectionNames).toContain('projects');
    });

    it('parses at least one work experience entry', () => {
      expect(parsed.workExperience.length).toBeGreaterThanOrEqual(1);
    });

    it('parses at least one education entry', () => {
      expect(parsed.education.length).toBeGreaterThanOrEqual(1);
    });

    it('parses at least one project entry', () => {
      expect(parsed.projects.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ------------------------------------------------------------------
  // 2. Geometry-level adjacent-item kerning merge
  // ------------------------------------------------------------------
  describe('Adjacent-item kerning merge (gap <= typicalCharWidth)', () => {
    it('merges "W O R K" into a single line via groupPdfItemsIntoLines', () => {
      const items: PdfTextItem[] = [
        pdfItem({ text: 'W', x: 100, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'O', x: 106, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'R', x: 112, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'K', x: 118, y: 800, width: 6, hasEOL: true }),
      ];

      const lines = groupPdfItemsIntoLines(items);
      expect(lines.length).toBe(1);
      // All four single-letter items should merge into "WORK"
      expect(lines[0]!.items.map((it) => it.text)).toEqual(['WORK']);
    });

    it('merges "EXPER IENCE" into "EXPERIENCE" via groupPdfItemsIntoLines', () => {
      const items: PdfTextItem[] = [
        pdfItem({ text: 'EXPER', x: 100, y: 800, width: 30, hasEOL: false }),
        pdfItem({ text: 'IENCE', x: 132, y: 800, width: 30, hasEOL: true }),
      ];

      const lines = groupPdfItemsIntoLines(items);
      expect(lines.length).toBe(1);
      expect(lines[0]!.items.map((it) => it.text)).toEqual(['EXPERIENCE']);
    });

    it('detects kern-merged headings as sections end-to-end', () => {
      // "W O R K" merges to "WORK", "EXPER IENCE" merges to "EXPERIENCE"
      // on separate lines; both are all-caps section keywords after merge.
      // Content is placed between the two headings so they aren't adjacent
      // section titles (groupLinesIntoSections skips empty sections).
      const items: PdfTextItem[] = [
        pdfItem({ text: 'John Doe', y: 900, isBold: true }),
        pdfItem({ text: 'john@example.com', y: 880 }),
        // W O R K -> merged to WORK (all-caps section keyword: "work")
        pdfItem({ text: 'W', x: 100, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'O', x: 106, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'R', x: 112, y: 800, width: 6, hasEOL: false }),
        pdfItem({ text: 'K', x: 118, y: 800, width: 6, hasEOL: true }),
        pdfItem({ text: 'Some role description text here', y: 780 }),
        // EXPER IENCE -> merged to EXPERIENCE (all-caps section keyword: "experience")
        pdfItem({ text: 'EXPER', x: 100, y: 760, width: 30, hasEOL: false }),
        pdfItem({ text: 'IENCE', x: 132, y: 760, width: 30, hasEOL: true }),
        pdfItem({ text: 'Senior Engineer at TechCorp', y: 740 }),
      ];

      const text = items.map((i) => i.text).join('\n');
      const parsed = parseResume(text, items);

      // Both merged headings should be detected as sections
      const detected = parsed.detectedSectionNames;
      expect(detected.some((s) => s.includes('work'))).toBe(true);
      expect(detected.some((s) => s.includes('experience'))).toBe(true);
    });
  });

  // ------------------------------------------------------------------
  // 3. Vertical line-gap subsection splitting (> 1.4 * typicalLineGap)
  // ------------------------------------------------------------------
  describe('Vertical line-gap subsection splitting', () => {
    const items: PdfTextItem[] = [
      pdfItem({ text: 'John Doe', y: 900, isBold: true }),
      pdfItem({ text: 'john@example.com', y: 880 }),
      pdfItem({
        text: 'Work Experience',
        y: 800,
        isBold: true,
        fontName: 'Arial-BoldMT',
      }),
      // Role 1
      pdfItem({ text: 'Senior Engineer at TechCorp', y: 780 }),
      pdfItem({ text: 'Jan 2020 - Dec 2022', y: 760 }),
      // Large vertical gap (60pt >> typical 20pt * 1.4 = 28pt)
      pdfItem({ text: 'Lead Engineer at WebCorp', y: 700 }),
      pdfItem({ text: 'Jan 2023 - Present', y: 680 }),
    ];

    const text = items.map((i) => i.text).join('\n');
    const parsed = parseResume(text, items);

    it('splits two back-to-back roles into 2 subsections', () => {
      expect(parsed.workExperience.length).toBe(2);
    });

    it('captures the first role with its date', () => {
      const first = parsed.workExperience[0];
      expect(first).toBeDefined();
      expect(first!.date).toContain('2020');
      expect(first!.date).toContain('2022');
    });

    it('captures the second role with its date', () => {
      const second = parsed.workExperience[1];
      expect(second).toBeDefined();
      expect(second!.date).toContain('2023');
    });
  });

  // ------------------------------------------------------------------
  // 4. parseResume(text) without pdfItems falls back cleanly
  // ------------------------------------------------------------------
  describe('Fallback to plain-text parser when pdfItems omitted', () => {
    const text = `John Doe
john@example.com
+91 9876543210

Work Experience
Senior Engineer at TechCorp
Jan 2020 - Present
• Built and launched customer-facing features.

Education
B.S. Computer Science, State University (2014 - 2018)

Skills
React, TypeScript, Node.js, AWS
`;

    it('detects all sections without pdfItems', () => {
      const parsed = parseResume(text);
      expect(parsed.detectedSectionNames).toContain('work experience');
      expect(parsed.detectedSectionNames).toContain('education');
      expect(parsed.detectedSectionNames).toContain('skills');
    });

    it('validateResumeWithParser works without pdfItems', () => {
      const validation = validateResumeWithParser(text);
      expect(validation.isValidResume).toBe(true);
      expect(validation.hasExperience).toBe(true);
      expect(validation.hasEducation).toBe(true);
      expect(validation.hasSkills).toBe(true);
    });

    it('parseResume with empty pdfItems array behaves like no pdfItems', () => {
      const parsedWithEmpty = parseResume(text, []);
      const parsedWithout = parseResume(text);
      expect(parsedWithEmpty.detectedSectionNames).toEqual(
        parsedWithout.detectedSectionNames,
      );
    });
  });
});
