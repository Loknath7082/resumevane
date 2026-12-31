/**
 * PDF Template Engine - 8 Distinct ATS-Safe Browser Templates
 * 
 * All templates are 100% single-column, ATS-safe, and use only pdfmake's
 * bundled fonts (Helvetica, Times, Courier) via VFS - no external font CDNs.
 * 
 * Templates support:
 * - pageSize: 'A4' | 'LETTER'
 * - density: 'compact' | 'balanced' | 'spacious'
 * - Tech and Non-Tech sections (Experience, Education, Skills, Projects, 
 *   Certifications, Internships, Achievements, Summary)
 */

import type { ExportResumeData } from '@/types';
import { parseResume, getAdditionalSections, type ParsedResume, type ProfileData, type WorkExperience, type Education, type Project, type SkillData } from '@/lib/analysis/resumeParser';
import type { PdfTextItem } from '@/components/islands/PDFExtractor';

// ============================================================================
// Types
// ============================================================================

export type TemplateId = 
  | 'classic-ats'
  | 'awesome-cv'
  | 'deedy-eng'
  | 'compact-fresher'
  | 'minimalist'
  | 'executive'
  | 'academic'
  | 'soft-accent';

export type PageSize = 'A4' | 'LETTER';
export type Density = 'compact' | 'balanced' | 'spacious';

export interface TemplateOptions {
  pageSize: PageSize;
  density: Density;
}

export interface TemplateContext {
  data: ExportResumeData;
  options: TemplateOptions;
  templateId?: TemplateId;
  parsedSections?: ParsedResumeSections;
}

export interface ParsedResumeSections {
  profile: { name: string; contact: string; summary: string; headline?: string; links?: Array<{ label: string; url: string }> };
  experience: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  education: Array<{ degree: string; school: string; year: string; descriptions?: string[] }>;
  skills: { featuredSkills: string[]; descriptions: string[] };
  projects: Array<{ name: string; date: string; descriptions: string[]; links?: Array<{ label: string; url: string }>; stack?: string }>;
  certifications: Array<{ name: string; issuer: string; year: string }>;
  internships: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  achievements: Array<{ title: string; description: string; year?: string }>;
  additionalSections?: ExportResumeData['additionalSections'];
}

// ============================================================================
// Density & Page Size Configurations
// ============================================================================

export function getDensityConfig(density: Density) {
  const configs: Record<Density, {
    baseFontSize: number;
    lineHeight: number;
    sectionSpacing: number;
    headerSpacing: number;
    margins: [number, number, number, number];
    headerFontSize: number;
    sectionHeaderFontSize: number;
    jobTitleFontSize: number;
    bulletFontSize: number;
  }> = {
    compact: {
      baseFontSize: 9,
      lineHeight: 1.2,
      sectionSpacing: 4,
      headerSpacing: 1,
      margins: [36, 36, 36, 36], // 0.5in
      headerFontSize: 19,
      sectionHeaderFontSize: 10.5,
      jobTitleFontSize: 9,
      bulletFontSize: 9,
    },
    balanced: {
      baseFontSize: 10,
      lineHeight: 1.05,
      sectionSpacing: 2,
      headerSpacing: 2,
      margins: [38, 38, 38, 38],
      headerFontSize: 20,
      sectionHeaderFontSize: 11.5,
      jobTitleFontSize: 10,
      bulletFontSize: 10,
    },
    spacious: {
      baseFontSize: 11,
      lineHeight: 1.35,
      sectionSpacing: 10,
      headerSpacing: 4,
      margins: [61, 61, 61, 61], // 0.85in
      headerFontSize: 22,
      sectionHeaderFontSize: 13,
      jobTitleFontSize: 11,
      bulletFontSize: 11,
    },
  };
  return configs[density];
}

// ============================================================================
// Template Style Definitions
// ============================================================================

