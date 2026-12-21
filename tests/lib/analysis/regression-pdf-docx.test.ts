import { describe, it, expect } from 'vitest';

import type { PdfTextItem } from '@/components/islands/PDFExtractor';
import {
  htmlToPlainText,
} from '@/components/islands/PDFExtractor';
import {
  parseResume,
  groupPdfItemsIntoLines,
} from '@/lib/analysis/resumeParser';
import { computeATSScore, normalizeResumeText } from '@/lib/analysis/atsScore';

const noJd = { role: '', required_skills: [], preferred_skills: [], keywords: [] };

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

function buildRefinedResume(resumeText: string, parsed: any) {
  const personalInfo = {
    email: parsed.profile.email,
    phone: parsed.profile.phone,
    location: parsed.profile.location,
    linkedin:
      parsed.profile.url && /linkedin\.com/i.test(parsed.profile.url)
        ? parsed.profile.url
        : '',
    github:
      parsed.profile.url && /github\.com/i.test(parsed.profile.url)
        ? parsed.profile.url
        : '',
    website:
      parsed.profile.url && !/linkedin\.com|github\.com/i.test(parsed.profile.url)
        ? parsed.profile.url
        : '',
  };
  return {
    personalInfo,
    workExperience: parsed.workExperience,
    education: parsed.education,
    personalProjects: parsed.projects,
    additional: { technicalSkills: parsed.skills.featuredSkills },
    summary: parsed.profile.summary,
  };
}

describe('regression: PDF positional parsing (RC-5)', () => {
  describe('multi-page pdfItems ordering', () => {
    it('never sorts a Page 2 high-y heading before Page 1 content', () => {
      // Page 1 has content lower on the page; Page 2 has a heading higher up.
      // With the buggy cross-page y-sort, the Page 2 heading would sort before
      // Page 1 content and corrupt profile.name. With page-first partitioning,
      // Page 1 always comes first.
      const items: PdfTextItem[] = [
        pdfItem({ text: 'JANE DOE', page: 1, y: 775, isBold: true }),
        pdfItem({ text: 'jane@example.com', page: 1, y: 760 }),
        pdfItem({ text: 'Work Experience', page: 1, y: 700, isBold: true }),
        pdfItem({ text: 'EDUCATION', page: 2, y: 785, isBold: true }), // higher than page-1 content
        pdfItem({ text: 'B.S. Computer Science', page: 2, y: 770 }),
      ];

      const lines = groupPdfItemsIntoLines(items);
      // The first line must belong to Page 1 (name), never Page 2 (EDUCATION).
      const firstLineText = lines[0]!.items.map((i) => i.text).join(' ');
      expect(firstLineText).toBe('JANE DOE');
      expect(firstLineText).not.toBe('EDUCATION');

      const text = items.map((i) => i.text).join('\n');
      const parsed = parseResume(text, items);
      expect(parsed.profile.name).toBe('JANE DOE');
      expect(parsed.profile.name).not.toBe('EDUCATION');
    });

    it('deduplicates zero-height ghost items', () => {
      const items: PdfTextItem[] = [
        pdfItem({ text: 'JANE DOE', page: 1, y: 800, height: 0, isBold: true }), // ghost
        pdfItem({ text: 'JANE DOE', page: 1, y: 800, height: 23, isBold: true }), // real
        pdfItem({ text: 'jane@example.com', page: 1, y: 780, height: 12 }),
      ];
      const lines = groupPdfItemsIntoLines(items);
      const allText = lines.flatMap((l) => l.items.map((i) => i.text)).join(' ');
      // 'JANE DOE' should appear once, not twice.
      expect((allText.match(/JANE DOE/g) || []).length).toBe(1);
    });
  });
});

