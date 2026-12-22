import { describe, it, expect } from 'vitest';

// ============================================================================
// 2a. Multi-Column PDF Reading Order (PDFExtractor)
// ============================================================================

import { reorderTextItemsByColumn } from '../src/components/islands/PDFExtractor';

describe('2a. Multi-Column PDF Reading Order', () => {
  const item = (str: string, x: number, y: number) => ({
    str,
    transform: [1, 0, 0, 1, x, y],
    width: 40,
    height: 12,
    fontName: 'Arial',
    dir: 'ltr',
    hasEOL: false,
  });

  it('leaves single-column items unchanged (original order preserved)', () => {
    const items = [
      item('Left-1', 100, 100),
      item('Left-2', 100, 120),
      item('Left-3', 100, 140),
    ];
    const result = reorderTextItemsByColumn(items);
    expect(result.map(i => i.str)).toEqual(['Left-1', 'Left-2', 'Left-3']);
  });

  it('reorders 2-column items: left column top-to-bottom, then right column top-to-bottom', () => {
    // Interleaved extraction order: L1, R1, L2, R2 (typical PDF multi-col output)
    const items = [
      item('L1', 100, 100), // left col, top
      item('R1', 400, 100), // right col, top
      item('L2', 100, 120), // left col, 2nd
      item('R2', 400, 120), // right col, 2nd
    ];
    const result = reorderTextItemsByColumn(items);
    expect(result.map(i => i.str)).toEqual(['L1', 'L2', 'R1', 'R2']);
  });

  it('reorders 2-column items with different y positions within columns', () => {
    const items = [
      item('R-top', 400, 100),
      item('L-top', 100, 200),
      item('L-mid', 100, 220),
      item('R-mid', 400, 120),
    ];
    const result = reorderTextItemsByColumn(items);
    // Left column (x=100): L-top(200), L-mid(220)
    // Right column (x=400): R-top(100), R-mid(120)
    // Concatenated: L-top, L-mid, R-top, R-mid
    expect(result.map(i => i.str)).toEqual(['L-top', 'L-mid', 'R-top', 'R-mid']);
  });

  it('handles empty array', () => {
    expect(reorderTextItemsByColumn([])).toEqual([]);
  });

  it('handles single item', () => {
    const items = [item('Solo', 100, 100)];
    expect(reorderTextItemsByColumn(items).map(i => i.str)).toEqual(['Solo']);
  });

  it('does not reorder when x-coords are within a single column (no significant gap)', () => {
    const items = [
      item('A', 100, 100),
      item('B', 110, 120),  // gap = 10, well below 183.6 threshold
      item('C', 105, 140),
    ];
    const result = reorderTextItemsByColumn(items);
    expect(result.map(i => i.str)).toEqual(['A', 'B', 'C']);
  });
});

// ============================================================================
// 2b. Skill Canonicalization (skillCanonicalizer + wiring)
// ============================================================================

import {
  canonicalizeSkill,
  canonicalizeSkills,
  skillsMatch,
  SKILL_ALIASES,
} from '../src/lib/analysis/skillCanonicalizer';

