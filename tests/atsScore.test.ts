import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  computeATSScore,
  getScoreColor,
  getSubScoreLabel,
  normalizeResumeText,
  computeGarbageGlyphRatio,
  hasGarbageFonts,
} from '../src/lib/analysis/atsScore';
import { hasDateInconsistencies } from '../src/lib/analysis/dateNormalizer';
import { parseResume, getLogicalBullets } from '../src/lib/analysis/resumeParser';
import { groupPdfItemsIntoLines, reorderTextItemsByColumn } from '@/components/islands/PDFExtractor';
import { detectSlop, hasQuantifiedMetric, getMetricEligibleLogicalBullets } from '../src/lib/algorithms/slopRules';

// The personal Loknath resume PDF is gitignored (never committed). Guard the
// tests that read it so they run locally where the file exists and skip cleanly
// on GitHub Actions where it is absent.
const hasLoknathPdf = existsSync('tests/fixtures/resumes/Loknath_Patel_Resume.pdf');

describe('atsScore - computeATSScore', () => {
  it('normalizes all supported bullets and ligatures and removes counted replacement glyphs', () => {
    const raw = '\uf0b7 \uf0a7 \uf076 \uf0d8 ✔ ► ➤ ▪ ▸ ﬁlter ﬂow ﬀ ﬃ ﬄ \ufffd';
    expect(computeGarbageGlyphRatio(raw)).toBe(1 / raw.length);
    const clean = normalizeResumeText(raw);
    expect(clean).toBe('• • • • • • • • • filter flow ff ffi ffl ');
    expect(clean).not.toMatch(/[\uf0b7\ufffd]/);
  });

  // Sample valid resume with all sections
  const validResume = {
    personalInfo: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+1-555-0100',
      title: 'Senior Software Engineer',
    },
    summary: 'Experienced software engineer with 5+ years...',
    workExperience: [
      {
        id: 1,
        title: 'Senior Software Engineer',
        company: 'Tech Corp',
        location: 'San Francisco, CA',
        years: 'Jan 2020 - Present',
        description: ['Led development of microservices', 'Improved performance by 40%'],
      },
    ],
    education: [
      {
        id: 1,
        institution: 'University of California',
        degree: 'B.S. Computer Science',
        years: '2014 - 2018',
      },
    ],
    additional: {
      technicalSkills: ['Python', 'JavaScript', 'AWS', 'Docker', 'Kubernetes'],
    },
    personalProjects: [{ name: 'Portfolio Site', descriptions: ['Built with React'] }],
    sectionMeta: [],
  };

  // Sample job keywords
  const jobKeywords = {
    role: 'Senior Software Engineer',
    required_skills: ['Python', 'AWS', 'Docker'],
    preferred_skills: ['Kubernetes', 'React'],
    keywords: ['microservices', 'agile', 'CI/CD'],
  };

  it('returns high score for well-matched resume', () => {
    const result = computeATSScore(
      validResume,
      jobKeywords,
      85, // keyword_match
      ['React'], // missing_keywords
      ['Kubernetes'] // injectable_keywords
    );

    // With new 8-component weights, score adjusts slightly
    expect(result.overall_score).toBeGreaterThanOrEqual(70);
    expect(result.isValidResume).toBe(true);
    expect(result.sub_scores.keyword_match).toBe(85);
    expect(result.sub_scores.skills_coverage).toBeGreaterThanOrEqual(80);
    expect(result.sub_scores.title_match).toBe(100); // exact title in headline
    expect(result.sub_scores.section_completeness).toBe(100);
    // New sub-scores
    expect(result.sub_scores.contact_essentials).not.toBeNull();
    expect(result.sub_scores.parseability_readability).not.toBeNull();
    expect(result.sub_scores.impact_language_quality).not.toBeNull();
    expect(result.warningMessage).toBeUndefined();
  });

  it('returns low score for non-resume document', () => {
    const nonResume = {
      personalInfo: { name: 'Project Handoff' },
      // No contact, no experience, no education, no skills
    };

    const result = computeATSScore(
      nonResume,
      jobKeywords,
      10,
      ['Python', 'AWS'],
      []
    );

    expect(result.overall_score).toBeLessThan(35);
    expect(result.isValidResume).toBe(false);
    expect(result.warningMessage).toContain('doesn\'t look like a resume');
    expect(result.warningMessage).toContain('Contact Info');
    expect(result.warningMessage).toContain('Work Experience');
  });

  it('returns None for title_match when JD has no role', () => {
    const jobNoRole = { ...jobKeywords, role: '' };
    const result = computeATSScore(
      validResume,
      jobNoRole,
      50,
      [],
      []
    );

    expect(result.sub_scores.title_match).toBeNull();
  });

  it('returns None for date_consistency with fewer than 2 dates', () => {
    const resumeOneDate = {
      ...validResume,
      workExperience: [
        {
          id: 1,
          title: 'Engineer',
          company: 'Corp',
          years: '2020 - 2021',
          description: ['Did work'],
        },
      ],
      education: [], // Override to remove education date
    };

    const result = computeATSScore(
      resumeOneDate,
      jobKeywords,
      50,
      [],
      []
    );

    expect(result.sub_scores.date_consistency).toBeNull();
  });

  it('detects date consistency issues with mixed formats', () => {
    const resumeMixedDates = {
      ...validResume,
      workExperience: [
        {
          id: 1,
          title: 'Engineer',
          company: 'Corp A',
          years: 'Jan 2020 - Dec 2021',
          description: ['Work'],
        },
        {
          id: 2,
          title: 'Engineer',
          company: 'Corp B',
          years: '01/2022 - 12/2023',
          description: ['Work'],
        },
      ],
    };

    const result = computeATSScore(
      resumeMixedDates,
      jobKeywords,
      50,
      [],
      []
    );

    // Should detect mixed formats (named_year vs numeric)
    expect(result.sub_scores.date_consistency).not.toBeNull();
    expect(result.sub_scores.date_consistency).toBeLessThan(100);
  });

  it('detects perfect date consistency', () => {
    const resumeConsistentDates = {
      ...validResume,
      workExperience: [
        {
          id: 1,
          title: 'Engineer',
          company: 'Corp A',
          years: 'Jan 2020 - Dec 2021',
          description: ['Work'],
        },
        {
          id: 2,
          title: 'Engineer',
          company: 'Corp B',
          years: 'Jan 2022 - Dec 2023',
          description: ['Work'],
        },
      ],
      education: [], // Override to remove education date (bare year)
    };

    const result = computeATSScore(
      resumeConsistentDates,
      jobKeywords,
      50,
      [],
      []
    );

    expect(result.sub_scores.date_consistency).toBe(100);
  });

  it('computes section completeness correctly', () => {
    const incompleteResume = {
      personalInfo: { email: 'test@test.com' },
      workExperience: [{ title: 'Eng', company: 'Corp', years: '2020', description: [] }],
      // Missing education, skills, summary
    };

    const result = computeATSScore(
      incompleteResume,
      jobKeywords,
      50,
      [],
      []
    );

    // Contact + Experience = 2/5 sections = 40%
    expect(result.sub_scores.section_completeness).toBe(40);
  });

  it('weights redistribute when components are None', () => {
    const jobNoRole = { ...jobKeywords, role: '' };
    const resumeOneDate = {
      ...validResume,
      workExperience: [{ title: 'Eng', company: 'Corp', years: '2020', description: [] }],
    };

    const result = computeATSScore(
      resumeOneDate,
      jobNoRole,
      80,
      [],
      []
    );

    // title_match and date_consistency are None
    // Remaining weights: keyword_match(0.40) + skills_coverage(0.20) + section_completeness(0.15) = 0.75
    // Overall should be weighted average of available components
    expect(result.overall_score).toBeGreaterThan(0);
  });

  it('orders missing keywords by JD posting order', () => {
    const jobWithOrder = {
      ...jobKeywords,
      required_skills: ['Python', 'AWS', 'Docker'],
      preferred_skills: ['Kubernetes'],
      keywords: ['microservices', 'agile'],
    };

    const result = computeATSScore(
      validResume,
      jobWithOrder,
      50,
      ['Kubernetes', 'React', 'Python', 'agile'], // unordered
      []
    );

    // Should be ordered by JD posting order: Python (required), Kubernetes (preferred), 
    // agile (keyword), React (unknown - alphabetically last)
    expect(result.missing_keywords[0]).toBe('Python');
    expect(result.missing_keywords[1]).toBe('Kubernetes');
    expect(result.missing_keywords[2]).toBe('agile');
    expect(result.missing_keywords[3]).toBe('React');
  });

  it('generates actionable recommendations', () => {
    const result = computeATSScore(
      validResume,
      jobKeywords,
      40, // low keyword match
      ['Python', 'AWS'],
      ['Docker']
    );

    expect(result.recommendations.length).toBeGreaterThan(0);
    // Should mention missing keywords
    expect(result.recommendations.some(r => r.includes('missing keywords'))).toBe(true);
    // Should mention injectable keywords
    expect(result.recommendations.some(r => r.includes('master resume'))).toBe(true);
  });

  it('recommends title match when not in headline', () => {
    const resumeNoTitle = {
      ...validResume,
      personalInfo: { ...validResume.personalInfo, title: 'Software Developer' },
    };

    const result = computeATSScore(
      resumeNoTitle,
      jobKeywords,
      80,
      [],
      []
    );

    expect(result.recommendations.some(r => r.includes('exact job title'))).toBe(true);
  });

  it('returns null for JD-dependent sub-scores when no JD is provided', () => {
    const noJd = { ...jobKeywords, role: '', required_skills: [], preferred_skills: [], keywords: [] };
    const result = computeATSScore(validResume, noJd, null, [], []);

    expect(result.sub_scores.keyword_match).toBeNull();
    expect(result.sub_scores.skills_coverage).toBeNull();
    expect(result.sub_scores.title_match).toBeNull();
    // Resume-only dimensions still scored
    expect(result.sub_scores.section_completeness).not.toBeNull();
    expect(result.sub_scores.contact_essentials).not.toBeNull();
    expect(result.sub_scores.parseability_readability).not.toBeNull();
    expect(result.sub_scores.impact_language_quality).not.toBeNull();
    expect(result.sub_scores.date_consistency).not.toBeNull();
  });

  it('redistributes ATS_WEIGHTS across resume-only dimensions when no JD is provided', () => {
    const noJd = { ...jobKeywords, role: '', required_skills: [], preferred_skills: [], keywords: [] };
    const result = computeATSScore(validResume, noJd, null, [], []);

    // keyword_match (0.25) + skills_coverage (0.15) + title_match (0.10) = 0.50 weight redistributed
    // Remaining: section_completeness 0.15 + date_consistency 0.10 + contact_essentials 0.10 +
    //   parseability_readability 0.10 + impact_language_quality 0.05 = 0.50
    // validResume: section_completeness=100, contact_essentials=100, parseability_readability=?, impact=?, date_consistency: 2 dates both 'named_year' format → 100
    expect(result.sub_scores.date_consistency).toBe(50); // named_year vs numeric-range mix
    expect(result.sub_scores.section_completeness).toBe(100);
    // Fixture provides email+phone only → 2/6 = 33.3 (portfolio no longer
    // matches email domains per the tightened PORTFOLIO_RE).
    expect(result.sub_scores.contact_essentials).toBe(33.3);
    // Weight redistributed across resume-only dimensions: no longer dragged to 25-35
    expect(result.overall_score).toBeGreaterThan(35);
    expect(result.recommendations.some(r => r.includes('missing keywords'))).toBe(false);
    expect(result.recommendations.some(r => r.includes('Skills section'))).toBe(false);
  });
});