describe('regression: fragmented PDF contact lines (RC-3 + RC-4)', () => {
  it('rejoins split contact-line items and extracts email/phone', () => {
    // Contact line "Indore | jane@example.com | +91 90000 12345" split across
    // multiple pdfjs items at the same visual line.
    const items: PdfTextItem[] = [
      pdfItem({ text: 'JANE DOE', page: 1, y: 800, isBold: true }),
      pdfItem({ text: 'Indore', page: 1, y: 780, x: 50 }),
      pdfItem({ text: '|', page: 1, y: 780, x: 100 }),
      pdfItem({ text: 'jane@example.com', page: 1, y: 780, x: 120 }),
      pdfItem({ text: '|', page: 1, y: 780, x: 240 }),
      pdfItem({ text: '+919000012345', page: 1, y: 780, x: 260 }),
    ];
    const text = items.map((i) => i.text).join('\n');
    const parsed = parseResume(text, items);

    expect(parsed.profile.email).toBe('jane@example.com');
    expect(parsed.profile.phone).toContain('90000');
  });

  it('computeATSScore hasContact is true via raw-text fallback for split PDF contact lines', () => {
    const items: PdfTextItem[] = [
      pdfItem({ text: 'JANE DOE', page: 1, y: 800, isBold: true }),
      pdfItem({ text: 'alex.sample@example.invalid', page: 1, y: 780, x: 50 }),
      pdfItem({ text: '|', page: 1, y: 780, x: 170 }),
      pdfItem({ text: '+919000012345', page: 1, y: 780, x: 190 }),
    ];
    const text = items.map((i) => i.text).join('\n');
    const parsed = parseResume(text, items);
    const refined = buildRefinedResume(text, parsed);

    const result = computeATSScore(refined, noJd, null, [], [], text);
    expect(result.breakdown.contact_essentials.hasEmail).toBe(true);
    expect(result.breakdown.contact_essentials.hasPhone).toBe(true);
    expect(result.sub_scores.section_completeness).toBeGreaterThan(0);
  });
});

describe('regression: DOCX bullets and heading/body separation (RC-2)', () => {
  it('preserves list bullets and keeps headings separate from descriptions', () => {
    const html = `<h1>Work Experience</h1><p>Senior Engineer at TechCorp</p><ul><li>Built and launched features.</li><li>Led a team of 5 engineers.</li></ul>`;
    const text = htmlToPlainText(html);

    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    expect(lines).toContain('Work Experience');
    expect(lines).toContain('Senior Engineer at TechCorp');
    expect(lines).toContain('• Built and launched features.');
    expect(lines).toContain('• Led a team of 5 engineers.');
    // Heading must not be merged into the description line.
    const descIdx = lines.findIndex((l) => l.startsWith('Senior Engineer'));
    const headIdx = lines.findIndex((l) => l === 'Work Experience');
    expect(headIdx).toBeGreaterThanOrEqual(0);
    expect(descIdx).toBeGreaterThan(headIdx);
  });

  it('converts table cells to " | " separators and <br> to newlines', () => {
    const html = `<table><tr><td>City</td><td>Indore</td></tr></table><p>Line one<br>Line two</p>`;
    const text = htmlToPlainText(html);
    expect(text).toContain('City | Indore');
    expect(text).toContain('Line one');
    expect(text).toContain('Line two');
  });

  it('does not execute scripts or styles in DOCX HTML', () => {
    const html = `<script>alert('xss')</script><style>body{}</style><p>Safe content</p>`;
    const text = htmlToPlainText(html);
    expect(text).toContain('Safe content');
    expect(text).not.toContain('alert');
    expect(text).not.toContain('xss');
  });

  it('populates featuredSkills from a DOCX table-based Skills section (comma/pipe rows)', () => {
    // Simulates the HTML->plain-text output mammoth produces for a Word
    // skills table: name/contact lines first (so the skills heading lands at
    // line index >= 2 and is eligible for section detection), then a heading
    // with a trailing qualifier, then "|"-separated rows.
    const html = `<p>JANE DOE</p><p>jane@example.com</p>
<h2>Skills (table parsing test)</h2>
<table>
  <tr><td>Category</td><td>Skills</td><td>Level</td></tr>
  <tr><td>Frontend</td><td>JavaScript, TypeScript, React, HTML5, CSS3</td><td>Advanced</td></tr>
  <tr><td>Testing</td><td>Playwright; Cypress; Vitest; API testing</td><td>Advanced</td></tr>
</table>`;
    const text = normalizeResumeText(htmlToPlainText(html));
    const parsed = parseResume(text);

    const featured = parsed.skills.featuredSkills;
    expect(featured.length).toBeGreaterThan(0);
    expect(featured).toContain('JavaScript');
    expect(featured).toContain('TypeScript');
    expect(featured).toContain('React');
    // Table header cells ("Category", "Skills", "Level") should not be skills.
    expect(featured).not.toContain('Category');
    expect(featured).not.toContain('Level');
  });
});

