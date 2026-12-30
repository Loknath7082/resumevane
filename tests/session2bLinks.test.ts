import { describe, expect, it } from 'vitest';
import { generateResumeDOCX } from '@/lib/export/docx';
import { buildResumeDocDefinition, parseResumeForTemplates } from '@/lib/export/pdfTemplates';
import { exportToJSON } from '@/lib/export/textExporters';

const text = `Jane Doe
jane@example.com
PROJECTS
Alpha Dashboard | Live App | [GitHub]
Built a dashboard for users.
Beta Reports | Live App | [GitHub]
Built reports for users.`;

describe('exported links', () => {
  it('does not invent project links when only a profile URL is annotated', () => {
    const parsed = parseResumeForTemplates(text, undefined, ['https://github.com/janedoe']);
    expect(parsed.projects.every(project => !project.links?.length)).toBe(true);
  });

  it('matches distinct annotated URLs to their named projects without cycling', () => {
    const parsed = parseResumeForTemplates(text, undefined, [
      'https://example.com/beta-reports',
      'https://example.com/alpha-dashboard',
      'https://example.com/unrelated-article',
    ]);
    expect(parsed.projects.map(project => project.links?.[0]?.url)).toEqual([
      'https://example.com/alpha-dashboard',
      'https://example.com/beta-reports',
    ]);
  });

  it('does not place project demo URLs in the contact header', () => {
    const parsed = parseResumeForTemplates(text, undefined, [
      'https://jane-portfolio.workers.dev/',
      'https://alpha-dashboard.workers.dev/',
    ]);
    expect(parsed.profile.contact).toContain('jane-portfolio.workers.dev');
    expect(parsed.profile.contact).not.toContain('alpha-dashboard.workers.dev');
    expect(parsed.projects[0]?.links?.[0]?.url).toBe('https://alpha-dashboard.workers.dev/');
  });

  it('keeps source links clickable and strips link-label debris in the PDF definition', () => {
    const parsed = parseResumeForTemplates(text, undefined, [
      'https://github.com/janedoe',
      'https://example.com/alpha-dashboard',
      'https://example.com/beta-reports',
    ]);
    const data = { ...parsed.profile, experience: [], education: [], skills: [], projects: parsed.projects };
    const def = buildResumeDocDefinition({
      data,
      parsedSections: parsed,
      templateId: 'classic-ats',
      options: { pageSize: 'A4', density: 'balanced' },
    });
    const rendered = JSON.stringify(def.content);
    expect(rendered).toContain('https://example.com/alpha-dashboard');
    expect(rendered).toContain('https://example.com/beta-reports');
    expect(rendered).not.toContain('Live App | [GitHub]');
    const json = JSON.parse(exportToJSON(data, parsed));
    expect(json.projects[0].name).toBe('Alpha Dashboard');
  });

  it('writes actual hyperlink relationships inside DOCX paragraphs', async () => {
    const blob = await generateResumeDOCX({
      name: 'Jane Doe',
      contact: 'jane@example.com | https://github.com/janedoe',
      summary: '',
      experience: [],
      education: [],
      skills: [],
      projects: [{ name: 'Alpha Dashboard | Live App | [GitHub]', date: '', descriptions: [], links: [{ label: 'GitHub', url: 'https://github.com/janedoe/alpha' }] }],
    });
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(await blob.arrayBuffer());
    const xml = await zip.file('word/document.xml')!.async('string');
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string');
    expect(xml).toContain('Alpha Dashboard');
    expect(xml).not.toContain('Live App | [GitHub]');
    expect(xml).toContain('w:hyperlink');
    expect(rels).toContain('https://github.com/janedoe/alpha');
    expect(rels).toContain('https://github.com/janedoe');
  });
});
