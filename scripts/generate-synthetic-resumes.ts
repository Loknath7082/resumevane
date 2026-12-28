#!/usr/bin/env tsx
/**
 * Generate four synthetic PDF edge-case fixtures for ResumeVane Phase 4.3.
 *
 * Outputs (written to tests/fixtures/resumes/):
 *   synthetic-2col-canva.pdf      — 2-column Canva-style layout (column detection)
 *   synthetic-embedded-links.pdf  — clickable LinkedIn/GitHub/portfolio link annotations
 *   synthetic-reordered-sections.pdf — sections in non-standard order (Projects first)
 *   synthetic-nontech-ops.pdf     — non-tech operations resume (tech vs non-tech separation)
 *
 * Run:  npx tsx scripts/generate-synthetic-resumes.ts
 */

import pdfMake from 'pdfmake/build/pdfmake';
import vfsFonts from 'pdfmake/build/vfs_fonts';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

pdfMake.addVirtualFileSystem(vfsFonts as Record<string, string>);

const OUT_DIR = join(process.cwd(), 'tests', 'fixtures', 'resumes');
mkdirSync(OUT_DIR, { recursive: true });

async function savePdf(docDefinition: unknown, filename: string): Promise<void> {
  const pdf = pdfMake.createPdf(docDefinition as any);
  const buffer: Buffer = await pdf.getBuffer();
  const path = join(OUT_DIR, filename);
  writeFileSync(path, buffer);
  console.log(`Wrote ${path} (${buffer.length} bytes)`);
}

// ============================================================================
// 1. synthetic-2col-canva.pdf
// 2-column Canva-style layout: skills column on left, experience on right.
// Tests that column detection doesn't interleave text between columns.
// ============================================================================
await savePdf(
  {
    pageSize: 'LETTER',
    pageMargins: [40, 40, 40, 40],
    content: [
      {
        columns: [
          // Left column — Skills + Education
          [
            { text: 'Jordan Reyes', style: 'name' },
            { text: 'jordan.reyes@example.com | linkedin.com/in/jordanreyes | github.com/jordanreyes', style: 'contact' },
            { text: 'TECHNICAL SKILLS', style: 'section' },
            { text: 'React, TypeScript, Node.js, PostgreSQL, Docker, AWS, Git, CI/CD', style: 'body' },
            { text: 'Soft Skills: Communication, Teamwork, Problem Solving', style: 'body' },
            { text: 'EDUCATION', style: 'section' },
            { text: 'B.S. Computer Science, State University (2019 - 2023)', style: 'body' },
          ],
          // Right column — Experience + Projects
          [
            { text: 'EXPERIENCE', style: 'section' },
            { text: 'Senior Software Engineer, TechFlow Inc. (2021 - 2024)', style: 'body' },
            { text: '• Built React dashboards serving 10K+ daily users.', style: 'body' },
            { text: '• Designed REST APIs with Node.js and PostgreSQL.', style: 'body' },
            { text: '• Deployed containerized services on AWS using Docker.', style: 'body' },
            { text: 'Software Engineer, StartupXYZ (2019 - 2021)', style: 'body' },
            { text: '• Developed frontend components in TypeScript and React.', style: 'body' },
            { text: '• Participated in code reviews and agile sprint planning.', style: 'body' },
            { text: 'PROJECTS', style: 'section' },
            { text: 'E-Commerce Platform (2023)', style: 'body' },
            { text: '• Full-stack store with React and Node.js, processing orders.', style: 'body' },
          ],
        ],
        columnGap: 20,
      },
    ],
    styles: {
      name: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      contact: { fontSize: 9, margin: [0, 0, 0, 12] },
      section: { fontSize: 11, bold: true, margin: [0, 10, 0, 4], color: '#1a1a1a' },
      body: { fontSize: 9.5, margin: [0, 0, 0, 6], leading: 1.3 },
    },
  },
  'synthetic-2col-canva.pdf',
);

// ============================================================================
// 2. synthetic-embedded-links.pdf
// Single-column resume with clickable link annotations for LinkedIn, GitHub,
// and a portfolio URL. Tests annotation link extraction.
// ============================================================================
await savePdf(
  {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72],
    content: [
      { text: 'Maria Chen', style: 'name' },
      { text: 'maria.chen@example.com | +1 (555) 123-4567 | San Francisco, CA', style: 'contact' },
      { text: 'linkedin.com/in/mariachen', link: 'https://linkedin.com/in/mariachen', style: 'contact' },
      { text: 'github.com/mariachen', link: 'https://github.com/mariachen', style: 'contact' },
      { text: 'mariachen.dev', link: 'https://mariachen.dev', style: 'contact' },
      { text: 'PROFESSIONAL SUMMARY', style: 'section' },
      { text: 'Full-stack developer with 5 years of experience building scalable web applications using React, TypeScript, and Node.js.', style: 'body' },
      { text: 'EXPERIENCE', style: 'section' },
      { text: 'Senior Full-Stack Engineer, WebScale Corp (2021 - 2024)', style: 'body' },
      { text: '• Architected and deployed React frontends and Node.js APIs on AWS.', style: 'body' },
      { text: '• Optimized database queries reducing latency by 40%.', style: 'body' },
      { text: 'Software Engineer, DevShop LLC (2019 - 2021)', style: 'body' },
      { text: '• Built RESTful APIs with TypeScript and PostgreSQL.', style: 'body' },
      { text: 'EDUCATION', style: 'section' },
      { text: 'B.S. Computer Science, Tech University (2015 - 2019)', style: 'body' },
      { text: 'SKILLS', style: 'section' },
      { text: 'React, TypeScript, Node.js, PostgreSQL, AWS, Docker, Kubernetes, Git', style: 'body' },
    ],
    styles: {
      name: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      contact: { fontSize: 9.5, margin: [0, 0, 0, 2], link: { color: '#1a1a1a' } },
      section: { fontSize: 12, bold: true, margin: [0, 14, 0, 6], color: '#1a1a1a' },
      body: { fontSize: 10.5, margin: [0, 0, 0, 6], leading: 1.4 },
    },
  },
  'synthetic-embedded-links.pdf',
);

