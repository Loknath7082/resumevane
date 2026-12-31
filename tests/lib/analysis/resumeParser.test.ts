import { describe, it, expect } from 'vitest';

import type { PdfTextItem } from '@/components/islands/PDFExtractor';
import {
  groupPdfItemsIntoLines,
  groupTextIntoLines,
  getBulletPointsFromLines,
  parseResume,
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

describe('P0: multi-line PDF bullet parsing (truncated bullets / dropped continuations)', () => {
  describe('getBulletPointsFromLines', () => {
    it('rejoins hyphenated line wraps without a dangling hyphen or space ("Aho-" + "Corasick" -> "Aho-Corasick")', () => {
      const lines = groupTextIntoLines(
        '• Built Aho-\nCorasick keyword scoring.\n• Next bullet.',
      );
      expect(getBulletPointsFromLines(lines)).toEqual([
        'Built Aho-Corasick keyword scoring.',
        'Next bullet.',
      ]);
    });

    it('merges a mid-sentence wrapped continuation ("customer coordination," + "and daily ledger reporting.")', () => {
      const lines = groupTextIntoLines(
        '• Handled daily rural branch operations, customer coordination,\nand daily ledger reporting.\n• Next bullet.',
      );
      expect(getBulletPointsFromLines(lines)).toEqual([
        'Handled daily rural branch operations, customer coordination, and daily ledger reporting.',
        'Next bullet.',
      ]);
    });

    it('merges an uppercase proper-noun / acronym continuation ("Next.js") when the previous line did not end a sentence', () => {
      const lines = groupTextIntoLines(
        '• Built using Next.js and\nIt is fast.',
      );
      expect(getBulletPointsFromLines(lines)).toEqual([
        'Built using Next.js and It is fast.',
      ]);
    });

    it('does not merge a new bullet that starts after terminal punctuation', () => {
      const lines = groupTextIntoLines(
        '• Built something complete.\nNext bullet starts fresh.',
      );
      expect(getBulletPointsFromLines(lines)).toEqual([
        'Built something complete.',
        'Next bullet starts fresh.',
      ]);
    });
  });

  describe('end-to-end PDF parsing (positional path)', () => {
    it('keeps an uppercase-start Projects continuation inside its entry instead of dropping it as an orphan', () => {
      // Name/contact lines occupy indexes 0-1 so the PROJECTS heading (index 2)
      // is eligible for section detection (isSectionTitle skips the first two lines).
      const items: PdfTextItem[] = [
        pdfItem({ text: 'Loknath Patel', x: 38, y: 940 }),
        pdfItem({ text: 'loknath@example.com', x: 38, y: 920 }),
        pdfItem({ text: 'PROJECTS', x: 38, y: 900, isBold: true }),
        pdfItem({ text: 'Vane Dashboard', x: 38, y: 880 }),
        pdfItem({ text: '•', x: 40, y: 860 }),
        pdfItem({ text: 'Built a browser-local ATS resume checker and formatter with Aho-', x: 48, y: 840 }),
        pdfItem({ text: 'Corasick keyword scoring', x: 48, y: 820 }), // uppercase continuation, <= 14 words, no terminal punct
      ];
      const text = items.map((i) => i.text).join('\n');
      const parsed = parseResume(text, items);

      // Exactly one project: before the fix the continuation line was split into
      // its own entry and then dropped by the orphan guard (project present but
      // no descriptions / bogus entry), truncating the first bullet.
      expect(parsed.projects).toHaveLength(1);
      const project = parsed.projects[0];
      expect(project).toBeDefined();
      expect(project!.name).toBe('Vane Dashboard');
      // The hyphenated wrap is rejoined and the uppercase continuation merged.
      expect(project!.descriptions).toEqual([
        'Built a browser-local ATS resume checker and formatter with Aho-Corasick keyword scoring',
      ]);
      // No bogus project named after the continuation line.
      expect(parsed.projects.map((p) => p.name)).not.toContain('Corasick keyword scoring');
    });

    it('keeps Experience bullets intact across wrapped continuations', () => {
      const items: PdfTextItem[] = [
        pdfItem({ text: 'Loknath Patel', x: 38, y: 940 }),
        pdfItem({ text: 'loknath@example.com', x: 38, y: 920 }),
        pdfItem({ text: 'EXPERIENCE', x: 38, y: 900, isBold: true }),
        pdfItem({ text: 'Senior Engineer at TechCorp', x: 38, y: 880 }),
        pdfItem({ text: 'Jan 2020 – Present', x: 476, y: 860 }),
        pdfItem({ text: '•', x: 40, y: 840 }),
        pdfItem({ text: 'Built scalable APIs and mentored', x: 48, y: 820 }),
        pdfItem({ text: 'Next.js developers across teams.', x: 48, y: 800 }), // uppercase continuation
        pdfItem({ text: '•', x: 40, y: 780 }),
        pdfItem({ text: 'Reduced latency by 40%.', x: 48, y: 760 }),
      ];
      const text = items.map((i) => i.text).join('\n');
      const parsed = parseResume(text, items);

      expect(parsed.workExperience).toHaveLength(1);
      const exp = parsed.workExperience[0];
      expect(exp).toBeDefined();
      expect(exp!.jobTitle).toContain('Senior Engineer');
      expect(exp!.descriptions).toContain(
        'Built scalable APIs and mentored Next.js developers across teams.',
      );
      expect(exp!.descriptions).toContain('Reduced latency by 40%.');
    });
  });
});

describe('P0 parser fixes', () => {
  it('extracts and preserves spaced phone numbers like "+91 96308 77082"', () => {
    const text = `Ravi Kumar
ravi@example.com
+91 96308 77082
Bangalore, India`;
    const parsed = parseResume(text);
    expect(parsed.profile.phone).toBe('+91 96308 77082');
    expect(parsed.profile.email).toBe('ravi@example.com');
  });

  it('does not duplicate the headline as summary when there is no dedicated Summary section', () => {
    const text = `Ravi Kumar
Senior Full Stack Software Engineer
ravi@example.com
Bangalore, India`;
    const parsed = parseResume(text);
    expect(parsed.profile.headline).toBe('Senior Full Stack Software Engineer');
    expect(parsed.profile.summary).toBe('');
  });

  it('joins a wrapped skill continuation line onto the previous category', () => {
    const text = `John Doe
john@example.com

SKILLS
Web and Cloud: React, Vue, Cloudflare Workers, D1,
KV, Redis
Python, Go`;
    const parsed = parseResume(text);
    // The wrapped continuation "KV, Redis" joins the category instead of
    // floating as a top-level skill.
    expect(parsed.skills.descriptions).toContain(
      'Web and Cloud: React, Vue, Cloudflare Workers, D1, KV, Redis',
    );
    expect(parsed.skills.featuredSkills).toContain('Cloudflare Workers');
    expect(parsed.skills.featuredSkills).toContain('KV');
    expect(parsed.skills.featuredSkills).toContain('Redis');
    expect(parsed.skills.featuredSkills).toContain('Python');
    expect(parsed.skills.featuredSkills).toContain('Go');
  });
});