describe('atsScore - getScoreColor', () => {
  it('returns green for >= 80', () => {
    expect(getScoreColor(80)).toBe('green');
    expect(getScoreColor(100)).toBe('green');
  });

  it('returns amber for 60-79', () => {
    expect(getScoreColor(60)).toBe('amber');
    expect(getScoreColor(79)).toBe('amber');
  });

  it('returns red for < 60', () => {
    expect(getScoreColor(59)).toBe('red');
    expect(getScoreColor(0)).toBe('red');
  });

  it('returns gray for null', () => {
    expect(getScoreColor(null)).toBe('gray');
  });
});

describe('atsScore - getSubScoreLabel', () => {
  it('returns human-readable labels', () => {
    expect(getSubScoreLabel('keyword_match')).toBe('Keyword Match');
    expect(getSubScoreLabel('skills_coverage')).toBe('Skills Coverage');
    expect(getSubScoreLabel('title_match')).toBe('Title Match');
    expect(getSubScoreLabel('section_completeness')).toBe('Section Completeness');
    expect(getSubScoreLabel('date_consistency')).toBe('Date Consistency');
    expect(getSubScoreLabel('contact_essentials')).toBe('Contact & Essentials');
    expect(getSubScoreLabel('parseability_readability')).toBe('Formatting & Readability');
    expect(getSubScoreLabel('impact_language_quality')).toBe('Impact & Language Quality');
  });
});

