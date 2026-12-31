import { describe, it, expect, beforeAll } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import type { PdfTextItem } from '@/components/islands/PDFExtractor';
import {
  buildResumeDocDefinition,
  TemplateId,
  type ParsedResumeSections,
  parseResumeForTemplates,
} from '@/lib/export/pdfTemplates';
import { createPdfBlob } from '@/lib/export/pdfmake';
import { isCompleteExport } from '@/components/islands/ExportBox';
import type { ResumeWithProjects } from '@/lib/export/docx';

// The personal Loknath resume PDF is gitignored (never committed). Guard the
// tests that read it so they run locally where the file exists and skip cleanly
// on GitHub Actions where it is absent.
const hasLoknathPdf = existsSync(resolve(__dirname, 'fixtures/resumes/Loknath_Patel_Resume.pdf'));

// Mirrors the content of tests/fixtures/resumes/Loknath_Patel_Resume.pdf.
const loknath: ResumeWithProjects = {
  name: 'Loknath Patel',
  contact: 'loknath.patel@example.com | +91-9876543210 | Bengaluru, Karnataka | linkedin.com/in/loknath-patel',
  summary:
    'Software engineer with 5+ years of experience building scalable full-stack applications and leading engineering teams.',
  experience: [
    {
      title: 'Senior Software Engineer',
      company: 'TechCorp India',
      start: 'Jan 2021',
      end: 'Present',
      bullets: [
        'Led a team of 5 engineers building customer-facing products',
        'Built scalable REST APIs handling 10K+ requests per minute',
        'Reduced page latency by 40% through frontend and backend optimizations',
        'Mentored 3 junior engineers and conducted code reviews',
      ],
    },
    {
      title: 'Software Engineer',
      company: 'WebSolutions Pvt Ltd',
      start: 'Jun 2018',
      end: 'Dec 2020',
      bullets: [
        'Developed responsive web applications using React and Node.js',
        'Integrated third-party payment gateways and APIs',
        'Collaborated with designers to ship 5+ product features',
      ],
    },
  ],
  education: [
    {
      degree: 'B.Tech Computer Science',
      school: 'IIT Bangalore',
      year: '2018',
      descriptions: ['Data Structures, Algorithms, Operating Systems'],
    },
  ],
  skills: ['TypeScript', 'React', 'Node.js', 'Python', 'AWS', 'PostgreSQL', 'Docker'],
  projects: [
    {
      name: 'E-Commerce Platform',
      date: '2023',
      descriptions: ['Built microservices architecture with Node.js and PostgreSQL', 'Integrated payment gateways and order management'],
    },
    { name: 'Portfolio Site', date: '2022', descriptions: ['Personal portfolio showcasing projects and resume', 'Optimized for SEO and performance'] },
  ],
};

const parsedSections: ParsedResumeSections = {
  profile: { name: loknath.name, contact: loknath.contact, summary: loknath.summary, links: [] },
  experience: loknath.experience,
  education: loknath.education,
  skills: { featuredSkills: loknath.skills, descriptions: [] },
  projects: loknath.projects,
  certifications: [],
  internships: [],
  achievements: [],
};

async function extractPdfText(blob: Blob) {
  const arrayBuffer = await blob.arrayBuffer();
  const pdf = await getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  let fullText = '';
  let lastPageText = '';
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const pageText = tc.items.filter((item: any) => 'str' in item).map((item: any) => item.str).join(' ');
    fullText += pageText + '\n';
    if (p === pdf.numPages) lastPageText = pageText;
  }
  await pdf.destroy();
  return { fullText, numPages: pdf.numPages, lastPageText };
}

/** Extract positional text items + clickable link annotation URLs from a real PDF. */
async function extractRealPdfItems(pdfPath: string) {
  const arrayBuffer = readFileSync(pdfPath);
  const pdf = await getDocument({ data: new Uint8Array(arrayBuffer) }).promise;

  const pdfItems: PdfTextItem[] = [];
  const linkUrls: string[] = [];
  const seenLinks = new Set<string>();

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);

    // Collect clickable Link annotation URLs.
    try {
      const annotations = await page.getAnnotations?.();
      if (Array.isArray(annotations)) {
        for (const annot of annotations) {
          if (annot && (annot as any).subtype === 'Link' && typeof (annot as any).url === 'string' && /^https?:\/\//i.test((annot as any).url)) {
            const url = (annot as any).url;
            if (!seenLinks.has(url)) { seenLinks.add(url); linkUrls.push(url); }
          }
        }
      }
    } catch { /* annotations unsupported; continue */ }

    const textContent = await page.getTextContent();
    const items = textContent.items.filter(
      (item: unknown): item is { str: string; transform: number[]; width: number; height: number; fontName: string; hasEOL: boolean } =>
        typeof item === 'object' && item !== null && 'str' in item && typeof (item as Record<string, unknown>)['str'] === 'string',
    );
    items.forEach((item) => {
      pdfItems.push({
        text: item.str,
        x: item.transform[4] ?? 0,
        y: item.transform[5] ?? 0,
        width: item.width ?? 0,
        height: item.height ?? 0,
        fontName: item.fontName ?? 'Helvetica',
        isBold: /bold|heavy|black|semibold|demi/i.test(item.fontName ?? ''),
        hasEOL: item.hasEOL ?? false,
        page: pageNum,
      });
    });
  }
  await pdf.destroy();
  return { pdfItems, linkUrls };
}

