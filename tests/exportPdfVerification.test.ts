import { describe, it, expect } from 'vitest';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  buildResumeDocDefinition,
  TemplateId,
  type ParsedResumeSections,
} from '@/lib/export/pdfTemplates';
import { createPdfBlob } from '@/lib/export/pdfmake';
import { isCompleteExport } from '@/components/islands/ExportBox';
import type { ResumeWithProjects } from '@/lib/export/docx';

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