describe('atsScore - MS Word PUA bullet normalization', () => {
  const jobKeywords = {
    role: 'Software Engineer',
    required_skills: ['React', 'Node.js'],
    preferred_skills: [],
    keywords: [],
  };

  it('normalizes PUA/unicode bullets to • and collapses intra-line spacing', () => {
    expect(normalizeResumeText('Lead \uF0B7  Built x   \uF0A7  Led y')).toBe('Lead • Built x • Led y');
    expect(normalizeResumeText('● one\n\n○ two\t\tthree')).toBe('• one\n\n• two three');
    expect(normalizeResumeText('\uF0D8\uF0FC\u25AA\u25B8\u25BA\u2023\u2043\u2219')).toBe('••••••••');
  });

  it('detects Wingdings \uF0B7 bullets: non-zero bullets, metrics, and action verbs', () => {
    const resume = {
      personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210', location: '' },
      summary: `Customer-focused engineer.\n\uF0B7 Built and launched customer-facing features increasing revenue by 25%.\n\uF0A7 Led a team of 4 engineers and reduced latency by 40%.\n\uF076 Improved CI/CD pipelines, cutting deployment time in half.`,
      workExperience: [{ title: 'Software Engineer', company: 'Tech Corp', years: 'Jan 2020 - Mar 2023', description: [] }],
      education: [{ institution: 'University', degree: 'B.Tech', years: '2016 - 2020' }],
      additional: { technicalSkills: ['React', 'Node.js'] },
      sectionMeta: [],
    };

    const result = computeATSScore(resume, jobKeywords, 50, [], []);

    expect(result.isValidResume).toBe(true);
    expect(result.breakdown.parseability_readability.bulletCount).toBeGreaterThan(0);
    expect(result.breakdown.parseability_readability.bulletsWithMetrics).toBeGreaterThan(0);
    expect(result.breakdown.impact_language_quality.strongActionVerbs).toBeGreaterThan(0);
    expect(result.sub_scores.parseability_readability).toBeGreaterThan(0);
  });
});

