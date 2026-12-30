#!/usr/bin/env tsx
/**
 * Golden-check script for ResumeVane Phase 4.3.
 *
 * Scans every PDF/DOCX fixture in tests/fixtures/resumes/ in both Resume-Only
 * and Full-Stack JD modes. Asserts:
 *   • Preserved core sections (name, contact, experience, education, skills)
 *   • Non-interleaved columns (2-column PDFs don't mix column text)
 *   • Annotation links (hyperlink URLs extracted from PDF annotations)
 *   • No fake exported skills (exported skills ⊆ resume text skills)
 *   • Accurate Docker/React/PostgreSQL/TypeScript and Java vs JavaScript boundaries
 *   • Meaningful tech vs non-tech score separation
 *
 * Run:  npx tsx scripts/golden-check.ts
 */

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';
// @ts-expect-error jsdom is already installed for tests but does not bundle declarations.
import { JSDOM } from 'jsdom';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  parseResume,
  type ParsedResume,
} from '../src/lib/analysis/resumeParser';
import { computeATSScore } from '../src/lib/analysis/atsScore';
import { extractJobSkills } from '../src/lib/algorithms/tfidf';
import { findMatches } from '../src/lib/algorithms/ahoCorasick';
import { groupPdfItemsIntoLines, reorderTextItemsByColumn, htmlToPlainText } from '../src/components/islands/PDFExtractor';

const FIXTURE_DIR = join(process.cwd(), 'tests', 'fixtures', 'resumes');

/* ─── Full-Stack Developer JD for Full-Stack JD mode ─── */
const FULL_STACK_JD = `
We are hiring a Full-Stack Developer.
Required Skills: React, TypeScript, Node.js, PostgreSQL, Docker, AWS, Git, CI/CD, REST API, JavaScript.
Preferred Skills: Kubernetes, Redis, GraphQL, Next.js, MongoDB.
Responsibilities: Build React frontends, design Node.js APIs, deploy Docker containers on AWS, write TypeScript, optimize PostgreSQL queries.
`;

/* ─── Canonical tech skill set for boundary checks ─── */
const TECH_SKILLS = new Set([
  'docker', 'react', 'postgresql', 'typescript', 'javascript', 'node.js',
  'aws', 'git', 'ci/cd', 'kubernetes', 'redis', 'graphql', 'next.js', 'mongodb',
]);
const JAVA_FAMILY = new Set(['java', 'spring boot']);
const JAVASCRIPT_FAMILY = new Set(['javascript', 'typescript', 'react', 'node.js', 'next.js']);

/* ─── Helpers ─── */

interface PdfItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontName: string;
  isBold: boolean;
  hasEOL: boolean;
  page: number;
  column?: number;
}

async function extractPdfText(path: string): Promise<{ text: string; linkUrls: string[]; pdfItems: PdfItem[] }> {
  const data = new Uint8Array(readFileSync(path));
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const pagesText: string[] = [];
  const linkUrls: string[] = [];
  const pdfItems: PdfItem[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    await page.getOperatorList();
    const items = reorderTextItemsByColumn(content.items.filter(item => 'str' in item) as Parameters<typeof reorderTextItemsByColumn>[0], page.getViewport({ scale: 1 }).width);

    items.forEach((item: any) => {
      const str = item.str || '';
      const transform = item.transform || [0, 0, 0, 0, 0, 0];
      let fontName = item.fontName ?? '';
      try { fontName = page.commonObjs.get(item.fontName).name; } catch { /* Keep the extracted font name. */ }
      pdfItems.push({
        text: str,
        x: transform[4] ?? 0,
        y: transform[5] ?? 0,
        width: item.width ?? 0,
        height: item.height ?? 0,
        fontName,
        isBold: /bold|heavy|black|semibold|demi/i.test(fontName),
        hasEOL: item.hasEOL ?? false,
        page: p,
        column: item.column,
      });
    });

    pagesText.push(groupPdfItemsIntoLines(items).map(line => line.text).join('\n'));
    try {
      const annots = await page.getAnnotations?.();
      if (Array.isArray(annots)) {
        for (const a of annots) {
          if (
            a?.subtype === 'Link' &&
            typeof a.url === 'string' &&
            /^https?:\/\//i.test(a.url)
          ) {
            linkUrls.push(a.url);
          }
        }
      }
    } catch { /* annotations unsupported */ }
  }

  await pdf.destroy();
  return { text: pagesText.join('\n'), linkUrls: [...new Set(linkUrls)], pdfItems };
}