describe('2b. Skill Canonicalization', () => {
  it('maps React.js / ReactJS / react to react', () => {
    expect(canonicalizeSkill('React.js')).toBe('react');
    expect(canonicalizeSkill('ReactJS')).toBe('react');
    expect(canonicalizeSkill('react')).toBe('react');
  });

  it('maps Node.js / NodeJS / node to node.js', () => {
    expect(canonicalizeSkill('Node.js')).toBe('node.js');
    expect(canonicalizeSkill('NodeJS')).toBe('node.js');
    expect(canonicalizeSkill('node')).toBe('node.js');
  });

  it('maps Next.js / NextJS / next to next.js', () => {
    expect(canonicalizeSkill('Next.js')).toBe('next.js');
    expect(canonicalizeSkill('NextJS')).toBe('next.js');
    expect(canonicalizeSkill('next')).toBe('next.js');
  });

  it('maps TypeScript / TS to typescript', () => {
    expect(canonicalizeSkill('TypeScript')).toBe('typescript');
    expect(canonicalizeSkill('TS')).toBe('typescript');
  });

  it('maps JavaScript / JS to javascript', () => {
    expect(canonicalizeSkill('JavaScript')).toBe('javascript');
    expect(canonicalizeSkill('JS')).toBe('javascript');
  });

  it('maps PostgreSQL / Postgres to postgresql', () => {
    expect(canonicalizeSkill('PostgreSQL')).toBe('postgresql');
    expect(canonicalizeSkill('Postgres')).toBe('postgresql');
  });

  it('maps Kubernetes / K8s to kubernetes', () => {
    expect(canonicalizeSkill('Kubernetes')).toBe('kubernetes');
    expect(canonicalizeSkill('K8s')).toBe('kubernetes');
  });

  it('maps CI/CD / CICD to ci/cd', () => {
    expect(canonicalizeSkill('CI/CD')).toBe('ci/cd');
    expect(canonicalizeSkill('CICD')).toBe('ci/cd');
  });

  it('maps TailwindCSS / Tailwind CSS to tailwindcss', () => {
    expect(canonicalizeSkill('TailwindCSS')).toBe('tailwindcss');
    expect(canonicalizeSkill('Tailwind CSS')).toBe('tailwindcss');
  });

  it('maps MongoDB / Mongo to mongodb', () => {
    expect(canonicalizeSkill('MongoDB')).toBe('mongodb');
    expect(canonicalizeSkill('Mongo')).toBe('mongodb');
  });

  it('maps AWS / Amazon Web Services to aws', () => {
    expect(canonicalizeSkill('AWS')).toBe('aws');
    expect(canonicalizeSkill('Amazon Web Services')).toBe('aws');
  });

  it('maps RESTful / REST API to rest api', () => {
    expect(canonicalizeSkill('RESTful')).toBe('rest api');
    expect(canonicalizeSkill('REST API')).toBe('rest api');
  });

  it('maps Docker / Containers to docker', () => {
    expect(canonicalizeSkill('Docker')).toBe('docker');
    expect(canonicalizeSkill('Containers')).toBe('docker');
  });

  it('maps Python 3 to python', () => {
    expect(canonicalizeSkill('Python 3')).toBe('python');
    expect(canonicalizeSkill('Python3')).toBe('python');
  });

  it('canonicalizeSkills deduplicates variants', () => {
    const result = canonicalizeSkills([
      'React.js',
      'react',
      'Node.js',
      'nodejs',
      'TypeScript',
      'TS',
      'UnknownSkill',
    ]);
    expect(result).toEqual(['node.js', 'react', 'typescript', 'unknownskill']);
    // Note: 'UnknownSkill' normalizes to 'unknownskill' (no alias), stays as-is
  });

  it('skillsMatch returns true for variant spellings', () => {
    expect(skillsMatch('React.js', 'react')).toBe(true);
    expect(skillsMatch('NodeJS', 'node.js')).toBe(true);
    expect(skillsMatch('K8s', 'Kubernetes')).toBe(true);
    expect(skillsMatch('AWS', 'Amazon Web Services')).toBe(true);
    expect(skillsMatch('React', 'Vue')).toBe(false);
  });

  it('SKILL_ALIASES contains all required mappings', () => {
    expect(SKILL_ALIASES['reactjs']).toBe('react');
    expect(SKILL_ALIASES['nodejs']).toBe('node.js');
    expect(SKILL_ALIASES['nextjs']).toBe('next.js');
    expect(SKILL_ALIASES['ts']).toBe('typescript');
    expect(SKILL_ALIASES['js']).toBe('javascript');
    expect(SKILL_ALIASES['postgres']).toBe('postgresql');
    expect(SKILL_ALIASES['k8s']).toBe('kubernetes');
    expect(SKILL_ALIASES['cicd']).toBe('ci/cd');
    expect(SKILL_ALIASES['tailwind css']).toBe('tailwindcss');
    expect(SKILL_ALIASES['mongodb']).toBe('mongodb');
    expect(SKILL_ALIASES['amazon web services']).toBe('aws');
    expect(SKILL_ALIASES['restful']).toBe('rest api');
    expect(SKILL_ALIASES['containers']).toBe('docker');
    expect(SKILL_ALIASES['python3']).toBe('python');
  });
});

// ============================================================================
// 2c. JD Keyword Extraction Accuracy (tfidf STOPWORDS)
// ============================================================================

import { extractKeywords, tokenize, STOPWORDS } from '../src/lib/algorithms/tfidf';