describe('atsScore - Indian location detection', () => {
  const jobKeywords = {
    role: 'Engineer',
    required_skills: [],
    preferred_skills: [],
    keywords: [],
  };

  const baseResume = {
    personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210', location: '' },
    workExperience: [{ title: 'Engineer', company: 'C', years: '2020 - 2021', description: [] }],
    education: [],
    additional: { technicalSkills: [] },
    sectionMeta: [],
  };

  it('detects "Chhatarpur M.P. , India." as a valid location', () => {
    const resume = { ...baseResume, summary: 'Chhatarpur M.P. , India.' };
    const result = computeATSScore(resume, jobKeywords, 50, [], []);

    expect(result.breakdown.contact_essentials.hasLocation).toBe(true);
    expect(result.sub_scores.contact_essentials).toBeGreaterThan(0);
  });

  it('detects dotted state abbreviations and "Current Location: Chhatarpur"', () => {
    for (const locationText of [
      'Chhatarpur M.P., India.',
      'Current Location: Chhatarpur',
      'Pune M.H. India.',
      'Hyderabad T.N. , India.',
    ]) {
      const resume = { ...baseResume, summary: locationText };
      const result = computeATSScore(resume, jobKeywords, 50, [], []);
      expect(result.breakdown.contact_essentials.hasLocation, locationText).toBe(true);
    }
  });
});

describe('atsScore - date consistency single format', () => {
  const jobKeywords = {
    role: 'Engineer',
    required_skills: [],
    preferred_skills: [],
    keywords: [],
  };

  it('does not flag inconsistent dates when only one date format is used', () => {
    expect(hasDateInconsistencies('Jan 2020 - Mar 2023\nJan 2021 - Dec 2022')).toBe(false);
    expect(hasDateInconsistencies('No dates at all')).toBe(false);

    const resume = {
      personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210' },
      summary: 'Engineer.',
      workExperience: [
        { title: 'Engineer', company: 'A', years: 'Jan 2020 - Mar 2023', description: [] },
        { title: 'Senior Engineer', company: 'B', years: 'Jan 2021 - Dec 2022', description: [] },
      ],
      education: [{ institution: 'University', degree: 'B.Tech', years: 'Jan 2016 - Dec 2019' }],
      additional: { technicalSkills: [] },
      sectionMeta: [],
    };

    const result = computeATSScore(resume, jobKeywords, 50, [], []);
    expect(result.sub_scores.date_consistency).toBe(100);
  });
});