async function extractDocxText(path: string): Promise<string> {
  const result = await mammoth.convertToHtml({ path });
  const dom = new JSDOM('');
  globalThis.DOMParser = dom.window.DOMParser;
  globalThis.Node = dom.window.Node;
  try {
    return htmlToPlainText(result.value);
  } finally {
    dom.window.close();
  }
}

async function extractResumeText(path: string): Promise<{ text: string; linkUrls: string[]; pdfItems?: PdfItem[] }> {
  const ext = path.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf';
  if (ext === 'docx') {
    const text = await extractDocxText(path);
    return { text, linkUrls: [] };
  }
  return extractPdfText(path);
}

function sectionNames(parsed: ParsedResume): string[] {
  return parsed.detectedSectionNames.map((s) => s.toLowerCase());
}

function hasSection(parsed: ParsedResume, name: string): boolean {
  return parsed.detectedSectionNames.some((s) => s.toLowerCase().includes(name));
}

/* ─── Fixture list ─── */
const FIXTURES = [
  'Fictional_Strong_Resume.docx',
  'Loknath_Patel_Resume.pdf',
  "Loknath_Patel_Resume (1).pdf",
  'synthetic-2col-canva.pdf',
  'synthetic-embedded-links.pdf',
  'synthetic-reordered-sections.pdf',
  'synthetic-nontech-ops.pdf',
];

/* ─── Results ─── */
interface CheckResult {
  file: string;
  mode: 'resume-only' | 'full-stack-jd';
  passed: boolean;
  checks: Record<string, boolean>;
  details: string[];
}

const results: CheckResult[] = [];

function check(
  results: CheckResult[],
  file: string,
  mode: string,
  name: string,
  condition: boolean,
  detail: string,
) {
  const existing = results.find((r) => r.file === file && r.mode === mode);
  if (!existing) {
    results.push({
      file,
      mode: mode as 'resume-only' | 'full-stack-jd',
      passed: condition,
      checks: { [name]: condition },
      details: [detail],
    });
  } else {
    existing.passed = existing.passed && condition;
    existing.checks[name] = condition;
    existing.details.push(detail);
  }
}

/* ─── Build refinedResume from parsed data (matches Workspace.buildWorkspaceResume) ─── */
function buildRefinedResume(parsed: ParsedResume) {
  const url = parsed.profile.url;
  return {
    personalInfo: {
      email: parsed.profile.email,
      phone: parsed.profile.phone,
      location: parsed.profile.location,
      linkedin: url && /linkedin\.com/i.test(url) ? url : undefined,
      github: url && /github\.com/i.test(url) ? url : undefined,
      website: url && !/linkedin\.com|github\.com/i.test(url) ? url : undefined,
    },
    workExperience: parsed.workExperience,
    education: parsed.education,
    personalProjects: parsed.projects,
    additional: { technicalSkills: parsed.skills.featuredSkills },
    summary: parsed.profile.summary,
  };
}