describe('2c. JD Keyword Extraction Accuracy', () => {
  it('role/seniority signal words are NOT stopwords (preserved in JD matching)', () => {
    const roleWords = [
      'senior', 'junior', 'lead', 'engineer', 'developer',
      'manager', 'analyst', 'architect', 'frontend', 'backend',
      'fullstack', 'devops',
    ];
    for (const word of roleWords) {
      expect(STOPWORDS.has(word), `${word} should not be a stopword`).toBe(false);
    }
  });

  it('preserves senior/junior/lead in extracted keywords', async () => {
    const jd = 'Senior Fullstack Engineer needed for DevOps team. Junior Developer also considered.';
    const keywords = await extractKeywords(jd, 20);
    const keywordText = keywords.join(' ').toLowerCase();
    // Role terms should be preserved (not filtered as stopwords)
    expect(keywordText).toContain('senior');
    expect(keywordText).toContain('engineer');
    expect(keywordText).toContain('devops');
  });

  it('still extracts technical keywords from sample JD', async () => {
    const techJD = 'We need a Senior React Developer with Node.js and AWS experience. CI/CD and Docker required.';
    const keywords = await extractKeywords(techJD, 20);
    const keywordText = keywords.join(' ').toLowerCase();
    expect(keywordText).toContain('react');
    expect(keywordText).toContain('node');
    expect(keywordText).toContain('aws');
    expect(keywordText).toContain('senior');
    expect(keywordText).toContain('developer');
  });
});

// ============================================================================
// 2d. Section Heading & Skills Edge Cases (resumeParser)
// ============================================================================

import {
  isSectionTitle,
  extractSkills,
  parseResume,
  groupTextIntoLines,
  groupLinesIntoSections,
} from '../src/lib/analysis/resumeParser';