describe('atsScore - word count & section completeness consistency', () => {
  const jobKeywords = {
    role: 'Engineer',
    required_skills: [],
    preferred_skills: [],
    keywords: [],
  };

  it('computes word count identically to the top banner rule and sections on the same 5/5 rule', () => {
    const resume = {
      personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210', location: 'Chhatarpur M.P. , India.' },
      summary: 'Engineer.',
      workExperience: [{ title: 'Engineer', company: 'C', years: '2020 - 2021', description: [] }],
      education: [{ institution: 'University', degree: 'B.Tech', years: '2016 - 2020' }],
      additional: { technicalSkills: ['React', 'Node.js'] },
      sectionMeta: [],
    };

    const result = computeATSScore(resume, jobKeywords, 50, [], []);

    // Top banner rule: split on whitespace — identical to Parseability & Readability
    const textBits = [
      resume.personalInfo.email,
      resume.personalInfo.phone,
      resume.personalInfo.location,
      resume.summary,
      ...resume.workExperience.flatMap((e) => [e.title, e.company, e.years, ...e.description]),
      ...resume.education.flatMap((e) => [e.institution, e.degree, e.years]),
      ...resume.additional.technicalSkills,
    ];
    const bannerRuleWords = textBits.join(' ').trim().split(/\s+/).filter(Boolean).length;
    expect(result.breakdown.parseability_readability.wordCount).toBe(bannerRuleWords);

    // Section completeness: contact (1) + 3 content sections = 4/5 = 80 — the
    // same denominator the ATS Section Check card uses ("4 of 5 sections").
    expect(result.sub_scores.section_completeness).toBe(80);
  });
});

describe('atsScore - Overleaf/LaTeX ligature normalization (NFKC)', () => {
  it('converts ﬁ ﬂ ﬄ ligatures to ASCII fi fl ff', () => {
    expect(normalizeResumeText('Proﬁcient in Workﬂow & oﬄine systems')).toBe(
      'Proficient in Workflow & offline systems',
    );
  });
});

describe('atsScore - Canva spaced-caps section detection', () => {
  it('detects spaced-caps headings (E X P E R I E N C E, E D U C A T I O N, S K I L L S) as sections', () => {
    const text = `John Doe
john@example.com

E X P E R I E N C E
Software Engineer, TechCorp (2020 - 2024)

E D U C A T I O N
B.S. Computer Science, State University (2016 - 2020)

S K I L L S
React, TypeScript, Node.js
`;

    const parsed = parseResume(text);
    const detected = parsed.detectedSectionNames;
    expect(detected).toContain('experience');
    expect(detected).toContain('education');
    expect(detected).toContain('skills');
  });

  it('does not mangle normal multi-word phrases', () => {
    expect(normalizeSectionNameViaParse('WORK EXPERIENCE')).toContain('work experience');
  });
});

describe('atsScore - garbage font / replacement char detection', () => {
  it('returns warning when replacement-char ratio >= 10%', () => {
    const dirty = 'A'.repeat(90) + '\uFFFD'.repeat(10); // exactly 10%
    expect(computeGarbageGlyphRatio(dirty)).toBe(0.10);
    expect(hasGarbageFonts(dirty)).toBe(true);
  });

  it('returns false on clean text', () => {
    expect(computeGarbageGlyphRatio('Clean resume text with no garbage.')).toBe(0);
    expect(hasGarbageFonts('Clean resume text with no garbage.')).toBe(false);
    expect(hasGarbageFonts('')).toBe(false);
  });

  it('returns false below the 10% threshold', () => {
    const mostlyClean = 'A'.repeat(95) + '\uFFFD'.repeat(5); // 5%
    expect(computeGarbageGlyphRatio(mostlyClean)).toBe(0.05);
    expect(hasGarbageFonts(mostlyClean)).toBe(false);
  });
});

// ============================================================================
// Bug 1 - PDF hyperlink annotation URLs feed contact essentials
// ============================================================================