function getTemplateStyles(templateId: TemplateId, densityConfig: ReturnType<typeof getDensityConfig>) {
  const baseStyles: Record<string, any> = {
    default: {
      font: 'Roboto',
      fontSize: densityConfig.baseFontSize,
      lineHeight: densityConfig.lineHeight,
    },
    header: {
      fontSize: densityConfig.headerFontSize,
      bold: true,
      margin: [0, 0, 0, densityConfig.headerSpacing],
    },
    subheader: {
      fontSize: densityConfig.baseFontSize - 1,
      color: '#666',
      margin: [0, 0, 0, densityConfig.headerSpacing * 2],
    },
    headline: {
      fontSize: densityConfig.baseFontSize + 1.5,
      color: '#444',
      margin: [0, 0, 0, densityConfig.headerSpacing / 2],
    },
    sectionHeader: {
      fontSize: densityConfig.sectionHeaderFontSize,
      bold: true,
      margin: [0, densityConfig.sectionSpacing, 0, densityConfig.sectionSpacing / 2],
      color: '#111',
      // Keep a section heading with the first content block so it never
      // strands alone at the bottom of a page (orphan heading).
      keepWithNext: true,
    },
    jobTitle: {
      fontSize: densityConfig.jobTitleFontSize,
      bold: true,
      margin: [0, 6, 0, 1],
      // Keep a role title with its date/first bullet so it never orphans.
      keepWithNext: true,
    },
    jobDate: {
      fontSize: densityConfig.baseFontSize - 1.5,
      color: '#666',
      margin: [0, 0, 0, 3],
    },
    bullet: {
      fontSize: densityConfig.bulletFontSize,
      lineHeight: densityConfig.lineHeight,
      margin: [18, 0, 0, 0],
      // Bullets flow naturally across pages. Chaining every bullet with
      // keepWithNext forces long entries to jump to a fresh page and can leave
      // a near-empty trailing page, so bullets are intentionally breakable.
    },
    bulletText: {
      fontSize: densityConfig.bulletFontSize,
      lineHeight: densityConfig.lineHeight,
      // Bullets flow naturally across pages; not chained with keepWithNext.
    },
  };

  // Template-specific style overrides
  switch (templateId) {
    case 'classic-ats':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#1a1a2e', alignment: 'center' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'center' as const, color: '#4a4a6a' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#1a1a2e', decoration: 'underline' as const, decorationColor: '#c0c0c0' },
        jobTitle: { ...baseStyles['jobTitle'], color: '#1a1a2e' },
        jobDate: { ...baseStyles['jobDate'], italics: true },
        thinRule: { color: '#c0c0c0', margin: [0, 4, 0, 4] },
      };

    case 'awesome-cv':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#2c3e50', alignment: 'left' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'left' as const, color: '#34495e' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#B45309', decoration: 'underline' as const, decorationColor: '#B45309', decorationStyle: 'solid' as const },
        jobTitle: { ...baseStyles['jobTitle'], color: '#2c3e50' },
        jobDate: { ...baseStyles['jobDate'], alignment: 'right' as const, italics: true },
        accentLine: { color: '#B45309', margin: [0, 2, 0, 8] },
      };

    case 'deedy-eng':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#1a1a1a', alignment: 'left' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'left' as const, color: '#555' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#1a1a1a', decoration: 'underline' as const, decorationColor: '#1a1a1a' },
        jobTitle: { ...baseStyles['jobTitle'], color: '#1a1a1a', fontSize: densityConfig.jobTitleFontSize + 0.5 },
        jobDate: { ...baseStyles['jobDate'], alignment: 'right' as const, color: '#555' },
        skillCategory: { fontSize: densityConfig.baseFontSize, bold: true, color: '#1a1a1a', margin: [0, 4, 0, 1] },
        skillList: { fontSize: densityConfig.baseFontSize, color: '#333', margin: [0, 0, 0, 3] },
      };

    case 'compact-fresher':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#2d3748', alignment: 'center' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'center' as const, color: '#4a5568' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#2d3748', decoration: 'underline' as const, decorationColor: '#B45309' },
        jobTitle: { ...baseStyles['jobTitle'], color: '#2d3748', fontSize: densityConfig.jobTitleFontSize },
        jobDate: { ...baseStyles['jobDate'], color: '#718096', italics: true, fontSize: densityConfig.baseFontSize - 2 },
        bullet: { ...baseStyles['bullet'], margin: [14, 0, 0, 0] },
      };

    case 'minimalist':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#111', alignment: 'left' as const, letterSpacing: 1 },
        subheader: { ...baseStyles['subheader'], alignment: 'left' as const, color: '#666', letterSpacing: 0.5 },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#111', margin: [0, densityConfig.sectionSpacing * 1.5, 0, densityConfig.sectionSpacing] },
        jobTitle: { ...baseStyles['jobTitle'], color: '#111' },
        jobDate: { ...baseStyles['jobDate'], color: '#888', italics: true },
        bullet: { ...baseStyles['bullet'], margin: [20, 2, 0, 2] },
      };

    case 'executive':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#0f0f23', alignment: 'center' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'center' as const, color: '#4a4a5a' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#0f0f23', decoration: 'underline' as const, decorationColor: '#b8860b', alignment: 'center' as const },
        jobTitle: { ...baseStyles['jobTitle'], color: '#0f0f23' },
        jobDate: { ...baseStyles['jobDate'], alignment: 'right' as const, color: '#6a6a7a', italics: true },
        divider: { color: '#b8860b', margin: [0, 6, 0, 10] },
      };

    case 'academic':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#1a1a2e', alignment: 'center' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'center' as const, color: '#4a4a6a' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#1a1a2e', decoration: 'underline' as const, decorationColor: '#16213e' },
        jobTitle: { ...baseStyles['jobTitle'], color: '#1a1a2e' },
        jobDate: { ...baseStyles['jobDate'], color: '#6a6a8a', italics: true },
        degree: { fontSize: densityConfig.baseFontSize, bold: true, color: '#1a1a2e', margin: [0, 2, 0, 0] },
        school: { fontSize: densityConfig.baseFontSize, color: '#333', margin: [0, 0, 0, 1] },
        gpa: { fontSize: densityConfig.baseFontSize - 1, color: '#666', italics: true },
      };

    case 'soft-accent':
      return {
        ...baseStyles,
        header: { ...baseStyles['header'], color: '#1e293b', alignment: 'left' as const },
        subheader: { ...baseStyles['subheader'], alignment: 'left' as const, color: '#475569' },
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#1e293b', decoration: 'underline' as const, decorationColor: '#64748b' },
        jobTitle: { ...baseStyles['jobTitle'], color: '#1e293b' },
        jobDate: { ...baseStyles['jobDate'], color: '#647489', italics: true },
        accentBand: { color: '#fff', fillColor: '#1e293b', margin: [0, 0, 0, densityConfig.headerSpacing] },
      };

    default:
      return baseStyles;
  }
}

