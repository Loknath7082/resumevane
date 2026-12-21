/**
 * Text Exporters - Markdown & JSON
 * 
 * Pure TypeScript exporters for structured resume data.
 * No external dependencies, runs entirely in browser.
 */

import type { ExportResumeData } from '../../types';
import type { ParsedResumeSections } from './pdfTemplates';

/**
 * Export resume as clean structured Markdown
 */
export function exportToMarkdown(data: ExportResumeData, parsedSections?: ParsedResumeSections): string {
  const lines: string[] = [];
  
  // Header
  lines.push(`# ${data.name}`);
  lines.push('');
  lines.push(data.contact);
  lines.push('');
  
  // Summary
  if (data.summary?.trim()) {
    lines.push('## Professional Summary');
    lines.push('');
    lines.push(data.summary.trim());
    lines.push('');
  }
  
  // Experience
  if (data.experience?.length) {
    lines.push('## Experience');
    lines.push('');
    
    for (const job of data.experience) {
      const titleLine = `${job.title} @ ${job.company}`.trim();
      const dateLine = `${job.start} – ${job.end}`.trim();
      
      lines.push(`### ${titleLine}`);
      lines.push(`*${dateLine}*`);
      lines.push('');
      
      if (job.bullets?.length) {
        for (const bullet of job.bullets) {
          lines.push(`- ${bullet}`);
        }
        lines.push('');
      }
    }
  }
  
  // Education
  if (data.education?.length) {
    lines.push('## Education');
    lines.push('');
    
    for (const edu of data.education) {
      const parts = [edu.degree, edu.school, edu.year].filter(Boolean);
      lines.push(`- **${parts.join(', ')}**`);
      
      if (edu.descriptions?.length) {
        for (const desc of edu.descriptions) {
          lines.push(`  - ${desc}`);
        }
      }
    }
    lines.push('');
  }
  
  // Skills
  if (data.skills?.length) {
    lines.push('## Skills');
    lines.push('');
    lines.push(data.skills.join(', '));
    lines.push('');
  }
  
  // Projects (from parsed sections if available)
  const projects = parsedSections?.projects;
  if (projects?.length) {
    lines.push('## Projects');
    lines.push('');
    
    for (const proj of projects) {
      const projectName = proj.name || proj.date || 'Project';
      lines.push(`### ${projectName}`);
      if (proj.date && proj.date !== proj.name) lines.push(`*${proj.date}*`);
      lines.push('');
      
      if (proj.descriptions?.length) {
        for (const desc of proj.descriptions) {
          lines.push(`- ${desc}`);
        }
        lines.push('');
      }
    }
  }
  
  // Certifications
  const certs = parsedSections?.certifications;
  if (certs?.length) {
    lines.push('## Certifications');
    lines.push('');
    
    for (const cert of certs) {
      const parts = [cert.name, cert.issuer, cert.year].filter(Boolean);
      lines.push(`- ${parts.join(' • ')}`);
    }
    lines.push('');
  }
  
  // Internships
  const internships = parsedSections?.internships;
  if (internships?.length) {
    lines.push('## Internships');
    lines.push('');
    
    for (const intern of internships) {
      const titleLine = `${intern.title} @ ${intern.company}`.trim();
      const dateLine = `${intern.start} – ${intern.end}`.trim();
      
      lines.push(`### ${titleLine}`);
      lines.push(`*${dateLine}*`);
      lines.push('');
      
      if (intern.bullets?.length) {
        for (const bullet of intern.bullets) {
          lines.push(`- ${bullet}`);
        }
        lines.push('');
      }
    }
  }
  
  // Achievements
  const achievements = parsedSections?.achievements;
  if (achievements?.length) {
    lines.push('## Achievements');
    lines.push('');
    
    for (const ach of achievements) {
      lines.push(`### ${ach.title}`);
      if (ach.year) lines.push(`*${ach.year}*`);
      lines.push('');
      lines.push(ach.description);
      lines.push('');
    }
  }
  
  return lines.join('\n').trim() + '\n';
}

/**
 * Export resume as structured JSON
 */
export function exportToJSON(data: ExportResumeData, parsedSections?: ParsedResumeSections): string {
  const output: Record<string, any> = {
    profile: {
      name: data.name,
      contact: data.contact,
      summary: data.summary || '',
    },
    experience: data.experience || [],
    education: data.education || [],
    skills: data.skills || [],
  };
  
  // Add parsed sections if available
  if (parsedSections) {
    if (parsedSections['projects']?.length) {
      output['projects'] = parsedSections['projects'];
    }
    if (parsedSections['certifications']?.length) {
      output['certifications'] = parsedSections['certifications'];
    }
    if (parsedSections['internships']?.length) {
      output['internships'] = parsedSections['internships'];
    }
    if (parsedSections['achievements']?.length) {
      output['achievements'] = parsedSections['achievements'];
    }
    if (parsedSections['skills']?.featuredSkills?.length || parsedSections['skills']?.descriptions?.length) {
      output['skillsDetailed'] = parsedSections['skills'];
    }
  }
  
  // Add metadata
  output['_meta'] = {
    exportedAt: new Date().toISOString(),
    source: 'ResumeVane',
    version: '1.0',
  };
  
  return JSON.stringify(output, null, 2);
}

/**
 * Generate filename for export
 */
export function generateExportFilename(role: string, ext: 'md' | 'json'): string {
  const sanitizedRole = role.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'Resume';
  const date = new Date().toISOString().split('T')[0];
  return `ResumeVane_${sanitizedRole}_${date}.${ext}`;
}