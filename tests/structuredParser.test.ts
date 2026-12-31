import { describe, expect, it } from 'vitest';
import { formatSkillsForExport, parseResume, type PdfTextItem } from '../src/lib/analysis/resumeParser';

// Representative excerpts based on the audit cases; contacts use example.org.
const loknath = `Loknath Patel
Full-Stack & Automation Engineer | India (Remote)
[loknath@example.org] | [7724072662]
SUMMARY
Engineer building full-stack applications and automation tools.
EXPERIENCE
Full-Stack Engineer | Remote Jan 2024 – Present
Key Responsibilities:
- Built automation tools for internal workflows.
PROJECTS
Resume Analysis Platform
Stack: React, TypeScript, Node.js
- Built resume analysis workflows.
Automation Dashboard
Tech Stack: Python, FastAPI
- Automated reporting for operations.
Portfolio Website
Technologies: Astro, Tailwind CSS
- Built an accessible portfolio.`;

const prashant = `Prashant Kumar
Bhopal
prashant@example.org
OBJECTIVE
Seeking a software engineering role.
EDUCATION
School of Information & Technology, RGPV (2022–2026)
B.Tech in Computer Science and Engineering (CSE-AIML)
PROJECT
MINOR :
Student Management System
- Built student records management.
MAJOR :
Student Guidance Platform
- Developed personalized career recommendations.
Skills Summary
Python, SQL, Java`;

const neelesh = `Neelesh Kumar
Sector 63 Chhijarshi Noida
Noida - 201301
[neelesh@example.org] | [7724072662]
EXPERIENCE
Granth Bag (1 YEAR)
Role: Operations Executive
Key Responsibilities:
- Managed inventory and daily dispatch.
Techvision (6 Month)
Role: Customer Support Associate
- Maintained customer records.
EDUCATION
10th Standard – Completed in 2019
SKILLS
Basic Excel (data entry, formatting, simple formulas), Communication
Office: Basic Excel (data entry, formatting, simple formulas), Word`;

function positional(text: string): PdfTextItem[] {
  return text.split('\n').map((text, index) => ({
    text, x: 40, y: 800 - index * 14, width: text.length * 5, height: 10,
    fontName: 'Arial', isBold: /^[A-Z :]+$/.test(text), page: 1,
  }));
}

describe.each(['plain', 'positional'] as const)('Bucket 2: %s input', mode => {
  const parse = (text: string) => parseResume(text, mode === 'positional' ? positional(text) : undefined);

  it('preserves Loknath headline, contacts and all project stack labels without a Remote company', () => {
    const parsed = parse(loknath);
    expect(parsed.profile).toMatchObject({
      headline: 'Full-Stack & Automation Engineer | India (Remote)',
      email: 'loknath@example.org', phone: '7724072662',
      summary: 'Engineer building full-stack applications and automation tools.',
    });
    expect(parsed.projects.map(project => ({ name: project.name, stack: project.stack }))).toEqual([
      { name: 'Resume Analysis Platform', stack: 'React, TypeScript, Node.js' },
      { name: 'Automation Dashboard', stack: 'Python, FastAPI' },
      { name: 'Portfolio Website', stack: 'Astro, Tailwind CSS' },
    ]);
    expect(parsed.workExperience).toHaveLength(1);
    expect(parsed.workExperience[0]).toMatchObject({ jobTitle: 'Full-Stack Engineer', company: '' });
    expect(parsed.projects.every(project => project.descriptions.length === 1)).toBe(true);
  });

  it('pairs Prashant school and degree, keeps project sub-labels inside PROJECT and routes skills only once', () => {
    const parsed = parse(prashant);
    expect(parsed.profile.location).toBe('Bhopal');
    expect(parsed.profile.summary).toBe('Seeking a software engineering role.');
    expect(parsed.education).toHaveLength(1);
    expect(parsed.education[0]).toMatchObject({
      school: 'School of Information & Technology, RGPV',
      degree: 'B.Tech in Computer Science and Engineering (CSE-AIML)', date: '2022–2026',
    });
    expect(parsed.projects.map(project => project.name)).toEqual(['Student Management System', 'Student Guidance Platform']);
    expect(parsed.detectedSectionNames).not.toEqual(expect.arrayContaining(['minor :', 'major :']));
    expect(parsed.skills.featuredSkills).toEqual(['Python', 'SQL', 'Java']);
  });

  it('preserves Neelesh address, two duration jobs, school qualification and parenthesized skills', () => {
    const parsed = parse(neelesh);
    expect(parsed.profile.location).toBe('Sector 63 Chhijarshi Noida, Noida - 201301');
    expect(parsed.workExperience).toMatchObject([
      { company: 'Granth Bag', jobTitle: 'Operations Executive', date: '(1 YEAR)', descriptions: ['Managed inventory and daily dispatch.'] },
      { company: 'Techvision', jobTitle: 'Customer Support Associate', date: '(6 Month)', descriptions: ['Maintained customer records.'] },
    ]);
    expect(parsed.workExperience).toHaveLength(2);
    expect(parsed.education[0]).toMatchObject({ degree: '10th Standard', date: '2019' });
    expect(parsed.skills.featuredSkills).toEqual(['Basic Excel (data entry, formatting, simple formulas)', 'Communication', 'Word']);
    expect(formatSkillsForExport(parsed.skills)).toEqual(['Communication', 'Office: Basic Excel (data entry, formatting, simple formulas), Word']);
  });

  it.each(['Remote', 'Hybrid', 'On-site', 'India (Remote)'])('does not use %s as a company', tag => {
    expect(parse(loknath.replace('Engineer | Remote Jan', `Engineer | ${tag} Jan`)).workExperience[0])
      .toMatchObject({ company: '', jobTitle: 'Full-Stack Engineer' });
  });

  it.each(['Executive', 'Associate', 'Coordinator', 'Specialist', 'Officer', 'Postmaster'])('recognizes %s roles with plural durations', role => {
    const parsed = parse(neelesh.replace('Operations Executive', role).replace('(1 YEAR)', '(2 Years)').replace('(6 Month)', '(6 Months)'));
    expect(parsed.workExperience).toHaveLength(2);
    expect(parsed.workExperience[0]?.jobTitle).toBe(role);
  });

  it.each(['12th Standard', 'Class 10', 'Class 12', 'SSC', 'HSC', 'Diploma'])('preserves %s qualifications', degree => {
    expect(parse(neelesh.replace('10th Standard', degree)).education[0]).toMatchObject({ degree, date: '2019' });
  });
});
