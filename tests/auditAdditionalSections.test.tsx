import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { groupPdfItemsIntoLines, reorderTextItemsByColumn, type PdfTextItem } from '@/components/islands/PDFExtractor';
import { parseResume } from '@/lib/analysis/resumeParser';
import { parseResumeForTemplates, buildResumeDocDefinition } from '@/lib/export/pdfTemplates';
import { exportToMarkdown, exportToJSON } from '@/lib/export/textExporters';
import { generateResumeDOCX } from '@/lib/export/docx';
import mammoth from 'mammoth';

it('keeps experience and project descriptions with their synthetic source entries', async () => {
  const pdf = await getDocument({ data: new Uint8Array(readFileSync('tests/fixtures/resumes/synthetic-2col-canva.pdf')) }).promise;
  let text = '';
  const positions: PdfTextItem[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const ordered = reorderTextItemsByColumn(content.items.filter(item => 'str' in item) as Parameters<typeof reorderTextItemsByColumn>[0], page.getViewport({ scale: 1 }).width);
    text += groupPdfItemsIntoLines(ordered).map(line => line.text).join('\n') + '\n';
    positions.push(...ordered.map(item => ({ text: item.str, x: item.transform[4]!, y: item.transform[5]!, width: item.width, height: item.height, fontName: item.fontName, isBold: false, hasEOL: item.hasEOL, page: p, column: item.column })));
  }
  for (const parsed of [parseResume(text, positions), parseResume(text)]) {
    expect(parsed.workExperience).toHaveLength(2);
    expect(parsed.projects).toHaveLength(1);
    expect(parsed.workExperience[0]?.descriptions.join(' ')).toContain('Built React dashboards');
    expect(parsed.projects[0]?.descriptions.join(' ')).toContain('processing orders');
  }
  await pdf.destroy();
});

it('does not remove legitimate company-name parentheses', () => {
  const parsed = parseResume('Jane Doe\njane@example.org\nEXPERIENCE\nOperations Staff | India Post (Department of Posts) Jun 2023 – Mar 2026\n- Handled accounts');
  expect(parsed.workExperience[0]?.company).toBe('India Post (Department of Posts)');
});

it('keeps non-core source sections in PDF definitions, DOCX, Markdown and JSON', async () => {
  const parsed = parseResumeForTemplates('Jane Doe\njane@example.org\nSKILLS\nTypeScript\nCERTIFICATIONS\nAWS Certified Developer | Amazon Web Services | 2023\nVOLUNTEER\nCommunity mentor\n- Taught programming');
  const data = { ...parsed.profile, experience: parsed.experience, education: parsed.education, skills: parsed.skills.featuredSkills, additionalSections: parsed.additionalSections };
  const pdf = JSON.stringify(buildResumeDocDefinition({ data, parsedSections: parsed, options: { pageSize: 'A4', density: 'balanced' } }));
  const md = exportToMarkdown(data, parsed);
  const json = exportToJSON(data, parsed);
  const blob = await generateResumeDOCX(data);
  const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
  const docx = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
  for (const output of [pdf, md, json, docx]) {
    expect(output).toContain('AWS Certified Developer');
    expect(output).toContain('Amazon Web Services');
    expect(output).toContain('Community mentor');
    expect(output).toContain('Taught programming');
  }
});
