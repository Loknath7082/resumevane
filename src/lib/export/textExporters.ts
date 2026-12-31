/**
 * Text Exporters - Markdown & JSON
 * 
 * Pure TypeScript exporters for structured resume data.
 * No external dependencies, runs entirely in browser.
 */

import type { ExportResumeData } from '../../types';
import type { ParsedResumeSections } from './pdfTemplates';
import { generateCandidateFilename } from '../utils/filename';

function cleanProjectTitle(title: string): string {
  return title
    .replace(/\s*Live\s*App\s*\|\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*\|?\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*Live\s*App\s*$/i, '')
    .replace(/\s*GitHub\s*$/i, '')
    .replace(/\s*\|\s*$/, '')
    .trim();
}

/**
 * Export resume as clean structured Markdown
 */
export function exportToMarkdown(data: ExportResumeData, parsedSections?: ParsedResumeSections): string {
  const lines: string[] = [];
  
  // Header
  lines.push(`# ${data.name}`);
  if (data.headline) { lines.push(data.headline); lines.push(''); }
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
      const titleParts = [job.title, job.company].filter(Boolean);
      const titleLine = titleParts.length ? titleParts.join(' @ ') : '';
      const dateParts = [job.start, job.end].filter(Boolean);
      const dateLine = dateParts.length ? dateParts.join(' – ') : '';
      
      if (titleLine) lines.push(`### ${titleLine}`);
      if (dateLine) lines.push(`*${dateLine}*`);
      if (titleLine || dateLine) lines.push('');
      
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
      const parts = [edu.degree, edu.school, edu.year].map(part => part?.trim().replace(/,\s*$/, '')).filter(Boolean);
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
    const categories = data.skills.filter(skill => /^[\w &/+-]{2,40}:\s*\S/.test(skill));
    const others = data.skills.filter(skill => !categories.includes(skill));
    if (others.length) lines.push(others.join(', '));
    for (const skill of categories) {
      const colon = skill.indexOf(':');
      lines.push(`**${skill.slice(0, colon + 1)}** ${skill.slice(colon + 1).trim()}`);
    }
    lines.push('');
  }
  
  // Projects (from parsed sections if available)
  const projects = parsedSections?.projects;
  if (projects?.length) {
    lines.push('## Projects');
    lines.push('');
    
    for (const proj of projects) {
      const projectName = cleanProjectTitle(proj.name || proj.date || 'Project');
      const links = proj.links ?? [];
      // Render every matching link (e.g. both Live App and GitHub).
      links.forEach(link => {
        lines.push(`### [${projectName} (${link.label})](${link.url})`);
      });
      if (!links.length) lines.push(`### ${projectName}`);
      if (proj.date && proj.date !== proj.name) lines.push(`*${proj.date}*`);
      if (proj.stack) lines.push(`*Stack: ${proj.stack}*`);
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
      const titleParts = [intern.title, intern.company].filter(Boolean);
      const titleLine = titleParts.length ? titleParts.join(' @ ') : '';
      const dateParts = [intern.start, intern.end].filter(Boolean);
      const dateLine = dateParts.length ? dateParts.join(' – ') : '';
      
      if (titleLine) lines.push(`### ${titleLine}`);
      if (dateLine) lines.push(`*${dateLine}*`);
      if (titleLine || dateLine) lines.push('');
      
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
  
  for (const section of data.additionalSections ?? parsedSections?.additionalSections ?? []) {
    lines.push(`## ${section.heading}`, '', ...section.lines, '');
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
      output['projects'] = parsedSections['projects'].map(project => ({
        ...project, name: cleanProjectTitle(project.name),
      }));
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
  const additionalSections = data.additionalSections ?? parsedSections?.additionalSections;
  if (additionalSections?.length) output['additionalSections'] = additionalSections;
  output['_meta'] = {
    exportedAt: new Date().toISOString(),
    source: 'ResumeVane',
    version: '1.0',
  };
  
  return JSON.stringify(output, null, 2);
}