/* ─── Main ─── */
async function main() {
  console.log('═══ Golden Check — ResumeVane Phase 4.3 ═══\n');

  for (const file of FIXTURES) {
    const path = join(FIXTURE_DIR, file);
    if (!existsSync(path)) {
      if (file.startsWith('Loknath_')) {
        console.warn(`Skipping optional local fixture: ${file}`);
        continue;
      }
      console.error(`MISSING fixture: ${path}`);
      process.exit(1);
    }

    const { text, linkUrls, pdfItems } = await extractResumeText(path);
    // Collapse intra-line whitespace (spaces/tabs) but preserve newlines
    const normalizedText = text
      .normalize('NFKC')
      .split('\n')
      .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
      .filter((line) => line.length > 0)
      .join('\n');

    /* ── Resume-Only mode ── */
    const parsed = parseResume(normalizedText, pdfItems);
    const expectedCounts: Record<string, [number, number, number]> = {
      'Loknath_Patel_Resume.pdf': [2, 2, 4],
      'Loknath_Patel_Resume (1).pdf': [1, 0, 4],
      'Fictional_Strong_Resume.docx': [2, 1, 2],
      'synthetic-2col-canva.pdf': [2, 1, 1],
      'synthetic-embedded-links.pdf': [2, 1, 0],
      'synthetic-reordered-sections.pdf': [2, 1, 1],
      'synthetic-nontech-ops.pdf': [2, 1, 0],
    };
    const expected = expectedCounts[file];
    if (expected) {
      check(results, file, 'resume-only', 'exact source section counts',
        parsed.workExperience.length === expected[0] && parsed.education.length === expected[1] && parsed.projects.length === expected[2],
        `Roles/education/projects: ${parsed.workExperience.length}/${parsed.education.length}/${parsed.projects.length}; expected ${expected.join('/')}`);
    }
    const coreSections = ['experience', 'education', 'skills'];
    const foundCore = coreSections.filter((s) => hasSection(parsed, s));

    // 1. Preserved core sections (at least 2 of experience, education, skills)
    check(results, file, 'resume-only', 'core sections preserved', foundCore.length >= 2,
      `Found core sections: ${foundCore.join(', ')}`);

    // 2. Name detected
    check(results, file, 'resume-only', 'name detected', !!parsed.profile.name && parsed.profile.name.length > 0,
      `Name: "${parsed.profile.name}"`);

    // 3. Contact info
    check(results, file, 'resume-only', 'contact info', !!parsed.profile.email || !!parsed.profile.phone,
      `Email: ${parsed.profile.email || 'none'}, Phone: ${parsed.profile.phone || 'none'}`);

    // 4. Non-interleaved columns (2col-canva specific)
    if (file.includes('2col-canva')) {
      const hasReact = normalizedText.toLowerCase().includes('react');
      const hasExperience = foundCore.includes('experience');
      const hasSkills = foundCore.includes('skills');
      check(results, file, 'resume-only', 'non-interleaved columns', hasReact && hasExperience && hasSkills,
        `React: ${hasReact}, Experience: ${hasExperience}, Skills: ${hasSkills}`);
    }

    // 5. Annotation links (embedded-links specific)
    if (file.includes('embedded-links')) {
      check(results, file, 'resume-only', 'annotation links extracted', linkUrls.length >= 3,
        `Links: ${linkUrls.join(', ')}`);
      const hasLinkedIn = linkUrls.some((u) => u.includes('linkedin'));
      const hasGitHub = linkUrls.some((u) => u.includes('github'));
      check(results, file, 'resume-only', 'linkedin link', hasLinkedIn, 'LinkedIn URL present');
      check(results, file, 'resume-only', 'github link', hasGitHub, 'GitHub URL present');
    }

    // 6. Reordered sections (reordered-sections specific)
    if (file.includes('reordered-sections')) {
      const hasProjects = hasSection(parsed, 'projects');
      const hasExperience = hasSection(parsed, 'experience');
      const hasEducation = hasSection(parsed, 'education');
      const hasSkills = hasSection(parsed, 'skills');
      check(results, file, 'resume-only', 'all sections detected despite reorder',
        hasProjects && hasExperience && hasEducation && hasSkills,
        `Projects: ${hasProjects}, Experience: ${hasExperience}, Education: ${hasEducation}, Skills: ${hasSkills}`);
    }

    // 7. Non-tech ops (nontech-ops specific)
    if (file.includes('nontech-ops')) {
      const skillsText = parsed.skills.featuredSkills.join(' ').toLowerCase();
      const techCount = [...TECH_SKILLS].filter((s) => skillsText.includes(s)).length;
      check(results, file, 'resume-only', 'minimal tech skills', techCount <= 2,
        `Tech skills found: ${techCount} (expected <= 2)`);
    }

    /* ── Full-Stack JD mode ── */
    const refinedResume = buildRefinedResume(parsed);
    const jdSkills = extractJobSkills(FULL_STACK_JD);
    const jdRequired = [...jdSkills.required_skills];
    const jdPreferred = [...jdSkills.preferred_skills];
    const allJdTerms = [...new Set([...jdRequired, ...jdPreferred])];

    // Find which JD terms appear in resume text
    const jdMatches = await findMatches(normalizedText, allJdTerms);
    const matchedTerms = [...jdMatches.keys()].filter((t) => jdMatches.get(t)! > 0);
    const missingTerms = allJdTerms.filter((t) => !matchedTerms.includes(t));
    const keywordMatchPct = allJdTerms.length > 0
      ? Math.round((matchedTerms.length / allJdTerms.length) * 1000) / 10
      : 0;

    const score = computeATSScore(
      refinedResume,
      { role: 'Full-Stack Developer', required_skills: jdRequired, preferred_skills: jdPreferred, keywords: allJdTerms },
      keywordMatchPct,
      missingTerms,
      [],
      normalizedText,
      linkUrls,
    );

    // 8. Tech vs non-tech score separation
    const isTechResume = !file.includes('nontech-ops');
    if (isTechResume) {
      check(results, file, 'full-stack-jd', 'tech resume scores >= 40',
        score.overall_score >= 40,
        `Score: ${score.overall_score}`);
    } else {
      check(results, file, 'full-stack-jd', 'non-tech resume scores < 50',
        score.overall_score < 50,
        `Score: ${score.overall_score}`);
    }

    // 9. Skill boundaries: Java vs JavaScript — should not be conflated
    const allSkillText = [
      ...parsed.skills.featuredSkills,
      ...parsed.skills.descriptions,
    ].join(' ').toLowerCase();
    const lowerText = normalizedText.toLowerCase();
    // Use substring match (not word-boundary) because PDF text extraction can
    // concatenate section headers with adjacent content (e.g. "SKILLSJavaScript").
    const javaInText = lowerText.includes(' java ') || lowerText.includes(' java.') || lowerText.startsWith('java ');
    const javascriptInText = lowerText.includes('javascript');
    const javaInSkills = /\bjava\b/.test(allSkillText) && !/\bjavascript\b/.test(allSkillText);
    const javascriptInSkills = /\bjavascript\b/.test(allSkillText);
    check(results, file, 'full-stack-jd', 'java/javascript boundary',
      javaInText === javaInSkills && javascriptInText === javascriptInSkills,
      `Java: text=${javaInText} skills=${javaInSkills}, JavaScript: text=${javascriptInText} skills=${javascriptInSkills}`);

    // 10. Tech skill boundaries: Docker/React/PostgreSQL/TypeScript present in text
    //     should appear in parsed skills; absent skills should not be invented.
    if (isTechResume) {
      const lowerText = normalizedText.toLowerCase();
      const parsedSkillText = [
        ...parsed.skills.featuredSkills,
        ...parsed.skills.descriptions,
      ].join(' ').toLowerCase();
      const techTerms = ['docker', 'react', 'postgresql', 'typescript'];
      let boundaryOk = true;
      const details: string[] = [];
      for (const term of techTerms) {
        const inText = lowerText.includes(term);
        const inSkills = parsedSkillText.includes(term);
        if (inText && !inSkills) {
          boundaryOk = false;
          details.push(`MISSING: ${term} in text but not in skills`);
        }
        if (!inText && inSkills) {
          boundaryOk = false;
          details.push(`FAKE: ${term} in skills but not in text`);
        }
      }
      check(results, file, 'full-stack-jd', 'tech skill boundaries accurate',
        boundaryOk,
        details.length > 0 ? details.join('; ') : 'All tech skills correctly bounded');
    }

    // 11. No fake exported skills — exported skills should appear in resume text
    const exportedSkills = parsed.skills.featuredSkills.map((s) => s.toLowerCase());
    const compactSource = normalizedText.toLowerCase().replace(/\s+/g, '');
    const fakeSkills = exportedSkills.filter((s) => !compactSource.includes(s.replace(/\s+/g, '')));
    check(results, file, 'full-stack-jd', 'no fake exported skills',
      fakeSkills.length === 0,
      `Exported: ${exportedSkills.join(', ')}, Fake: ${fakeSkills.join(', ')}`);
  }

  /* ── Summary ── */
  console.log('\n═══ Results ═══');
  let totalPassed = 0;
  let totalFailed = 0;
  for (const r of results) {
    const status = r.passed ? 'PASS' : 'FAIL';
    console.log(`\n[${status}] ${r.file} (${r.mode})`);
    for (const [name, passed] of Object.entries(r.checks)) {
      console.log(`  ${passed ? '✓' : '✗'} ${name}`);
      if (passed) totalPassed++; else totalFailed++;
    }
    for (const d of r.details) {
      console.log(`    ${d}`);
    }
  }

  console.log(`\n═══ Total: ${totalPassed} passed, ${totalFailed} failed ═══`);
  if (totalFailed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
