import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import fileSaver from 'file-saver';
import { extractRawText } from 'mammoth';
import { groupPdfItemsIntoLines, reorderTextItemsByColumn } from '@/components/islands/PDFExtractor';
import { groupPdfItemsIntoLines as positional, parseResume } from '@/lib/analysis/resumeParser';
import { detectColumns } from '@/lib/algorithms/columnDetection';
import { hasStrongNonResumeSignal, nonResumeSignalLabel, validateResume } from '@/lib/analysis/resumeValidator';
import { generateResumeDOCX } from '@/lib/export/docx';
import { ExportBox, isCompleteExport } from '@/components/islands/ExportBox';
import config from '../playwright.config';

vi.mock('file-saver', () => ({ default: { saveAs: vi.fn() } }));
vi.mock('@/lib/export/pdfmake', () => ({
  createPdfBlob: async () => ({ arrayBuffer: async () => new ArrayBuffer(1) }),
}));
vi.mock('pdfmake/build/pdfmake', () => ({
  default: { createPdf: () => ({
    getBlob: (callback: (blob: unknown) => void) => callback({ arrayBuffer: async () => new ArrayBuffer(1) }),
  }) },
}));
vi.mock('pdfmake/build/vfs_fonts', () => ({ vfs: {} }));
vi.mock('@/lib/export/pdfExtractor', () => ({
  loadPdfjs: async () => ({
    getDocument: () => ({ promise: Promise.resolve({
       numPages: 1,
       destroy: vi.fn(),
      getPage: async () => ({ getTextContent: async () => ({ items: [{ str: 'irrelevant '.repeat(30) }] }) }),
    }) }),
  }),
}));

const item = (str: string, x: number, y = 700) => ({
  str, transform: [1, 0, 0, 1, x, y], width: str.length * 5, height: 10,
  fontName: 'Arial', dir: 'ltr', hasEOL: false,
});
const pdf = (text: string, x: number, y = 700) => ({
  ...item(text, x, y), text, x, y, isBold: false, page: 1,
});
const header = 'Jane Doe\njane@example.org\n';

it('keeps original PDF fragments intact across parses', () => {
  const items = [pdf('EXPER', 10), pdf('IENCE', 35)];
  const before = structuredClone(items);
  const first = positional(items);
  expect(items).toEqual(before);
  expect(positional(items)).toEqual(first);
});

it.each([595, 612])('reads a narrow sidebar before the body at %i pt', pageWidth => {
  const items = [item('L1', 30), item('R1', 175), item('L2', 30, 680), item('R2', 175, 680)];
  expect(detectColumns([{ items, pageWidth, pageNumber: 1, text: '' }]).columnCount).toBe(2);
  expect(detectColumns([{ items, pageWidth: 1200, pageNumber: 1, text: '' }]).columnCount).toBe(1);
  const ordered = reorderTextItemsByColumn(items, pageWidth);
  const expected = ['L1', 'L2', 'R1', 'R2'];
  expect(groupPdfItemsIntoLines(ordered).map(l => l.text)).toEqual(expected);
  const positions = ordered.map(i => ({ ...pdf(i.str, i.transform[4]!, i.transform[5]), column: i.column }));
  expect(positional(positions).map(l => l.items[0]?.text)).toEqual(expected);
});

it('does not split long adjacent text fragments into columns on A4', () => {
  const items = [700, 680].flatMap(y => [item('A long first piece of the line', 30, y), item('continued', 182, y)]);
  expect(detectColumns([{ items, pageWidth: 595, pageNumber: 1, text: '' }]).columnCount).toBe(1);
});

it('deduplicates only overlaid text and rejoins fragmented contacts', () => {
  const items = [item('Go', 0), item('Go', 0), item('Go', 15), item('jane@', 30),
    item('example.', 55), item('org', 95), item('https://', 120), item('site.org', 160)];
  expect(groupPdfItemsIntoLines(items)[0]?.text).toBe('Go Go jane@example.org https://site.org');
  expect(positional(items.map(i => pdf(i.str, i.transform[4]!)))[0]?.items.map(i => i.text).join(' '))
    .toBe('Go Go jane@example.org https://site.org');
});

it('preserves full split bullet lines and numeric results', () => {
  const items = ['Jane Doe', 'jane@example.org', 'PROJECTS', 'Tracker', '•', '50% faster builds']
    .map((s, i) => pdf(s, 10, 800 - i * 15));
  items.push(pdf('Built', 30, 740), pdf('release tooling', 80, 740));
  expect(parseResume('', items).projects[0]?.descriptions).toEqual(['Built release tooling', '50% faster builds']);
});

