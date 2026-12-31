import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { generateResumeDOCX } from '@/lib/export/docx';

async function docxXml(blob: Blob): Promise<string> {
  const zip = new JSZip();
  const contents = await zip.loadAsync(await blob.arrayBuffer());
  return contents.file('word/document.xml')!.async('string');
}

describe('DOCX export - empty job title never emits leading "@ "', () => {
  const baseData: any = {
    name: 'Jane Doe',
    contact: 'jane@example.com',
    headline: '',
    summary: 'A summary.',
    experience: [
      { title: '', company: 'Acme Corp', start: '2020', end: '2023', bullets: ['Built things.'] },
      { title: 'Engineer', company: '', start: '2023', end: 'Present', bullets: ['Built more things.'] },
      { title: '', company: '', start: '2019', end: '2020', bullets: [] },
    ],
    education: [],
    skills: [],
    projects: [],
  };

  it('renders company without a dangling "@ " when title is empty', async () => {
    const blob = await generateResumeDOCX(baseData, { templateId: 'classic-ats', density: 'compact' });
    const xml = await docxXml(blob);

    // Company must still appear...
    expect(xml).toContain('Acme Corp');
    // ...but never as a dangling " @ Acme Corp" (no title before the "@ ").
    expect(xml).not.toContain(' @ Acme Corp');
    expect(xml).not.toMatch(/<w:t[^>]*>\s*@\s+Acme/);
  });

  it('renders title without a dangling "@ " when company is empty', async () => {
    const blob = await generateResumeDOCX(baseData, { templateId: 'classic-ats', density: 'compact' });
    const xml = await docxXml(blob);

    expect(xml).toContain('Engineer');
    // No "Engineer @ " with empty company.
    expect(xml).not.toMatch(/Engineer\s*@\s*</);
  });

  it('emits nothing for a job with both title and company empty', async () => {
    const blob = await generateResumeDOCX(baseData, { templateId: 'classic-ats', density: 'compact' });
    const xml = await docxXml(blob);

    // No standalone "@ " run should appear anywhere in a title context.
    expect(xml).not.toMatch(/<w:t[^>]*>\s*@\s*<\/w:t>/);
  });
});