// ============================================================================
// Template Content Builders
// ============================================================================

function buildHeader(context: TemplateContext, styles: ReturnType<typeof getTemplateStyles>) {
  const { data } = context;
  const content: any[] = [];

  // Template-specific header treatment
  switch (context.options.pageSize) {
    // All templates use the same header structure but styled differently
  }

  // Classic ATS: Centered header with thin rule
  // Awesome-CV: Left-aligned with accent line
  // Deedy: Left-aligned, no rule
  // Compact: Centered, compact
  // Minimalist: Left-aligned, generous space
  // Executive: Centered with gold divider
  // Academic: Centered
  // Soft Accent: Left with dark band

  // Build name
  content.push({ text: data.name, style: 'header' });

  // Build contact
  content.push({ text: data.contact, style: 'subheader' });

  // Template-specific accent element
  if (['classic-ats', 'awesome-cv', 'deedy-eng', 'compact-fresher', 'executive', 'academic'].includes(context.options.pageSize)) {
    // Will add template-specific accents in the main builder
  }

  return content;
}

function buildSectionHeader(title: string, styles: ReturnType<typeof getTemplateStyles>, templateId: TemplateId) {
  const content: any[] = [];
  content.push({ text: title.toUpperCase(), style: 'sectionHeader' });
  
  // Add template-specific decorative elements
  if (templateId === 'classic-ats' || templateId === 'awesome-cv' || templateId === 'deedy-eng' || 
      templateId === 'compact-fresher' || templateId === 'executive' || templateId === 'academic') {
    content.push({ 
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: 
        templateId === 'executive' ? '#b8860b' : 
        templateId === 'awesome-cv' ? '#B45309' : 
        templateId === 'deedy-eng' ? '#1a1a1a' : 
        templateId === 'compact-fresher' ? '#B45309' : 
        templateId === 'academic' ? '#16213e' : '#c0c0c0' 
      }] 
    });
  }
  
  return content;
}

function buildSummary(summary: string, styles: ReturnType<typeof getTemplateStyles>) {
  if (!summary?.trim()) return [];
  return [
    { text: summary.trim(), style: 'bulletText', margin: [0, 0, 0, 8] },
  ];
}

function buildExperience(experience: ExportResumeData['experience'], styles: ReturnType<typeof getTemplateStyles>, templateId: TemplateId) {
  if (!experience?.length) return [];
  
  const content: any[] = [];
  
  for (const job of experience) {
    const jobContent: any[] = [];
    
    // Job title and company — no dangling "@" when either side is empty.
    const titleParts = [job.title, job.company].filter(Boolean);
    const titleLine = titleParts.length ? titleParts.join(' @ ') : '';
    
    // Date range on the same line as the role/company (right column), never a
    // wasted extra line. No dangling en-dash when start/end are empty.
    const dateParts = [job.start, job.end].filter(Boolean);
    const dateRange = dateParts.length ? dateParts.join(' – ') : '';
    
    if (titleLine || dateRange) {
      const dateRight = templateId === 'awesome-cv' || templateId === 'deedy-eng' || templateId === 'executive';
      jobContent.push({
        columns: [
          { text: titleLine, style: 'jobTitle', width: dateRight ? '*' : undefined },
          ...(dateRange ? [{ text: dateRange, style: 'jobDate', alignment: 'right', width: dateRight ? 'auto' : undefined }] : []),
        ],
        columnGap: 6,
      });
    }
    
    // Bullets
    if (job.bullets?.length) {
      for (const bullet of job.bullets) {
        jobContent.push({
          ul: [{ text: bullet, style: 'bullet' }],
          style: 'bullet',
        });
      }
    }
    
    content.push({ stack: jobContent, margin: [0, 0, 0, 8] });
  }
  
  return content;
}

function buildEducation(education: ExportResumeData['education'], styles: ReturnType<typeof getTemplateStyles>, templateId: TemplateId) {
  if (!education?.length) return [];
  
  const content: any[] = [];
  
  for (const edu of education) {
    const eduContent: any[] = [];
    
    if (templateId === 'academic') {
      // Academic template: Degree first, then school
      if (edu.degree) {
        eduContent.push({ text: edu.degree, style: 'degree' });
      }
      if (edu.school) {
        eduContent.push({ text: edu.school, style: 'school' });
      }
      if (edu.year) {
        eduContent.push({ text: edu.year, style: 'jobDate' });
      }
      if (edu.descriptions?.length) {
        for (const desc of edu.descriptions) {
          eduContent.push({ text: `• ${desc}`, style: 'bullet' });
        }
      }
    } else {
      // Other templates: bold degree + right-aligned year on line 1, school on
      // line 2 (not mashed into one comma-separated run-on line).
      const degree = (edu.degree ?? '').trim().replace(/,\s*$/, '');
      const school = (edu.school ?? '').trim().replace(/,\s*$/, '');
      const year = (edu.year ?? '').trim();
      if (degree && year) {
        eduContent.push({
          columns: [
            { text: degree, bold: true, style: 'bulletText' },
            { text: year, alignment: 'right', style: 'bulletText' },
          ],
          columnGap: 6,
        });
      } else if (degree) {
        eduContent.push({ text: degree, bold: true, style: 'bulletText' });
      } else if (year) {
        eduContent.push({ text: year, alignment: 'right', style: 'bulletText' });
      }
      if (school) {
        eduContent.push({ text: school, style: 'bulletText' });
      }
      if (edu.descriptions?.length) {
        for (const desc of edu.descriptions) {
          eduContent.push({ text: `• ${desc}`, style: 'bullet', margin: [18, 0, 0, 1] });
        }
      }
    }
    
    content.push({ stack: eduContent, margin: [0, 0, 0, 6] });
  }
  
  return content;
}