it('keeps a date line with its role and preserves repeated contacts and words', () => {
  const parsed = parseResume(`${header}EXPERIENCE\nSoftware Engineer\n2021 - Present\n• Led delivery\n50% faster builds`);
  expect(parsed.workExperience).toHaveLength(1);
  expect(parsed.workExperience[0]?.descriptions).toEqual(['Led delivery', '50% faster builds']);
  for (const word of ['Go', 'a@b.org', 'https://example.org']) {
    const x = word.length * 5;
    expect(positional([pdf(word, 0), pdf(word, x)])[0]?.items[0]?.text).toBe(`${word} ${word}`);
    expect(groupPdfItemsIntoLines([item(word, 0), item(word, x)])[0]?.text).toBe(`${word} ${word}`);
  }
});

it.each(['Grade A', 'First Division', 'Subject: Physics'])('keeps education with %s', label => {
  const result = parseResume(`${header}EDUCATION\nState University, ${label}\nBachelor of Science 2021`);
  expect(result.education[0]?.school).toContain('State University');
});

it('keeps individual and bullet skills alongside semicolon lists', () => {
  expect(parseResume(`${header}SKILLS\nReact; Vue\n• Go\n- Rust\nAWS\nPython`).skills.featuredSkills)
    .toEqual(['React', 'Vue', 'Go', 'Rust', 'AWS', 'Python']);
});

it('accepts technical resumes with developer terminology', () => {
  const text = `${header}## Summary\nMilestone delivery\nPROJECTS\nBuild tools\n- Automated npm run build and git commit hooks\nSKILLS\nJavaScript, Node.js`;
  expect(hasStrongNonResumeSignal(text)).toBe(false);
  expect(validateResume(text).isValidResume).toBe(true);
});

it('detects a code fence deterministically', () => {
  for (let i = 0; i < 4; i++) {
    expect(hasStrongNonResumeSignal('```ts')).toBe(true);
    expect(nonResumeSignalLabel('```ts')).toBe('a code fence');
  }
});

const data = {
  name: 'Jane Doe', contact: 'jane@example.org', summary: 'Build engineer',
  skills: ['Rust'], education: [], experience: [],
  projects: [{ name: 'Tracker', date: '2025', descriptions: ['Built release tooling'] }],
};

it('round-trips project details through the actual DOCX archive', async () => {
  const blob = await generateResumeDOCX(data);
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
  expect((await extractRawText({ buffer: Buffer.from(buffer) })).value)
    .toMatch(/PROJECTS\s+Tracker\s+2025\s+Built release tooling/);
});

it('checks PDF identity, section headings and contents even for long output', () => {
  const text = `${header}PROFESSIONAL SUMMARY Build engineer SKILLS Rust PROJECTS Tracker 2025 Built release tooling`;
  expect(isCompleteExport(text, data)).toBe(true);
  const placeholder = { ...data, name: 'Your Name', contact: 'email@example.com | +91-XXXXXXXXXX' };
  expect(isCompleteExport(text.replace(header, `${placeholder.name} ${placeholder.contact} `), placeholder)).toBe(false);
  for (const field of ['Jane Doe', 'jane@example.org', 'SKILLS', 'Rust', 'Tracker', 'Built release tooling']) {
    expect(isCompleteExport(text.replace(field, 'unrelated '.repeat(30)), data)).toBe(false);
  }
});

it('warns but downloads when PDF.js returns long unrelated text', async () => {
  vi.mocked(fileSaver.saveAs).mockClear();
  render(createElement(ExportBox, { resumeData: data, role: 'Engineer' }));
  fireEvent.click(screen.getByRole('button', { name: /Download PDF/ }));
  expect(await screen.findByText(/PDF check could not confirm all expected sections/)).toBeInTheDocument();
  await waitFor(() => expect(fileSaver.saveAs).toHaveBeenCalledTimes(1));
});

it('includes both root specs in desktop and mobile Playwright runs', () => {
  for (const name of ['chromium', 'mobile-chrome']) {
    const match = config.projects?.find(p => p.name === name)?.testMatch;
    expect(match).toContain('tests/accessibility.spec.ts');
    expect(match).toContain('tests/workspace.spec.ts');
  }
});
