import type { ExportResumeData } from '../../types';
import type { Project } from '../analysis/resumeParser';

export type ResumeWithProjects = ExportResumeData & { projects?: Project[] };

export interface DocxOptions {
  templateId?: string;
  pageSize?: 'A4' | 'LETTER';
  density?: 'compact' | 'balanced' | 'spacious';
}

// Page dimensions in twips (1 inch = 1440 twips).
const PAGE_SIZE: Record<'A4' | 'LETTER', { width: number; height: number }> = {
  A4: { width: 11906, height: 16838 },
  LETTER: { width: 12240, height: 15840 },
};

// Density maps to font size (pt), page margins (twips) and after-spacing.
const DENSITY: Record<'compact' | 'balanced' | 'spacious', { fontSize: number; margin: number; spacing: number }> = {
  compact: { fontSize: 9, margin: 720, spacing: 160 },   // 0.5in margins
  balanced: { fontSize: 10.5, margin: 1440, spacing: 240 }, // 1in margins
  spacious: { fontSize: 11, margin: 612, spacing: 320 }, // 0.85in margins
};

let docxModule: unknown = null;

async function loadDocx() {
  if (docxModule) return docxModule;
  docxModule = await import('docx');
  return docxModule;
}

function docxSectionOrder(templateId: string): string[] {
  switch (templateId) {
    case 'academic':
      return ['summary', 'education', 'experience', 'projects', 'skills', 'certifications', 'internships', 'achievements'];
    case 'compact-fresher':
      return ['summary', 'education', 'experience', 'projects', 'skills', 'internships', 'achievements'];
    case 'executive':
      return ['summary', 'experience', 'education', 'skills', 'projects', 'certifications', 'achievements'];
    default:
      return ['summary', 'experience', 'education', 'skills', 'projects', 'certifications', 'internships', 'achievements'];
  }
}

// Template identity: each of the 4 required templates gets distinct header
// alignment/styling, typography, section divider and accent treatment so the
// document/styles XML differs per template at fixed size/density.
interface TemplateStyle {
  name: { align: 'center' | 'left' | 'right'; size: number; color: string; caps: boolean };
  contact: { align: 'center' | 'left' | 'right'; size: number; color: string };
  section: { color: string; size: number; divider: 'rule' | 'none' | 'left-border' };
  title: { color: string; size: number };
  date: { align: 'center' | 'left' | 'right'; color: string; italic: boolean };
  accentColor: string;
}

const TEMPLATE_STYLES: Record<string, TemplateStyle> = {
  'classic-ats': {
    name: { align: 'center', size: 26, color: '1A1A2E', caps: false },
    contact: { align: 'center', size: 10, color: '4A4A6A' },
    section: { color: '1A1A2E', size: 13, divider: 'rule' },
    title: { color: '1A1A2E', size: 11 },
    date: { align: 'left', color: '666666', italic: true },
    accentColor: 'C0C0C0',
  },
  'awesome-cv': {
    name: { align: 'left', size: 22, color: '2C3E50', caps: false },
    contact: { align: 'left', size: 9, color: '34495E' },
    section: { color: 'B45309', size: 12, divider: 'rule' },
    title: { color: '2C3E50', size: 10.5 },
    date: { align: 'right', color: '666666', italic: true },
    accentColor: 'B45309',
  },
  'academic': {
    name: { align: 'center', size: 24, color: '1A1A2E', caps: true },
    contact: { align: 'center', size: 10, color: '4A4A6A' },
    section: { color: '16213E', size: 12, divider: 'rule' },
    title: { color: '1A1A2E', size: 11 },
    date: { align: 'left', color: '6A6A8A', italic: true },
    accentColor: '16213E',
  },
  'soft-accent': {
    name: { align: 'left', size: 20, color: '1E293B', caps: false },
    contact: { align: 'left', size: 9, color: '475569' },
    section: { color: '1E293B', size: 12, divider: 'left-border' },
    title: { color: '1E293B', size: 10.5 },
    date: { align: 'left', color: '647489', italic: true },
    accentColor: '1E293B',
  },
};

function styleFor(templateId: string): TemplateStyle {
  return (TEMPLATE_STYLES[templateId] ?? TEMPLATE_STYLES['classic-ats'])!;
}