function buildSkills(skills: ExportResumeData['skills'], styles: ReturnType<typeof getTemplateStyles>, templateId: TemplateId) {
  if (!skills?.length) return [];
  
  const content: any[] = [];
  
  const categories = skills.filter(skill => /^[\w &/+-]{2,40}:\s*\S/.test(skill));
  const others = skills.filter(skill => !categories.includes(skill));
  if (others.length) content.push({ text: others.join(', '), style: templateId === 'deedy-eng' ? 'skillList' : 'bulletText' });
  for (const category of categories) {
    const colon = category.indexOf(':');
    content.push({ text: [
      { text: category.slice(0, colon + 1), bold: true },
      { text: ` ${category.slice(colon + 1).trim()}` },
    ], style: 'bulletText' });
  }
  
  return content;
}

function buildProjects(projects: Array<{ name: string; date: string; descriptions: string[]; links?: Array<{ label: string; url: string }>; stack?: string }>, styles: ReturnType<typeof getTemplateStyles>) {
  if (!projects?.length) return [];
  
  const content: any[] = [];
  
  for (const project of projects) {
    const projectContent: any[] = [];
    const projectName = cleanProjectTitle(project.name || project.date || 'Project');
    const links = project.links ?? [];
    // Render the project title as a clickable link for every matching link,
    // preserving ALL of them (e.g. both Live App and GitHub on HeaderVane),
    // not just links[0].
    if (links.length) {
      for (const link of links) {
        projectContent.push({
          text: `${projectName} (${link.label})`,
          link: link.url,
          style: 'jobTitle',
        });
      }
    } else {
      projectContent.push({ text: projectName, style: 'jobTitle' });
    }
    if (project.date) {
      projectContent.push({ text: project.date, style: 'jobDate' });
    }
    if (project.stack) {
      projectContent.push({ text: `Stack: ${project.stack}`, style: 'jobDate' });
    }
    if (project.descriptions?.length) {
      for (const desc of project.descriptions) {
        projectContent.push({ text: `• ${desc}`, style: 'bullet' });
      }
    }
    content.push({ stack: projectContent, margin: [0, 0, 0, 8] });
  }
  
  return content;
}

function buildCertifications(certs: Array<{ name: string; issuer: string; year: string }>, styles: ReturnType<typeof getTemplateStyles>) {
  if (!certs?.length) return [];
  
  const content: any[] = [];
  for (const cert of certs) {
    const parts = [cert.name, cert.issuer, cert.year].filter(Boolean);
    content.push({ text: parts.join(' • '), style: 'bulletText' });
  }
  return content;
}

function buildInternships(internships: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>, styles: ReturnType<typeof getTemplateStyles>) {
  if (!internships?.length) return [];
  
  const content: any[] = [];
  for (const intern of internships) {
    const internContent: any[] = [];
    internContent.push({ text: `${intern.title} @ ${intern.company}`, style: 'jobTitle' });
    internContent.push({ text: `${intern.start} – ${intern.end}`, style: 'jobDate' });
    if (intern.bullets?.length) {
      for (const bullet of intern.bullets) {
        internContent.push({ text: `• ${bullet}`, style: 'bullet' });
      }
    }
    content.push({ stack: internContent, margin: [0, 0, 0, 8] });
  }
  return content;
}

function buildAchievements(achievements: Array<{ title: string; description: string; year?: string }>, styles: ReturnType<typeof getTemplateStyles>) {
  if (!achievements?.length) return [];
  
  const content: any[] = [];
  for (const ach of achievements) {
    const achContent: any[] = [];
    achContent.push({ text: ach.title, style: 'jobTitle' });
    if (ach.year) {
      achContent.push({ text: ach.year, style: 'jobDate' });
    }
    achContent.push({ text: ach.description, style: 'bulletText' });
    content.push({ stack: achContent, margin: [0, 0, 0, 6] });
  }
  return content;
}

// ============================================================================
// Template Definitions - Section Ordering
// ============================================================================