describe('atsScore - Bug 1 PDF link-annotation contact detection', () => {
  const jobKeywords = { role: 'Engineer', required_skills: [], preferred_skills: [], keywords: [] };
  const baseResume = {
    personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210', location: '', linkedin: '', github: '', website: '' },
    workExperience: [{ title: 'Engineer', company: 'C', years: 'Jan 2020 - Mar 2023', description: [] }],
    education: [],
    additional: { technicalSkills: [] },
    sectionMeta: [],
  };

  it('detects LinkedIn from PDF link-annotation URL even when absent from plain text', () => {
    const result = computeATSScore(
      { ...baseResume, personalInfo: { ...baseResume.personalInfo, linkedin: '' } },
      jobKeywords,
      null, [], [],
      undefined,
      ['https://linkedin.com/in/ravi'],
    );
    expect(result.breakdown.contact_essentials.hasLinkedIn).toBe(true);
    expect(result.sub_scores.contact_essentials).toBeGreaterThan(0);
  });

  it('detects GitHub and Portfolio from PDF link-annotation URLs', () => {
    const result = computeATSScore(
      baseResume,
      jobKeywords,
      null, [], [],
      undefined,
      ['https://github.com/ravi', 'https://ravi-portfolio.vercel.app'],
    );
    expect(result.breakdown.contact_essentials.hasGitHub).toBe(true);
    expect(result.breakdown.contact_essentials.hasPortfolio).toBe(true);
  });

  it('two same-format right-aligned dates yield valid Date Consistency (not null / "Needs 2+ dates")', () => {
    const resumeWithTwoDates = {
      ...baseResume,
      workExperience: [
        { title: 'Engineer', company: 'A', years: 'Mar 2026 – Present', description: [] },
        { title: 'Senior Engineer', company: 'B', years: 'Jun 2023 – Mar 2026', description: [] },
      ],
    };
    const result = computeATSScore(resumeWithTwoDates, jobKeywords, null, [], [], undefined, []);
    expect(result.sub_scores.date_consistency).not.toBeNull();
    expect(result.sub_scores.date_consistency).toBe(100); // both named_year format -> consistent
    expect(result.breakdown.date_issues.missingDates.length).toBe(0);
  });

  it('does not flag projects without dates as Missing Dates (Bug 1a)', () => {
    const resumeWithUndatedProjects = {
      ...baseResume,
      workExperience: [
        { title: 'Engineer', company: 'A', years: 'Mar 2026 – Present', description: [] },
        { title: 'Senior Engineer', company: 'B', years: 'Jun 2023 – Mar 2026', description: [] },
      ],
      personalProjects: [
        { name: 'Open Source Tool', date: '', descriptions: [] },
        { name: 'Portfolio Site', date: undefined, descriptions: [] },
      ],
    };
    const result = computeATSScore(
      resumeWithUndatedProjects,
      jobKeywords,
      null, [], [],
      undefined, [],
    );
    // Projects without dates must NOT produce Missing Dates warnings.
    expect(result.breakdown.date_issues.missingDates.length).toBe(0);
    expect(result.sub_scores.date_consistency).toBe(100);
  });
});

// Helper used by the "does not mangle normal multi-word phrases" test.
function normalizeSectionNameViaParse(heading: string): string {
  const text = `John Doe
john@example.com

${heading}
Software Engineer, TechCorp (2020 - 2024)

E D U C A T I O N
B.S. Computer Science, State University (2016 - 2020)
`;

  return parseResume(text).detectedSectionNames.join(' ');
}

// ============================================================================
// Bug 2 - Single source of truth: all four "missing metrics" counts identical
// ============================================================================