describe('Export PDF verification - Loknath_Patel_Resume.pdf (Balanced density)', () => {
  it('has zero false warning and a clean page count', async () => {
    const context = {
      data: loknath,
      options: { pageSize: 'A4' as const, density: 'balanced' as const },
      templateId: 'classic-ats' as TemplateId,
      parsedSections,
    };
    const def = buildResumeDocDefinition(context);
    const blob = await createPdfBlob(def);
    const { fullText, numPages, lastPageText } = await extractPdfText(blob);

    const verified = isCompleteExport(fullText, loknath);

    // Zero false warning: name, every contact token, and each section's entries
    // are confirmed even though pdfjs reorders/splits text-stream tokens.
    expect(verified).toBe(true);

    // Clean page count: a single page whose last page carries real content
    // (no overflow and no near-empty trailing page).
    expect(numPages).toBe(1);
    expect(lastPageText.trim().length).toBeGreaterThan(0);
  });
});

describe.skipIf(!hasLoknathPdf)('Export PDF verification - REAL Loknath_Patel_Resume.pdf (Balanced density)', () => {
  let parsed: ParsedResumeSections;
  let data: ResumeWithProjects;
  let blob: Blob;
  let fullText: string;
  let numPages: number;

  beforeAll(async () => {
    const pdfPath = resolve(__dirname, 'fixtures/resumes/Loknath_Patel_Resume.pdf');
    const { pdfItems, linkUrls } = await extractRealPdfItems(pdfPath);
    const rawText = pdfItems.map((i) => i.text).join('\n');

    parsed = parseResumeForTemplates(rawText, pdfItems, linkUrls);

    data = {
      ...parsed.profile,
      experience: parsed.experience,
      education: parsed.education,
      skills: parsed.skills.featuredSkills,
      projects: parsed.projects,
      additionalSections: parsed.additionalSections,
    } as ResumeWithProjects;

    const context = {
      data,
      options: { pageSize: 'A4' as const, density: 'balanced' as const },
      templateId: 'classic-ats' as TemplateId,
      parsedSections: parsed,
    };
    const def = buildResumeDocDefinition(context);
    blob = await createPdfBlob(def);
    const extracted = await extractPdfText(blob);
    fullText = extracted.fullText;
    numPages = extracted.numPages;
  });

  it('parses headline, location, and all projects from the real PDF', () => {
    // Headline is preserved under the candidate name.
    expect(parsed.profile.headline).toBeTruthy();
    // Location is captured alongside email/phone/URLs.
    expect(parsed.profile.contact).toContain('India');
    // All three projects are detected.
    expect(parsed.projects.length).toBeGreaterThanOrEqual(3);
    // HeaderVane has its Live App link preserved (the real PDF exposes one
    // clickable link annotation for HeaderVane; "[GitHub]" is literal text).
    const headerVane = parsed.projects.find((p) => p.name.includes('HeaderVane'));
    expect(headerVane).toBeDefined();
    expect(headerVane!.links.length).toBeGreaterThanOrEqual(1);
    expect(headerVane!.links.some((l) => l.label === 'Live App')).toBe(true);
  });

  it('passes isCompleteExport === true on the real extracted content', () => {
    const verified = isCompleteExport(fullText, data);
    expect(verified).toBe(true);
  });

  it('fits cleanly on 1 page', () => {
    expect(numPages).toBe(1);
  });

  it('renders HeaderVane link(s), headline, location, and Stack lines', () => {
    const normalized = fullText
      .normalize('NFKC')
      .toLowerCase()
      // Rejoin hyphenated words split across pdfjs line breaks ("full-\nstack" -> "full-stack").
      .replace(/-\s/g, '-')
      .replace(/\s+/g, ' ');

    // Headline present under the name.
    expect(normalized).toContain('full-stack & automation engineer');

    // Location present.
    expect(normalized).toContain('india');

    // Stack lines present under project titles.
    expect(normalized).toContain('stack:');

    // HeaderVane link(s) preserved (every matching link, not just links[0]).
    const headerVane = parsed.projects.find((p) => p.name.includes('HeaderVane'));
    expect(headerVane).toBeDefined();
    for (const link of headerVane!.links) {
      expect(normalized).toContain(link.label.toLowerCase());
    }
  });
});
