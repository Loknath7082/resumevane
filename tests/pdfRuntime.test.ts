// @vitest-environment node
import { expect, it } from 'vitest';
import { createPdfBlob } from '@/lib/export/pdfmake';
import { buildResumeDocDefinition } from '@/lib/export/pdfTemplates';
import { buildCoverLetterDocDefinition } from '@/lib/export/coverLetterPdf';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const data = {
  name: 'Jane Doe', contact: 'jane@example.org', summary: 'Build engineer',
  skills: ['TypeScript'], experience: [{ title: 'Engineer', company: 'Acme', start: '2020', end: '2024', bullets: ['Built tools for 50 teams'] }],
  education: [{ school: 'State University', degree: 'Bachelor of Science', year: '2019' }],
};

it.each(['classic-ats', 'awesome-cv', 'academic', 'soft-accent'] as const)('generates a real nonempty %s PDF with extractable sections', async templateId => {
  const definition = buildResumeDocDefinition({ data, templateId, options: { pageSize: 'A4', density: 'balanced' } });
  const blob = await createPdfBlob(definition);
  expect(blob.size).toBeGreaterThan(1000);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
  const pdf = await getDocument({ data: bytes }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    text += content.items.map(item => 'str' in item ? item.str : '').join(' ');
  }
  await pdf.destroy();
  for (const field of ['Jane Doe', 'jane@example.org', 'PROFESSIONAL SUMMARY', 'EXPERIENCE', 'Acme', 'EDUCATION', 'State University', 'SKILLS', 'TypeScript']) expect(text.replace(/\s+/g, ' ')).toContain(field);
});

it('uses the same working fonts for cover-letter PDF export', async () => {
  const blob = await createPdfBlob(buildCoverLetterDocDefinition({ greeting: 'Dear team', paragraphs: ['I build developer tools.'], signOff: 'Regards' }, data));
  expect(blob.size).toBeGreaterThan(1000);
});

it('rejects invalid definitions rather than leaving a pending generation', async () => {
  await expect(createPdfBlob({ content: [{ text: 'Test', font: 'UndefinedFont' }] })).rejects.toThrow(/font/i);
});