function getSectionOrder(templateId: TemplateId): string[] {
  switch (templateId) {
    case 'academic':
      // Education first for academic template
      return ['summary', 'education', 'experience', 'projects', 'skills', 'certifications', 'internships', 'achievements'];
    case 'compact-fresher':
      // Compact: Summary, Education, Experience, Projects, Skills
      return ['summary', 'education', 'experience', 'projects', 'skills', 'internships', 'achievements'];
    case 'executive':
      // Executive: Summary, Experience, Education, Skills, Projects
      return ['summary', 'experience', 'education', 'skills', 'projects', 'certifications', 'achievements'];
    default:
      // Classic, Awesome, Deedy, Minimalist, Soft Accent
      return ['summary', 'experience', 'education', 'skills', 'projects', 'certifications', 'internships', 'achievements'];
  }
}

/**
 * Render the contact string as pdfmake segments, turning any URL segment into
 * a clickable link annotation. Non-URL segments render as plain text.
 */
// Strip raw link-text debris from plain project titles (e.g. "Live App |
// [GitHub]", trailing "Live App", trailing "GitHub", bare "[GitHub]") so
// exported project titles never carry anchor debris.
export function cleanProjectTitle(title: string): string {
  return title
    .replace(/\s*Live\s*App\s*\|\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*\|?\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*Live\s*App\s*$/i, '')
    .replace(/\s*GitHub\s*$/i, '')
    .replace(/\s*\|\s*$/, '')
    .trim();
}

function renderContactSegments(contact: string, links: ParsedResumeSections['profile']['links']): any[] {
  const segments: any[] = [];
  const parts = contact.split(/\s*\|\s*/).filter(Boolean);
  const linkByUrl = new Map(links?.map(l => [normalizeContactKey(l.url), l]) ?? []);
  parts.forEach((part, i) => {
    const annotated = linkByUrl.get(normalizeContactKey(part));
    const url = annotated?.url ?? (/^(?:https?:\/\/|www\.)/i.test(part) ? (part.startsWith('www.') ? `https://${part}` : part) : undefined);
    const item: any = url
      ? { text: part, link: url, style: 'subheader' }
      : { text: part, style: 'subheader' };
    segments.push(item);
    if (i < parts.length - 1) segments.push({ text: ' | ', style: 'subheader' });
  });
  return segments.length ? segments : [{ text: contact, style: 'subheader' }];
}

// ============================================================================
// Main Template Builder
// ============================================================================

