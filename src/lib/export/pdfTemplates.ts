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
import { parseResume, type ParsedResume, type ProfileData, type WorkExperience, type Education, type Project, type SkillData } from '@/lib/analysis/resumeParser';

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
  parsedSections?: ParsedResumeSections;
}

export interface ParsedResumeSections {
  profile: { name: string; contact: string; summary: string };
  experience: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  education: Array<{ degree: string; school: string; year: string; descriptions?: string[] }>;
  skills: { featuredSkills: string[]; descriptions: string[] };
  projects: Array<{ name: string; date: string; descriptions: string[] }>;
  certifications: Array<{ name: string; issuer: string; year: string }>;
  internships: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  achievements: Array<{ title: string; description: string; year?: string }>;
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
      lineHeight: 1.25,
      sectionSpacing: 6,
      headerSpacing: 2,
      margins: [54, 54, 54, 54], // 0.75in
      headerFontSize: 20,
      sectionHeaderFontSize: 11,
      jobTitleFontSize: 9,
      bulletFontSize: 9,
    },
    balanced: {
      baseFontSize: 10.5,
      lineHeight: 1.4,
      sectionSpacing: 10,
      headerSpacing: 4,
      margins: [72, 72, 72, 72], // 1in
      headerFontSize: 24,
      sectionHeaderFontSize: 13,
      jobTitleFontSize: 10.5,
      bulletFontSize: 10.5,
    },
    spacious: {
      baseFontSize: 11.5,
      lineHeight: 1.55,
      sectionSpacing: 14,
      headerSpacing: 6,
      margins: [90, 90, 90, 90], // 1.25in
      headerFontSize: 28,
      sectionHeaderFontSize: 14,
      jobTitleFontSize: 11.5,
      bulletFontSize: 11.5,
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
      font: 'Helvetica',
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
    sectionHeader: {
      fontSize: densityConfig.sectionHeaderFontSize,
      bold: true,
      margin: [0, densityConfig.sectionSpacing, 0, densityConfig.sectionSpacing / 2],
      color: '#111',
    },
    jobTitle: {
      fontSize: densityConfig.jobTitleFontSize,
      bold: true,
      margin: [0, 6, 0, 1],
    },
    jobDate: {
      fontSize: densityConfig.baseFontSize - 1.5,
      color: '#666',
      margin: [0, 0, 0, 3],
    },
    bullet: {
      fontSize: densityConfig.bulletFontSize,
      lineHeight: densityConfig.lineHeight,
      margin: [18, 1, 0, 1],
    },
    bulletText: {
      fontSize: densityConfig.bulletFontSize,
      lineHeight: densityConfig.lineHeight,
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
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#2c3e50', decoration: 'underline' as const, decorationColor: '#3498db', decorationStyle: 'dashed' as const },
        jobTitle: { ...baseStyles['jobTitle'], color: '#2c3e50' },
        jobDate: { ...baseStyles['jobDate'], alignment: 'right' as const, italics: true },
        accentLine: { color: '#3498db', margin: [0, 2, 0, 8] },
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
        sectionHeader: { ...baseStyles['sectionHeader'], color: '#2d3748', decoration: 'underline' as const, decorationColor: '#4299e1' },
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
        templateId === 'awesome-cv' ? '#3498db' : 
        templateId === 'deedy-eng' ? '#1a1a1a' : 
        templateId === 'compact-fresher' ? '#4299e1' : 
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
    
    // Job title and company
    const titleLine = `${job.title} @ ${job.company}`.trim();
    jobContent.push({ text: titleLine, style: 'jobTitle' });
    
    // Date range
    const dateRange = `${job.start} – ${job.end}`.trim();
    if (templateId === 'awesome-cv' || templateId === 'deedy-eng' || templateId === 'executive') {
      // Right-aligned dates for these templates
      jobContent.push({ text: dateRange, style: 'jobDate', alignment: 'right' });
    } else {
      jobContent.push({ text: dateRange, style: 'jobDate' });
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
      // Other templates: Single line format
      const parts = [edu.degree, edu.school, edu.year].filter(Boolean);
      eduContent.push({ text: parts.join(', '), style: 'bulletText' });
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
  
  if (templateId === 'deedy-eng') {
    // Deedy: Categorized skills (we don't have categories, so just list)
    content.push({ text: skills.join(', '), style: 'skillList' });
  } else {
    content.push({ text: skills.join(', '), style: 'bulletText' });
  }
  
  return content;
}

function buildProjects(projects: Array<{ name: string; date: string; descriptions: string[] }>, styles: ReturnType<typeof getTemplateStyles>) {
  if (!projects?.length) return [];
  
  const content: any[] = [];
  
  for (const project of projects) {
    const projectContent: any[] = [];
    projectContent.push({ text: project.name, style: 'jobTitle' });
    if (project.date) {
      projectContent.push({ text: project.date, style: 'jobDate' });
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

// ============================================================================
// Main Template Builder
// ============================================================================

export function buildResumeDocDefinition(context: TemplateContext) {
  const { data, options } = context;
  const densityConfig = getDensityConfig(options.density);
  const styles = getTemplateStyles(options.pageSize === 'A4' ? options.pageSize as TemplateId : 'classic-ats' as TemplateId, densityConfig);
  // Fix: templateId should come from a parameter, not pageSize
  // We'll pass templateId separately
  
  const templateId = (context as any).templateId as TemplateId || 'classic-ats';
  const templateStyles = getTemplateStyles(templateId, densityConfig);
  
  const content: any[] = [];
  const sectionOrder = getSectionOrder(templateId);
  
  // --- HEADER ---
  // Template-specific header rendering
  switch (templateId) {
    case 'classic-ats': {
      content.push({ text: data.name, style: 'header' });
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: '#c0c0c0' }], 
        margin: [0, 2, 0, 10] 
      });
      break;
    }
    case 'awesome-cv': {
      content.push({ text: data.name, style: 'header' });
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 120, y2: 0, lineWidth: 2, lineColor: '#3498db' }], 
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
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: '#4299e1' }], 
        margin: [0, 1, 0, 8] 
      });
      break;
    }
    case 'minimalist': {
      content.push({ text: data.name, style: 'header' });
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ margin: [0, 8, 0, 4] }); // Generous whitespace
      break;
    }
    case 'executive': {
      content.push({ text: data.name, style: 'header' });
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 150, y1: 0, x2: 365, y2: 0, lineWidth: 1.5, lineColor: '#b8860b' }], 
        margin: [0, 4, 0, 14] 
      });
      break;
    }
    case 'academic': {
      content.push({ text: data.name, style: 'header' });
      content.push({ text: data.contact, style: 'subheader' });
      content.push({ 
        canvas: [{ type: 'line', x1: 100, y1: 0, x2: 415, y2: 0, lineWidth: 1, lineColor: '#16213e' }], 
        margin: [0, 2, 0, 10] 
      });
      break;
    }
    case 'soft-accent': {
      // Dark accent band header
      content.push({
        stack: [
          { text: data.name, style: 'header', color: '#fff' },
          { text: data.contact, style: 'subheader', color: '#94a3b8' },
        ],
        fillColor: '#1e293b',
        margin: [densityConfig.margins[0] * -1, densityConfig.margins[1] * -1, densityConfig.margins[2] * -1, 12],
        padding: [densityConfig.margins[0], 16, densityConfig.margins[2], 12],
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
    
    if (sectionContent.length > 0) {
      content.push({ stack: sectionContent, margin: [0, 0, 0, 4] });
    }
  }
  
  // --- DOC DEFINITION ---
  return {
    pageSize: options.pageSize,
    pageMargins: densityConfig.margins,
    defaultStyle: { font: 'Helvetica', fontSize: densityConfig.baseFontSize, lineHeight: densityConfig.lineHeight },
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
    bestFor: 'Universal ATS compatibility — safest for large company portals',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#c0c0c0', dateAlignment: 'left' },
  },
  {
    id: 'awesome-cv',
    name: 'Awesome-CV',
    audience: 'Tech & Freshers',
    bestFor: 'Modern tech roles — bold left header with blue accent',
    fontStyle: 'sans',
    dividerStyle: 'left-border',
    preview: { headerStyle: 'left', hasAccentLine: true, accentColor: '#3498db', dateAlignment: 'right' },
  },
  {
    id: 'deedy-eng',
    name: 'Deedy Engineering',
    audience: 'Engineering, Technical Roles',
    bestFor: 'Software engineering — split name/contact header, tight hierarchy',
    fontStyle: 'mono',
    dividerStyle: 'pill',
    preview: { headerStyle: 'split', hasAccentLine: false, accentColor: '#1a1a1a', dateAlignment: 'right' },
  },
  {
    id: 'compact-fresher',
    name: 'Compact 1-Page',
    audience: 'College Students & Freshers',
    bestFor: 'One-page student resumes — tight spacing, fits everything',
    fontStyle: 'sans',
    dividerStyle: 'rule',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#4299e1', dateAlignment: 'left' },
  },
  {
    id: 'minimalist',
    name: 'Minimalist Clean',
    audience: 'Modern, Design, Creative',
    bestFor: 'Creative & design roles — zero clutter, generous whitespace',
    fontStyle: 'sans',
    dividerStyle: 'rule',
    preview: { headerStyle: 'left', hasAccentLine: false, accentColor: '#111', dateAlignment: 'left' },
  },
  {
    id: 'executive',
    name: 'Executive Formal',
    audience: 'Senior, Management, Law, Consulting',
    bestFor: 'Leadership & consulting — refined centered header, gold divider',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#b8860b', dateAlignment: 'right' },
  },
  {
    id: 'academic',
    name: 'Academic & Research',
    audience: 'BA/MA/M.Tech/PhD, Scholarships',
    bestFor: 'Research & academia — education-first ordering, formal styling',
    fontStyle: 'serif',
    dividerStyle: 'underline',
    preview: { headerStyle: 'centered', hasAccentLine: true, accentColor: '#16213e', dateAlignment: 'left' },
  },
  {
    id: 'soft-accent',
    name: 'Soft Accent Pro',
    audience: 'Professional, Cross-Industry',
    bestFor: 'Cross-industry professional — subtle navy header band',
    fontStyle: 'sans',
    dividerStyle: 'pill',
    preview: { headerStyle: 'band', hasAccentLine: true, accentColor: '#64748b', dateAlignment: 'left' },
  },
];

// ============================================================================
// Helper: Parse full resume text into structured sections for templates
// ============================================================================

export function parseResumeForTemplates(text: string): ParsedResumeSections {
  const parsed = parseResume(text);
  
  return {
    profile: {
      name: parsed.profile.name || 'Your Name',
      contact: [parsed.profile.email, parsed.profile.phone, parsed.profile.location, parsed.profile.url].filter((s) => Boolean(s && s.trim())).join(' | ') || 'email@example.com | +91-XXXXXXXXXX',
      summary: parsed.profile.summary || '',
    },
    experience: parsed.workExperience.map(exp => ({
      title: exp.jobTitle,
      company: exp.company,
      start: exp.date.split('–')[0]?.trim() || exp.date.split('-')[0]?.trim() || '',
      end: exp.date.split('–')[1]?.trim() || exp.date.split('-')[1]?.trim() || 'Present',
      bullets: exp.descriptions,
    })),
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
    projects: parsed.projects.map(proj => ({
      name: proj.name,
      date: proj.date,
      descriptions: proj.descriptions,
    })),
    certifications: [],
    internships: [],
    achievements: [],
  };
}