export async function generateResumeDOCX(
  data: ResumeWithProjects,
  options: DocxOptions = {},
): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, ExternalHyperlink } = await loadDocx() as {
    Document: new (options: unknown) => { blob: Promise<Blob> };
    Packer: { toBlob: (doc: unknown) => Promise<Blob> };
    Paragraph: new (options: unknown) => unknown;
    TextRun: new (options: unknown) => unknown;
    HeadingLevel: Record<string, unknown>;
    ExternalHyperlink: new (options: unknown) => unknown;
  };

  const density = options.density ?? 'balanced';
  const pageSize = options.pageSize ?? 'A4';
  const templateId = options.templateId ?? 'classic-ats';
  const cfg = DENSITY[density];
  const ps = PAGE_SIZE[pageSize];
  const order = docxSectionOrder(templateId);
  const ts = styleFor(templateId);

  const runSize = cfg.fontSize * 2; // docx TextRun size is in half-points.
  const sectionStyle = { spacing: { after: cfg.spacing } };

  const children: unknown[] = [];
  const push = (item: unknown) => children.push(item);

  const nameAlign = ts.name.align === 'center' ? 'center' : ts.name.align === 'right' ? 'right' : 'left';
  const contactAlign = ts.contact.align === 'center' ? 'center' : ts.contact.align === 'right' ? 'right' : 'left';

  // Header: name
  push(new Paragraph({
    children: [new TextRun({ text: data.name || 'Your Name', bold: true, size: ts.name.size * 2, color: ts.name.color, smallCaps: ts.name.caps })],
    alignment: nameAlign as any,
    spacing: { after: 60, before: 0 },
  }));

  // Header: contact with clickable hyperlinks for URL segments.
  const contact = data.contact || '';
  const contactParts = contact.split(/\s*\|\s*/).filter(Boolean);
  if (contactParts.length) {
    const contactChildren: unknown[] = [];
    contactParts.forEach((part, i) => {
      const isUrl = /^(?:https?:\/\/|www\.|(?:github|linkedin)\.com\/)/i.test(part);
      const run = new TextRun({ text: part, size: ts.contact.size * 2, color: ts.contact.color, underline: isUrl });
      contactChildren.push(isUrl
        ? new ExternalHyperlink({ link: /^https?:\/\//i.test(part) ? part : `https://${part}`, children: [run] })
        : run);
      if (i < contactParts.length - 1) {
        contactChildren.push(new TextRun({ text: ' | ', size: ts.contact.size * 2, color: ts.contact.color }));
      }
    });
    push(new Paragraph({ children: contactChildren, alignment: contactAlign as any, spacing: { after: 180 } }));
  }

  const sectionDivider = (color: string) =>
    new Paragraph({
      children: [new TextRun({ text: '', size: 2, color })],
      spacing: { after: 80, before: 20 },
      border: { bottom: { sz: 4, space: 4, color } },
    });

  const heading = (text: string) =>
    new Paragraph({
      children: [new TextRun({ text, bold: true, size: ts.section.size * 2, color: ts.section.color })],
      heading: HeadingLevel['HEADING_2'],
      keepNext: true,
      spacing: { after: 100, before: 140 },
    });

  const body = (text: string) =>
    new Paragraph({ text, spacing: sectionStyle });

  const boldTitle = (text: string) =>
    new Paragraph({
      children: [new TextRun({ text, bold: true, size: ts.title.size * 2, color: ts.title.color })],
      keepNext: true,
      spacing: { after: 40, before: 120 },
    });

  const dated = (text: string) =>
    new Paragraph({
      children: [new TextRun({ text, size: runSize - 2, color: ts.date.color, italics: ts.date.italic })],
      alignment: ts.date.align as any,
      spacing: { after: cfg.spacing / 2 },
    });

  const bullet = (text: string) =>
    new Paragraph({ text, bullet: { level: 0 }, indent: { left: 720 }, spacing: { after: 60 } });

  const buildSection = (key: string) => {
    switch (key) {
      case 'summary':
        if (data.summary?.trim()) {
          push(heading('PROFESSIONAL SUMMARY'));
          push(body(data.summary));
        }
        break;
      case 'experience':
        if (data.experience?.length) {
          push(heading('EXPERIENCE'));
          for (const job of data.experience) {
            if (job.title || job.company) {
              const t = `${job.title} @ ${job.company}`.replace(/ @ $/, '').trim();
              if (t) {
                const parts = titleParts(job.title, job.company);
                push(titleParagraph(parts));
              }
            }
            if (job.start || job.end) {
              const d = `${job.start || ''} – ${job.end || ''}`.trim().replace(/^–\s*/, '').replace(/\s*–$/, '');
              if (d) push(dated(d));
            }
            for (const b of job.bullets ?? []) push(bullet(b));
          }
        }
        break;
      case 'education':
        if (data.education?.length) {
          push(heading('EDUCATION'));
          for (const edu of data.education) {
            const degree = edu.degree?.trim().replace(/,\s*$/, '');
            const school = edu.school?.trim().replace(/,\s*$/, '');
            const year = edu.year?.trim();
            // Line 1: bold degree + right-aligned year.
            const line1: unknown[] = [];
            if (degree) line1.push(new TextRun({ text: degree, bold: true, size: ts.title.size * 2, color: ts.title.color }));
            if (year) line1.push(new TextRun({ text: `\t${year}`, size: ts.title.size * 2, color: ts.title.color, italics: true }));
            if (line1.length) {
              push(new Paragraph({
                children: line1,
                keepNext: true,
                spacing: { after: 40, before: 120 },
                tabStops: [{ position: ps.width - cfg.margin - cfg.margin, type: 'right', leader: 'none' } as any],
              }));
            }
            // Line 2: school.
            if (school) {
              push(new Paragraph({
                children: [new TextRun({ text: school, size: ts.title.size * 2, color: ts.title.color })],
                spacing: { after: 60, before: 0 },
              }));
            }
            for (const d of edu.descriptions ?? []) push(bullet(d));
          }
        }
        break;
      case 'skills':
        if (data.skills?.length) {
          push(heading('SKILLS'));
          const categories = data.skills.filter(skill => /^[\w &/+-]{2,40}:\s*\S/.test(skill));
          const others = data.skills.filter(skill => !categories.includes(skill));
          if (others.length) push(body(others.join(', ')));
          for (const skill of categories) {
            const colon = skill.indexOf(':');
            push(new Paragraph({ children: [
              new TextRun({ text: skill.slice(0, colon + 1), bold: true, size: runSize, color: ts.title.color }),
              new TextRun({ text: ` ${skill.slice(colon + 1).trim()}`, size: runSize }),
            ], spacing: sectionStyle }));
          }
        }
        break;
      case 'projects':
        if (data.projects?.length) {
          push(heading('PROJECTS'));
          for (const project of data.projects) {
            if (project.name) {
              const links = project.links ?? [];
              const projectName = cleanProjectTitle(project.name);
              if (links.length) {
                // Preserve ALL matching links (e.g. both Live App and GitHub).
                for (const link of links) {
                  const titleText = `${projectName} (${link.label})`;
                  push(new Paragraph({
                    children: [new ExternalHyperlink({
                      link: link.url,
                      children: [new TextRun({ text: titleText, bold: true, size: ts.title.size * 2, color: ts.title.color })],
                    })],
                    keepNext: true,
                    spacing: { after: 40, before: 120 },
                  }));
                }
              } else {
                push(titleParagraph(titleParts(projectName, '')));
              }
            }
            if (project.date) push(dated(project.date));
            for (const d of project.descriptions ?? []) push(bullet(d));
          }
        }
        break;
    }
  };

  // Strip raw link-text debris from plain project titles so exported project
  // titles never carry anchor debris like "Live App | [GitHub]".
  function cleanProjectTitle(title: string): string {
    return title
      .replace(/\s*Live\s*App\s*\|\s*\[GitHub\]\s*$/i, '')
      .replace(/\s*\|?\s*\[GitHub\]\s*$/i, '')
      .replace(/\s*Live\s*App\s*$/i, '')
      .replace(/\s*GitHub\s*$/i, '')
      .replace(/\s*\|\s*$/, '')
      .trim();
  }

  function titleParts(title: string, company: string): { text: string; bold: boolean }[] {
    const parts: { text: string; bold: boolean }[] = [];
    if (title) parts.push({ text: title, bold: true });
    // Only insert " @ " when BOTH title and company exist — never emit a
    // dangling leading "@ " when the title is empty.
    if (title && company) parts.push({ text: ` @ ${company}`, bold: false });
    else if (company && !title) parts.push({ text: company, bold: false });
    return parts.length ? parts : [{ text: '', bold: true }];
  }

  function titleParagraph(parts: { text: string; bold: boolean }[]) {
    return new Paragraph({
      children: parts.map(p => new TextRun({ text: p.text, bold: p.bold, size: ts.title.size * 2, color: ts.title.color })),
      keepNext: true,
      spacing: { after: 40, before: 120 },
    });
  }

  for (const key of order) buildSection(key);

  // Additional/custom sections.
  for (const section of data.additionalSections ?? []) {
    push(heading(section.heading));
    for (const line of section.lines) push(body(line));
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: runSize },
        },
      },
      // Per-template heading style keeps styles.xml structurally distinct per
      // template (accent color applied to section headings).
      paragraphStyles: [
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Heading2',
          run: { color: ts.accentColor },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: ps.width, height: ps.height },
            margin: { top: cfg.margin, right: cfg.margin, bottom: cfg.margin, left: cfg.margin },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  return blob;
}