export function buildResumeDocDefinition(context: TemplateContext) {
  const { data, options } = context;
  const densityConfig = getDensityConfig(options.density);
  const templateId = (context.templateId ?? 'classic-ats') as TemplateId;
  const templateStyles = getTemplateStyles(templateId, densityConfig);
  
  // Usable content width (points) for the selected page size, used to size
  // full-width rules dynamically instead of hardcoding 515pt.
  const pageWidth = options.pageSize === 'LETTER' ? 612 : 595.28; // A4
  const contentWidth = pageWidth - densityConfig.margins[1] - densityConfig.margins[3];
  
  const content: any[] = [];
  const sectionOrder = getSectionOrder(templateId);
  
  // --- HEADER ---
  // Template-specific header rendering
  switch (templateId) {
    case 'classic-ats': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: Math.max(contentWidth, 100), y2: 0, lineWidth: 0.5, lineColor: '#c0c0c0' }], 
        margin: [0, 2, 0, 10] 
      });
      break;
    }
    case 'awesome-cv': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 120, y2: 0, lineWidth: 2, lineColor: '#B45309' }], 
        margin: [0, 2, 0, 12] 
      });
      break;
    }
    case 'deedy-eng': {
      content.push({ 
        columns: [
          { text: data.name, style: 'header', width: '*' },
          { text: data.contact, style: 'subheader', alignment: 'right', width: 'auto' },
        ], 
        columnGap: 20 
      });
      break;
    }
    case 'compact-fresher': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: Math.max(contentWidth, 100), y2: 0, lineWidth: 1, lineColor: '#B45309' }], 
        margin: [0, 1, 0, 8] 
      });
      break;
    }
    case 'minimalist': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ margin: [0, 8, 0, 4] }); // Generous whitespace
      break;
    }
    case 'executive': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 150, y1: 0, x2: 365, y2: 0, lineWidth: 1.5, lineColor: '#b8860b' }], 
        margin: [0, 4, 0, 14] 
      });
      break;
    }
    case 'academic': {
      content.push({ text: data.name, style: 'header' });
      if (data.headline) content.push({ text: data.headline, style: 'headline' });
       content.push({ text: renderContactSegments(data.contact, context.parsedSections?.profile.links), style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 100, y1: 0, x2: 415, y2: 0, lineWidth: 1, lineColor: '#16213e' }], 
        margin: [0, 2, 0, 10] 
      });
      break;
    }
    case 'soft-accent': {
      // Compact mode uses a tighter header band so a ~500-word 1-page resume
      // fits one page on both A4 and US Letter; no oversized purple block.
      const bandPadding = options.density === 'compact' ? [8, 6, 8, 6]
        : options.density === 'spacious' ? [12, 12, 12, 10]
        : [10, 10, 10, 8];
      const bandBottom = options.density === 'compact' ? 6
        : options.density === 'spacious' ? 14
        : 10;
      content.push({
        table: { widths: ['*'], body: [[{
          stack: [
            { text: data.name, style: 'header', color: '#fff' },
            ...(data.headline ? [{ text: data.headline, color: '#fff', style: 'headline' }] : []),
             { text: renderContactSegments(data.contact, context.parsedSections?.profile.links), color: '#fff', style: 'subheader' },
          ],
          fillColor: '#B45309',
          margin: bandPadding,
        }]] },
        layout: 'noBorders',
        margin: [0, 0, 0, bandBottom],
      });
      break;
    }
  }
  
  // --- SECTIONS ---
  for (const sectionKey of sectionOrder) {
    let sectionContent: any[] = [];
    
    switch (sectionKey) {
      case 'summary':
        if (data.summary?.trim()) {
          sectionContent = [
            { text: 'PROFESSIONAL SUMMARY', style: 'sectionHeader' },
            ...buildSummary(data.summary, templateStyles),
          ];
        }
        break;
        
      case 'experience':
        if (data.experience?.length) {
          sectionContent = [
            { text: 'EXPERIENCE', style: 'sectionHeader' },
            ...buildExperience(data.experience, templateStyles, templateId),
          ];
        }
        break;
        
      case 'education':
        if (data.education?.length) {
          sectionContent = [
            { text: 'EDUCATION', style: 'sectionHeader' },
            ...buildEducation(data.education, templateStyles, templateId),
          ];
        }
        break;
        
      case 'skills':
        if (data.skills?.length) {
          sectionContent = [
            { text: 'SKILLS', style: 'sectionHeader' },
            ...buildSkills(data.skills, templateStyles, templateId),
          ];
        }
        break;
        
      case 'projects':
        // Projects come from parsed sections if available
        const projects = (context.parsedSections?.projects || []) as Array<{ name: string; date: string; descriptions: string[] }>;
        if (projects?.length) {
          sectionContent = [
            { text: 'PROJECTS', style: 'sectionHeader' },
            ...buildProjects(projects, templateStyles),
          ];
        }
        break;
        
      case 'certifications':
        const certs = (context.parsedSections?.certifications || []) as Array<{ name: string; issuer: string; year: string }>;
        if (certs?.length) {
          sectionContent = [
            { text: 'CERTIFICATIONS', style: 'sectionHeader' },
            ...buildCertifications(certs, templateStyles),
          ];
        }
        break;
        
      case 'internships':
        const internships = (context.parsedSections?.internships || []) as Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
        if (internships?.length) {
          sectionContent = [
            { text: 'INTERNSHIPS', style: 'sectionHeader' },
            ...buildInternships(internships, templateStyles),
          ];
        }
        break;
        
      case 'achievements':
        const achievements = (context.parsedSections?.achievements || []) as Array<{ title: string; description: string; year?: string }>;
        if (achievements?.length) {
          sectionContent = [
            { text: 'ACHIEVEMENTS', style: 'sectionHeader' },
            ...buildAchievements(achievements, templateStyles),
          ];
        }
        break;
    }
    
    const isLastSection = sectionKey === sectionOrder[sectionOrder.length - 1];
    if (sectionContent.length > 0) {
      const [heading, firstEntry, ...rest] = sectionContent;
      // Keep the section heading with only the entry's title line (title + date
      // share one line) — never the whole multi-bullet entry. Bullets that
      // follow can break across pages naturally, so a long first entry no longer
      // forces an awkward page jump or leaves a near-empty trailing page.
      const firstStack = firstEntry?.stack as any[] | undefined;
      const titleOnly = firstStack ? firstStack.slice(0, 1) : firstEntry ? [firstEntry] : [];
      const flowItems = firstStack ? firstStack.slice(1) : [];
      // No bottom margin on the final section so a trailing spacer can never
      // create a blank last page.
      content.push({
        stack: [{ stack: [heading, ...titleOnly], unbreakable: true }, ...flowItems, ...rest],
        margin: [0, 0, isLastSection ? 0 : 4, 0],
      });
    }
  }
  
  // --- DOC DEFINITION ---
  for (const section of context.data.additionalSections ?? context.parsedSections?.additionalSections ?? []) {
    const [first, ...rest] = section.lines;
    if (!first) continue;
    content.push({ stack: [
      { stack: [{ text: section.heading, style: 'sectionHeader' }, { text: first, style: 'bulletText' }], unbreakable: true },
      ...rest.map(text => ({ text, style: 'bulletText', margin: [0, 0, 0, 3] })),
    ] });
  }
  return {
    pageSize: options.pageSize,
    pageMargins: densityConfig.margins,
    defaultStyle: { font: 'Roboto', fontSize: densityConfig.baseFontSize, lineHeight: densityConfig.lineHeight },
    content,
    styles: templateStyles,
  };
}

// ============================================================================
// Template Metadata for UI
// ============================================================================

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  audience: string;
  description?: string;
  bestFor: string;
  fontStyle: 'serif' | 'sans' | 'mono';
  dividerStyle: 'underline' | 'left-border' | 'rule' | 'pill';
  preview: {
    headerStyle: 'centered' | 'left' | 'band' | 'split';
    hasAccentLine: boolean;
    accentColor: string;
    dateAlignment: 'left' | 'right';
  };
}