describe('2d. Section Heading & Skills Edge Cases', () => {
  it('recognizes 5-6 word Title-Case headings as section titles', () => {
    const headings = [
      'Professional Work Experience',
      'Technical Skills & Tools',
      'Technical Proficiencies',
      'Key Capabilities',
      'Core Competencies',
      'Academic Background',
    ];

    for (const heading of headings) {
      const lines = groupTextIntoLines(`Name\nEmail\n${heading}\nSome content here`);
      // The heading is at lineIndex 2 (after name and email)
      const headingLine = lines[2];
      expect(headingLine).toBeDefined();
      // isSectionTitle checks lineIndex >= 2 (skips first two lines)
      expect(isSectionTitle(headingLine!, 2), `${heading} should be a section title`).toBe(true);
    }
  });

  it('does not treat short non-heading text as section title', () => {
    const lines = groupTextIntoLines('Name\nEmail\nJust a random sentence here with more than six words total in this line');
    const randomLine = lines[2];
    expect(randomLine).toBeDefined();
    expect(isSectionTitle(randomLine!, 2)).toBe(false);
  });

  it('extractSkills extracts comma-separated skills without bullets', () => {
    const text = `John Doe
john@example.com

Skills
React, TypeScript, Node.js, AWS, Docker

Work Experience
Software Engineer | TechCorp | 2020 - 2024
- Built stuff
`;

    const parsed = parseResume(text);
    expect(parsed.skills.featuredSkills.length).toBeGreaterThan(0);
    // Should find React, TypeScript, Node.js, AWS, Docker from the comma-separated list
    const allSkills = [...parsed.skills.featuredSkills];
    expect(allSkills.some(s => s.includes('React'))).toBe(true);
    expect(allSkills.some(s => s.includes('TypeScript'))).toBe(true);
  });

  it('extractSkills extracts pipe-separated skills without bullets', () => {
    const text = `John Doe
john@example.com

Skills
React | TypeScript | Node.js | AWS | Docker

Work Experience
Software Engineer | TechCorp | 2020 - 2024
- Built stuff
`;

    const parsed = parseResume(text);
    const allSkills = [...parsed.skills.featuredSkills];
    expect(allSkills.some(s => s.includes('React'))).toBe(true);
    expect(allSkills.some(s => s.includes('TypeScript'))).toBe(true);
    expect(allSkills.some(s => s.includes('Docker'))).toBe(true);
  });

  it('recognizes Technical Proficiencies heading (no standard keyword match)', () => {
    const text = `Jane Smith
jane@example.com

Technical Proficiencies
Python, Java, SQL

Work Experience
Developer | Co | 2020 - 2024
- Did work
`;

    const parsed = parseResume(text);
    expect(parsed.skills.featuredSkills.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// 2e. Experience Duration Helper (dateNormalizer)
// ============================================================================

import {
  computeExperienceDuration,
  type ExperienceDurationResult,
} from '../src/lib/analysis/dateNormalizer';

describe('2e. Experience Duration Helper', () => {
  it('returns zero for empty input', () => {
    const result = computeExperienceDuration([]);
    expect(result.totalMonths).toBe(0);
    expect(result.totalYears).toBe(0);
    expect(result.ranges).toEqual([]);
  });

  it('computes duration for a single range', () => {
    const result = computeExperienceDuration(['Jan 2020 - Dec 2023']);
    // Jan 2020 to Dec 2023 = 47 months difference (3 years 11 months)
    expect(result.totalMonths).toBe(47);
    expect(result.totalYears).toBeCloseTo(3.91, 1);
    expect(result.ranges.length).toBe(1);
  });

  it('handles Present as current date', () => {
    const result = computeExperienceDuration(['Jan 2020 - Present']);
    const now = new Date();
    const expectedMonths = (now.getFullYear() - 2020) * 12 + (now.getMonth() - 0);
    expect(result.totalMonths).toBe(expectedMonths);
    expect(result.ranges[0].isPresent).toBe(true);
  });

  it('merges overlapping ranges without double counting', () => {
    const result = computeExperienceDuration([
      'Jan 2020 - Dec 2022',
      'Jan 2021 - Dec 2023',
    ]);
    // Merged: Jan 2020 - Dec 2023 = 47 months
    expect(result.totalMonths).toBe(47);
    expect(result.ranges.length).toBe(1);
  });

  it('merges adjacent ranges (no gap)', () => {
    const result = computeExperienceDuration([
      'Jan 2020 - Dec 2021',
      'Jan 2022 - Dec 2023',
    ]);
    // Adjacent: Dec 2021 -> Jan 2022 is consecutive
    // Merged: Jan 2020 - Dec 2023 = 47 months
    expect(result.totalMonths).toBe(47);
    expect(result.ranges.length).toBe(1);
  });

  it('keeps separate ranges when there is a gap', () => {
    const result = computeExperienceDuration([
      'Jan 2020 - Dec 2020',
      'Jan 2022 - Dec 2022',
    ]);
    // Each is 11 months difference, gap of 2021
    expect(result.totalMonths).toBe(22);
    expect(result.ranges.length).toBe(2);
  });

  it('handles Current as present', () => {
    const result = computeExperienceDuration(['Mar 2019 - Current']);
    expect(result.ranges[0].isPresent).toBe(true);
    expect(result.totalMonths).toBeGreaterThan(0);
  });

  it('returns correct totalYearsRounded', () => {
    const result = computeExperienceDuration(['Jan 2020 - Dec 2023']); // 47 months
    expect(result.totalYearsRounded).toBe(3.9);
  });

  it('handles bare year ranges', () => {
    const result = computeExperienceDuration(['2020 - 2023']);
    // Bare years: start = Jan 2020, end = Jan 2023 = 36 months
    expect(result.totalMonths).toBe(36);
  });
});

// ============================================================================
// Bug 2 - Right-aligned experience & education dates (resumeParser)
// ============================================================================

import { parseResume, type PdfTextItem } from '../src/lib/analysis/resumeParser';

const pdfItem = (str: string, x: number, y: number, page = 1): PdfTextItem => ({
  text: str,
  x,
  y,
  width: Math.max(str.length * 6, 40),
  height: 12,
  fontName: 'Arial',
  isBold: false,
  hasEOL: false,
  page,
});

describe('Bug 2 - Right-aligned dates', () => {
  const basePdfItems: PdfTextItem[] = [
    pdfItem('John Doe', 50, 260, 1), // name (lineIndex 0)
    pdfItem('email@domain.com | +91-XXXXXXXXXX', 50, 240, 1), // contact (lineIndex 1)
    pdfItem('EXPERIENCE', 50, 220, 1), // section heading (lineIndex 2 -> detected as title)
  ];

  it('extracts right-aligned date into workExperience[].date (positional pdfItems mode)', () => {
    const pdfItems: PdfTextItem[] = [
      ...basePdfItems,
      pdfItem('Senior Full-Stack Developer | Remote Co', 50, 180, 1), // role text ends ~x=260
      pdfItem('Mar 2026 – Present', 400, 180, 1), // right-aligned date, clear gap -> not merged
    ];
    const parsed = parseResume('', pdfItems);
    const exps = parsed.workExperience;
    expect(exps.length).toBe(1);
    expect(exps[0].date).toBe('Mar 2026 – Present');
    // Date stripped from jobTitle
    expect(exps[0].jobTitle).not.toContain('Mar 2026');
    expect(exps[0].jobTitle).not.toContain('Present');
    expect(exps[0].jobTitle).toContain('Full-Stack');
  });

  it('extracts right-aligned education date in positional mode', () => {
    const pdfItems: PdfTextItem[] = [
      ...basePdfItems,
      pdfItem('EDUCATION', 50, 200, 1),
      pdfItem('State University', 50, 160, 1), // school name, ends ~x=130
      pdfItem('2020 - 2024', 400, 160, 1), // right-aligned date, clear gap -> not merged
    ];
    const parsed = parseResume('', pdfItems);
    const edus = parsed.education;
    expect(edus.length).toBe(1);
    expect(edus[0].date).toBe('2020 - 2024');
    expect(edus[0].school).toContain('State University');
  });
});