// ============================================================================
// 3. synthetic-reordered-sections.pdf
// Sections in non-standard order: Projects first, then Skills, then Experience,
// then Education. Tests section detection regardless of visual order.
// ============================================================================
await savePdf(
  {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72],
    content: [
      { text: 'Alex Rivera', style: 'name' },
      { text: 'alex.rivera@example.com | linkedin.com/in/alexrivera | github.com/alexrivera', style: 'contact' },
      { text: 'PROJECTS', style: 'section' },
      { text: 'Task Management SaaS (2023)', style: 'body' },
      { text: '• Collaborative task manager with React, Node.js, and PostgreSQL.', style: 'body' },
      { text: '• Real-time updates using WebSockets and Redis.', style: 'body' },
      { text: 'SKILLS', style: 'section' },
      { text: 'JavaScript, TypeScript, React, Node.js, PostgreSQL, Redis, Docker, AWS', style: 'body' },
      { text: 'EXPERIENCE', style: 'section' },
      { text: 'Frontend Engineer, PixelPerfect Studio (2020 - 2024)', style: 'body' },
      { text: '• Developed responsive React interfaces for client dashboards.', style: 'body' },
      { text: '• Optimized bundle size reducing load time by 30%.', style: 'body' },
      { text: 'Junior Developer, CodeCraft Agency (2018 - 2020)', style: 'body' },
      { text: '• Built WordPress themes and custom plugins in PHP.', style: 'body' },
      { text: 'EDUCATION', style: 'section' },
      { text: 'B.S. Information Systems, Metro College (2014 - 2018)', style: 'body' },
    ],
    styles: {
      name: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      contact: { fontSize: 9.5, margin: [0, 0, 0, 12] },
      section: { fontSize: 12, bold: true, margin: [0, 14, 0, 6], color: '#1a1a1a' },
      body: { fontSize: 10.5, margin: [0, 0, 0, 6], leading: 1.4 },
    },
  },
  'synthetic-reordered-sections.pdf',
);

// ============================================================================
// 4. synthetic-nontech-ops.pdf
// Non-tech operations resume. Minimal technical skills, heavy on operations,
// retail, and management keywords. Tests tech vs non-tech score separation.
// ============================================================================
await savePdf(
  {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72],
    content: [
      { text: 'Sam Thompson', style: 'name' },
      { text: 'sam.thompson@example.com | +1 (555) 987-6543 | Chicago, IL', style: 'contact' },
      { text: 'PROFESSIONAL SUMMARY', style: 'section' },
      { text: 'Results-driven operations manager with 8 years of experience in retail operations, team leadership, and process improvement. Proven track record of driving operational excellence and customer satisfaction.', style: 'body' },
      { text: 'EXPERIENCE', style: 'section' },
      { text: 'Store Manager, RetailMax (2018 - 2024)', style: 'body' },
      { text: '• Managed daily store operations for a 50-person team.', style: 'body' },
      { text: '• Oversaw inventory control and vendor relationships.', style: 'body' },
      { text: '• Improved customer satisfaction scores by 15% through staff training.', style: 'body' },
      { text: 'Assistant Manager, ShopSmart (2014 - 2018)', style: 'body' },
      { text: '• Coordinated staff scheduling and payroll administration.', style: 'body' },
      { text: '• Handled customer escalations and conflict resolution.', style: 'body' },
      { text: 'EDUCATION', style: 'section' },
      { text: 'B.A. Business Administration, Midwest University (2010 - 2014)', style: 'body' },
      { text: 'SKILLS', style: 'section' },
      { text: 'Operations Management, Team Leadership, Customer Service, Inventory Control, Budgeting, Vendor Relations', style: 'body' },
    ],
    styles: {
      name: { fontSize: 20, bold: true, margin: [0, 0, 0, 4] },
      contact: { fontSize: 9.5, margin: [0, 0, 0, 12] },
      section: { fontSize: 12, bold: true, margin: [0, 14, 0, 6], color: '#1a1a1a' },
      body: { fontSize: 10.5, margin: [0, 0, 0, 6], leading: 1.4 },
    },
  },
  'synthetic-nontech-ops.pdf',
);

console.log('\nAll four synthetic PDFs generated successfully.');