export const TEMPLATE_META: TemplateMeta[] = [
  {
    id: 'classic-ats',
    name: 'Classic ATS',
    audience: 'Corporate, Banking, MBA, Non-Tech',
    bestFor: 'Universal ATS compatibility - safest for large company portals',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#c0c0c0', dateAlignment: 'left' },
  },
  {
    id: 'awesome-cv',
    name: 'Awesome-CV',
    audience: 'Tech & Freshers',
    bestFor: 'Modern tech roles - left header with indigo accent',
    fontStyle: 'sans',
    dividerStyle: 'left-border',
    preview: { headerStyle: 'left', hasAccentLine: true, accentColor: '#B45309', dateAlignment: 'right' },
  },
  {
    id: 'deedy-eng',
    name: 'Deedy Engineering',
    audience: 'Engineering, Technical Roles',
    bestFor: 'Software engineering - split name/contact header, tight hierarchy',
    fontStyle: 'mono',
    dividerStyle: 'pill',
    preview: { headerStyle: 'split', hasAccentLine: false, accentColor: '#1a1a1a', dateAlignment: 'right' },
  },
  {
    id: 'compact-fresher',
    name: 'Compact 1-Page',
    audience: 'College Students & Freshers',
    bestFor: 'One-page student resumes - tight spacing, fits everything',
    fontStyle: 'sans',
    dividerStyle: 'rule',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#B45309', dateAlignment: 'left' },
  },
  {
    id: 'minimalist',
    name: 'Minimalist Clean',
    audience: 'Modern, Design, Creative',
    bestFor: 'Creative & design roles - zero clutter, generous whitespace',
    fontStyle: 'sans',
    dividerStyle: 'rule',
    preview: { headerStyle: 'left', hasAccentLine: false, accentColor: '#111', dateAlignment: 'left' },
  },
  {
    id: 'executive',
    name: 'Executive Formal',
    audience: 'Senior, Management, Law, Consulting',
    bestFor: 'Leadership & consulting - refined centered header, gold divider',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#b8860b', dateAlignment: 'right' },
  },
  {
    id: 'academic',
    name: 'Academic & Research',
    audience: 'BA/MA/M.Tech/PhD, Scholarships',
    bestFor: 'Research & academia - education-first ordering, formal styling',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#16213e', dateAlignment: 'left' },
  },
  {
    id: 'soft-accent',
    name: 'Soft Accent Pro',
    audience: 'Professional, Cross-Industry',
    bestFor: 'Cross-industry professional - warm copper header band',
    fontStyle: 'sans',
    dividerStyle: 'pill',
    preview: { headerStyle: 'band', hasAccentLine: true, accentColor: '#B45309', dateAlignment: 'left' },
  },
];

// ============================================================================
// Helper: Parse full resume text into structured sections for templates
// ============================================================================

// Contact-link detection (kept local to this module so template building stays
// self-contained; mirrors the patterns used by the ATS scorer).
const EMAIL_RE = /\S+@\S+\.\S+/;
// Phone: mirrors resumeParser's PHONE_REGEX, including space-separated Indian
// groups such as "+91 96308 77082" which are preserved as-is.
const PHONE_RE = /(?:\+?91[\s-]?)?(?:\d{3}[\s-]?\d{3}[\s-]?\d{4}|\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}|\d{10}|\d[\d\s-]{8,}\d)/;
const LINKEDIN_RE = /linkedin\.com\/in\/[\w-]+/i;
// Genuine portfolio/personal-website URLs only (http(s):// or www. prefixed,
// excluding linkedin.com and github.com profile URLs, or explicit portfolio
// domains). Does NOT match bare dotted tokens/abbreviations or email domains.
const PORTFOLIO_RE =
  /(?:https?:\/\/|www\.)(?!linkedin\.com|github\.com)[\w.-]+\.[a-z]{2,}(?:\/[^\s]*)?|\b(?:github\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|behance\.net|dribbble\.com)\b/i;

/**
 * Normalize a contact URL/token for dedup: strip protocol, mailto:/tel:, www.,
 * and trailing slashes, then lowercase. So "HTTPS://LinkedIn.com/In/Ravi/",
 * "https://linkedin.com/in/ravi" and "linkedin.com/in/ravi" all collapse to one
 * key and never repeat in profile.contact.
 */
function normalizeContactKey(u: string): string {
  let s = u.trim().toLowerCase();
  s = s.replace(/^(https?:\/\/|mailto:|tel:)/, '');
  s = s.replace(/^www\./, '');
  s = s.replace(/\/$/, '');
  return s;
}

/**
 * True when `u` is a genuine header contact link (LinkedIn profile, GitHub
 * profile, mailto/tel, or a portfolio domain). Generic https:// project/demo
 * and repo URLs are excluded so body/project link annotations never leak into
 * profile.contact.
 */
function isContactUrl(u: string): boolean {
  const s = normalizeContactKey(u);
  if (LINKEDIN_RE.test(s)) return true;
  // GitHub profile only: a single username path segment, never a repo link.
  if (/^github\.com\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(s)) return true;
  if (PORTFOLIO_RE.test(s)) return true;
  return false;
}

/** True when a header contact token is contact info (email/phone/URL). */
function isContactToken(t: string): boolean {
  return EMAIL_RE.test(t) || PHONE_RE.test(t) || isContactUrl(t);
}