describe.skipIf(!hasLoknathPdf)('Bug 2 - missing-metrics single source of truth (Loknath_Patel_Resume.pdf)', () => {
  const noJd = { role: '', required_skills: [], preferred_skills: [], keywords: [] };

  async function parseLoknath() {
    const pdf = await getDocument({
      data: new Uint8Array(readFileSync('tests/fixtures/resumes/Loknath_Patel_Resume.pdf')),
    }).promise;
    let text = '';
    const positions: Array<{
      text: string;
      x: number;
      y: number;
      width: number;
      height: number;
      fontName: string;
      isBold: boolean;
      hasEOL: boolean;
      page: number;
    }> = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const ordered = reorderTextItemsByColumn(
        content.items.filter((item) => 'str' in item) as Parameters<typeof reorderTextItemsByColumn>[0],
        page.getViewport({ scale: 1 }).width,
      );
      text += groupPdfItemsIntoLines(ordered).map((line) => line.text).join('\n') + '\n';
      positions.push(
        ...ordered.map((item) => ({
          text: item.str,
          x: item.transform[4]!,
          y: item.transform[5]!,
          width: item.width,
          height: item.height,
          fontName: item.fontName,
          isBold: false,
          hasEOL: item.hasEOL,
          page: p,
        })),
      );
    }
    await pdf.destroy();
    return { text, positions };
  }

  function buildRefinedResume(resumeText: string, parsed: any) {
    const personalInfo = {
      email: parsed.profile.email,
      phone: parsed.profile.phone,
      location: parsed.profile.location,
      linkedin:
        parsed.profile.url && /linkedin\.com/i.test(parsed.profile.url)
          ? parsed.profile.url
          : '',
      github:
        parsed.profile.url && /github\.com/i.test(parsed.profile.url)
          ? parsed.profile.url
          : '',
      website:
        parsed.profile.url && !/linkedin\.com|github\.com/i.test(parsed.profile.url)
          ? parsed.profile.url
          : '',
    };
    return {
      personalInfo,
      workExperience: parsed.workExperience,
      education: parsed.education,
      personalProjects: parsed.projects,
      additional: { technicalSkills: parsed.skills.featuredSkills },
      summary: parsed.profile.summary,
    };
  }

  it('prints all four missing-metrics counts side by side and verifies they are identical', async () => {
    const { text, positions } = await parseLoknath();
    const parsed = parseResume(text, positions);
    const refined = buildRefinedResume(text, parsed);
    const logicalBullets = getLogicalBullets(parsed);

    // 1. ATS Readability missing metrics (score & breakdown share logicalBullets).
    const result = computeATSScore(refined, noJd, null, [], [], text, [], logicalBullets);
    const { bulletCount, bulletsWithMetrics } = result.breakdown.parseability_readability;
    const atsMissing = bulletCount - bulletsWithMetrics;

    // 2. Weak & Robotic Phrases missing-metrics (slopRules detectSlop).
    // 3. Free AI Prompt missing-metrics (buildFreePrompt receives the same slopSignals).
    const slopSignals = detectSlop(text, parsed);
    const slopMissing = slopSignals.find((s) => s.type === 'missing-metrics')?.count ?? 0;

    // 4. Workspace unquantifiedBullets count (same logical bullets + metric rule).
    const eligible = getMetricEligibleLogicalBullets(logicalBullets);
    const workspaceUnquantified = eligible.filter((b) => !hasQuantifiedMetric(b)).length;

    console.log(
      `LOKNATH missing-metrics counts | ATS Readability: ${atsMissing} | Weak & Robotic Phrases: ${slopMissing} | Free AI Prompt: ${slopMissing} | Workspace unquantifiedBullets: ${workspaceUnquantified}`,
    );

    expect(atsMissing).toBe(slopMissing);
    expect(slopMissing).toBe(workspaceUnquantified);
    expect(atsMissing).toBe(workspaceUnquantified);
  });
});

describe('atsScore - Date Consistency N/A parity', () => {
  const jobKeywords = { role: 'Engineer', required_skills: [], preferred_skills: [], keywords: [] };

  it('is N/A (null), never 0/100, when fewer than 2 calendar dates exist', () => {
    const resumeNoDates = {
      personalInfo: { email: 'ravi@example.com', phone: '+91 98765 43210', location: '' },
      workExperience: [{ title: 'Engineer', company: 'Corp', description: [] }],
      education: [],
      additional: { technicalSkills: [] },
      sectionMeta: [],
    };

    const result = computeATSScore(resumeNoDates, jobKeywords, null, [], []);

    // Source of truth shared by the top card and the accordion: null => N/A.
    expect(result.sub_scores.date_consistency).toBeNull();
    // The breakdown raw value is 0 only because null is coalesced; the UI must
    // render N/A (not 0/100) whenever sub_scores.date_consistency is null.
    expect(result.breakdown.date_consistency.score).toBe(0);
    expect(result.breakdown.date_consistency.detectedDates).toEqual([]);
    expect(result.breakdown.date_consistency.consistent).toBe(false);
  });
});
