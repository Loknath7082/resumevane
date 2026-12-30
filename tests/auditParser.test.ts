import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { groupPdfItemsIntoLines, reorderTextItemsByColumn, type PdfTextItem } from '@/components/islands/PDFExtractor';
import { parseResume } from '@/lib/analysis/resumeParser';
import { parseResumeForTemplates } from '@/lib/export/pdfTemplates';
import { formatSkillsForExport, getBulletPointsFromLines, groupTextIntoLines } from '@/lib/analysis/resumeParser';
import { exportToMarkdown } from '@/lib/export/textExporters';
import { cleanResumeForPrompt, buildFreePrompt } from '@/lib/ai/promptTemplates';

async function parseFixture(file: string) {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync(`tests/fixtures/resumes/${file}`)) }).promise;
  let text = '';
  const positions: PdfTextItem[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const ordered = reorderTextItemsByColumn(content.items.filter(item => 'str' in item) as Parameters<typeof reorderTextItemsByColumn>[0], page.getViewport({ scale: 1 }).width);
    text += groupPdfItemsIntoLines(ordered).map(line => line.text).join('\n') + '\n';
    positions.push(...ordered.map(item => ({
      text: item.str, x: item.transform[4]!, y: item.transform[5]!, width: item.width, height: item.height,
      fontName: item.fontName, isBold: false, hasEOL: item.hasEOL, page: p, column: item.column,
    })));
  }
  await pdf.destroy();
  return { positional: parseResume(text, positions), plain: parseResume(text) };
}

it('keeps the two-column fixture name, two roles, education, project and CI/CD', async () => {
  const { positional, plain } = await parseFixture('synthetic-2col-canva.pdf');
  for (const parsed of [positional, plain]) {
    expect(parsed.profile.name).toBe('Jordan Reyes');
    expect(parsed.workExperience).toHaveLength(2);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.projects).toHaveLength(1);
    expect(parsed.skills.featuredSkills).toContain('CI/CD');
    expect(parsed.skills.featuredSkills.join(' ')).not.toContain('Engineer');
  }
});

it('keeps both short-title operations roles and wrapped skill names', async () => {
  const { positional, plain } = await parseFixture('synthetic-nontech-ops.pdf');
  for (const parsed of [positional, plain]) {
    expect(parsed.workExperience).toHaveLength(2);
    expect(parsed.workExperience[1]?.jobTitle).toContain('Assistant Manager');
    expect(parsed.skills.featuredSkills).toContain('Vendor Relations');
    expect(parsed.education[0]?.school).toBe('Midwest University');
    expect(parsed.education[0]?.degree).toBe('B.A. Business Administration');
  }
});

it('does not split ISO month dates or invent a current job end date', () => {
  const header = 'Jane Doe\njane@example.org\nEXPERIENCE\n';
  expect(parseResumeForTemplates(`${header}Engineer | Acme | 2020-02 – 2023-01\n- Built tools`).experience[0])
    .toMatchObject({ start: '2020-02', end: '2023-01' });
  expect(parseResumeForTemplates(`${header}Engineer | Acme | 2020\n- Built tools`).experience[0]?.end).toBe('');
});

it('merges capitalized continuations without joining a new bullet or title', () => {
  const lines = groupTextIntoLines('- Built an offline sharing flow with Android Web Share\nTarget and JSZip archive parsing (zero server uploads).\n- Built Aho-\nCorasick matching.\nNew Project Title\n2022 - 2024');
  expect(getBulletPointsFromLines(lines)).toEqual([
    'Built an offline sharing flow with Android Web Share Target and JSZip archive parsing (zero server uploads).',
    'Built Aho-Corasick matching.',
    'New Project Title',
    '2022 - 2024',
  ]);
});

it('keeps schools beneath degree lines, category rows, and punctuation-safe exports', () => {
  const raw = `Jane Smith
jane@example.org
EXPERIENCE
Engineer | Acme | Jan 2021 - Dec 2024
- Built an offline sharing flow with Android Web Share
Target and JSZip archive parsing (zero server uploads).
EDUCATION
Higher Secondary (Class 12, MP Board) – 87% 2022
Govt. Malhar Ashram H.S. School, Indore (MP Super 100 State Merit Scholar)
Bachelor of Science – 83% 2025
Example University
SKILLS
Languages: TypeScript, Python
Frontend & Backend: React, Node.js
Cloud & Data: AWS, PostgreSQL
Testing & AppSec: Playwright, OWASP`;
  const parsed = parseResumeForTemplates(raw);
  expect(parsed.education.map(edu => edu.school)).toEqual([
    'Govt. Malhar Ashram H.S. School, Indore (MP Super 100 State Merit Scholar)',
    'Example University',
  ]);
  expect(parsed.skills.descriptions).toHaveLength(4);
  const data = { ...parsed.profile, experience: parsed.experience, education: parsed.education, skills: parsed.skills.descriptions };
  const md = exportToMarkdown(data, parsed);
  expect(md).toContain('**Languages:** TypeScript, Python\n**Frontend & Backend:**');
  expect(md).not.toMatch(/87%,\s*(?:\*\*|$)/m);
  const emptySchool = exportToMarkdown({ ...data, education: [{ degree: 'Higher Secondary – 87%', school: '', year: '2022' }] });
  expect(emptySchool).toContain('**Higher Secondary – 87%, 2022**');
  expect(emptySchool).not.toMatch(/87%,\s*\*\*/);
  const prompt = buildFreePrompt('- Built Aho-\nCorasick matching.\n- Built an offline flow with Android Web Share\nTarget and JSZip archive parsing.', '', 'junior', [], []);
  expect(prompt).toContain('Aho-Corasick matching.');
  expect(prompt).toContain('Android Web Share Target');
  expect(prompt).toContain('Missing Keywords: N/A (no job description provided)');
  expect(cleanResumeForPrompt(raw)).not.toContain('Aho-\n');
});

it('exports uncategorized skills alongside category rows without duplicating listed skills', () => {
  expect(formatSkillsForExport({
    featuredSkills: ['TypeScript', 'Python', 'Mentoring'],
    descriptions: ['Languages: TypeScript, Python', 'Testing: Playwright'],
  })).toEqual(['Mentoring', 'Languages: TypeScript, Python', 'Testing: Playwright']);
});