export function parseResumeForTemplates(text: string, pdfItems?: PdfTextItem[], links: string[] = []): ParsedResumeSections {
  const parsed = parseResume(text, pdfItems);
  // Project slugs (from the Projects section) so project URLs are never treated
  // as header contact, even when hosted on a portfolio domain
  // (vercel.app, netlify.app, github.io, ...).
  const projectSlugs = parsed.projects.map(proj =>
    proj.name.split(/[–—|([]/)[0]!.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase(),
  ).filter(slug => slug.length > 3);
  /** True when `url` belongs to a project entry and must stay out of contact. */
  function isProjectUrl(url: string): boolean {
    const compactUrl = url.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    return projectSlugs.some(slug => compactUrl.includes(slug));
  }
  // Header contact lines (profile section, minus the name).
  const headerLines = parsed.sections.find(section => section.name === 'profile')?.lines
    .map(line => line.items.map(item => item.text).join(' '))
    .filter(line => line.trim() && line.trim() !== parsed.profile.name) ?? [];
  
  // Collect contact-ish items: header contact tokens + contact-only link
  // annotations. Body/project URLs are deliberately excluded from contact.
  const contactItems: string[] = [];
  for (const line of headerLines) {
    for (const token of line.split(/[|]/)) {
      const t = token.trim();
      if (t && isContactToken(t) && !isProjectUrl(t)) contactItems.push(t);
    }
  }
  // Split link annotations into contact URLs (header) and project URLs (body).
  const contactUrls: string[] = [];
  const projectUrls: string[] = [];
  for (const link of links) {
    if (isProjectUrl(link)) projectUrls.push(link);
    else if (isContactUrl(link)) contactUrls.push(link);
    else projectUrls.push(link);
  }
  for (const link of contactUrls) contactItems.push(link);
  
  // Deduplicate by normalized key so GitHub/LinkedIn never repeat whether they
  // arrive as plain text or as a link annotation, with or without https://.
  const seen = new Set<string>();
  const contact: string[] = [];
  for (const item of contactItems) {
    const key = normalizeContactKey(item);
    if (!seen.has(key)) {
      seen.add(key);
      contact.push(item);
    }
  }
  
  // Always include location alongside email/phone/URLs in the contact line
  // (not only when other contacts are empty).
  const contactParts = [...contact];
  if (parsed.profile.location && !contactParts.includes(parsed.profile.location)) {
    contactParts.push(parsed.profile.location);
  }
  const contactStr = contactParts.join(' | ') ||
    [parsed.profile.email, parsed.profile.phone, parsed.profile.location, parsed.profile.url]
      .filter(Boolean).join(' | ');
  
  // Profile contact links (LinkedIn / GitHub / Portfolio) for clickable header.
  const profileLinks: Array<{ label: string; url: string }> = contactUrls.map(url => ({ label: linkLabel(url), url }));

  // Derive a friendly label from a URL: platform name for known hosts, else
  // "Live App" / "Portfolio".
  function linkLabel(url: string): string {
    const u = url.toLowerCase();
    if (u.includes('linkedin.com')) return 'LinkedIn';
    if (u.includes('github.com')) return 'GitHub';
    if (u.includes('vercel.app') || u.includes('netlify.app') || u.includes('pages.dev') || u.includes('workers.dev') || u.includes('herokuapp.com')) return 'Live App';
    return 'Portfolio';
  }
  
  // Match a URL only when its slug identifies the project. Positional cycling
  // invents associations (e.g. assigning an unrelated article to a project).
  // Preserve ALL matching links per project (e.g. both Live App and GitHub on
  // HeaderVane), not just links[0] from .find().
  const projectsWithLinks = parsed.projects.map(proj => {
    const slug = proj.name.split(/[–—|([]/)[0]!.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
    const projLinks = slug.length > 3
      ? projectUrls
          .filter(link => link.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase().includes(slug))
          .map(link => ({ label: linkLabel(link), url: link }))
      : undefined;
    return {
      name: proj.name, date: proj.date, descriptions: proj.descriptions,
      links: projLinks?.length ? projLinks : undefined,
      ...(proj.stack ? { stack: proj.stack } : {}),
    };
  });

  return {
    profile: {
      name: parsed.profile.name || 'Your Name',
      contact: contactStr || '',
      summary: parsed.profile.summary || '',
      ...(parsed.profile.headline ? { headline: parsed.profile.headline } : {}),
      links: profileLinks.length ? profileLinks : undefined,
    },
    experience: parsed.workExperience.map(exp => {
      const [start = '', end = ''] = exp.date.trim().split(/\s+to\s+|\s*[–—]\s*|\s+-\s+|(?<=\d{4})\s*-\s*(?=\d{4}|[a-z])/i, 2);
      return { title: exp.jobTitle, company: exp.company, start, end, bullets: exp.descriptions };
    }),
    education: parsed.education.map(edu => ({
      degree: edu.degree,
      school: edu.school,
      year: edu.date,
      descriptions: edu.descriptions,
    })),
    skills: {
      featuredSkills: parsed.skills.featuredSkills,
      descriptions: parsed.skills.descriptions,
    },
    projects: projectsWithLinks,
    certifications: [],
    internships: [],
    achievements: [],
    additionalSections: getAdditionalSections(parsed),
  };
}
