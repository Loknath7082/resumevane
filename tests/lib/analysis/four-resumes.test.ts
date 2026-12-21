import { describe, it, expect } from 'vitest';

import { parseResume, validateResumeWithParser } from '@/lib/analysis/resumeParser';
import { computeATSScore } from '@/lib/analysis/atsScore';
import { detectSlop } from '@/lib/algorithms/slopRules';

const noJd = { role: '', required_skills: [], preferred_skills: [], keywords: [] };

/**
 * Build the scoring input the same way Workspace.tsx does (parser -> refinedResume).
 */
function buildRefinedResume(resumeText: string) {
  const parsed = parseResume(resumeText);
  const personalInfo = {
    email: parsed.profile.email,
    phone: parsed.profile.phone,
    location: parsed.profile.location,
    linkedin:
      parsed.profile.url && /linkedin\.com/i.test(parsed.profile.url) ? parsed.profile.url : '',
    github:
      parsed.profile.url && /github\.com/i.test(parsed.profile.url) ? parsed.profile.url : '',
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

describe('four-resume regression - Phase 1 accuracy', () => {
  // ------------------------------------------------------------------
  // 1. Indian MS-Word non-tech resume
  // ------------------------------------------------------------------
  describe('Fixture 1: Indian MS-Word non-tech resume', () => {
    const resumeText = `Rohan Verma
rohan.verma@gmail.com
+91 9876543210
• Chhatarpur M.P. , India.

E X P E R I E N C E
Trainee Engineer Projects (15 Nov. 2025 – Present)
Apex Solar Energy Ltd.
• Managing vendor relationships across solar project sites.
• Leading on-site installation and commissioning of solar panels.
• Coordinating delivery schedules with suppliers and contractors
  to ensure on-time delivery of solar equipment.
• Monitoring daily generation and inverter performance.
• Collaborating with civil and electrical teams for quality norms.
• Developing inspection checklists for project quality standards.
• Designing site layout plans for solar arrays.
• Optimizing material usage to reduce wastage.
• Implementing safety protocols at construction sites.

E D U C A T I O N
Sr.No Education University/Board YearofPassing Percentages
Government Polytechnic College Diploma in Electrical Engineering 2024 78%

S K I L L S
Word, Excel, PowerPoint, Outlook
`;

    const parsed = parseResume(resumeText);
    const refined = buildRefinedResume(resumeText);
    const result = computeATSScore(refined, noJd, null, [], [], resumeText);
    const slop = detectSlop(resumeText);

    it('detects the experience, education and skills sections via kerned headings', () => {
      const detected = parsed.detectedSectionNames;
      expect(detected).toContain('experience');
      expect(detected).toContain('education');
      expect(detected).toContain('skills');
    });

    it('parses location and reports hasLocation true', () => {
      expect(result.breakdown.contact_essentials.hasLocation).toBe(true);
    });

    it('does not treat the gmail address or any abbreviation as a portfolio URL', () => {
      expect(result.breakdown.contact_essentials.hasPortfolio).toBe(false);
      expect(parsed.profile.url).not.toMatch(/gmail/);
    });

    it('counts -ing gerunds as strong action verbs (>= 5)', () => {
      expect(result.breakdown.impact_language_quality.strongActionVerbs).toBeGreaterThanOrEqual(5);
    });

    it('reports section_completeness 80 matching 4 of 5 sections', () => {
      expect(result.sub_scores.section_completeness).toBe(80);
      const validation = validateResumeWithParser(resumeText);
      expect(validation.foundSections.length).toBe(4); // Contact + Work Exp + Education + Skills
    });

    it('does not list Trainee Engineer Projects, Sr.No or "Unknown entry" as missing dates', () => {
      const missing = result.breakdown.date_issues.missingDates.map((d) => d.entry);
      expect(missing).not.toContain('Trainee Engineer Projects');
      expect(missing).not.toContain('Sr.No');
      expect(missing).not.toContain('Unknown entry');
      expect(missing.find((e) => e === 'Unknown entry')).toBeUndefined();
    });

    it('detectSlop does not flag the address bullet or wrapped continuation lines', () => {
      const missingMetrics = slop.find((s) => s.type === 'missing-metrics');
      const flaggedText = [
        ...(missingMetrics?.matchedPhrases ?? []),
        ...(missingMetrics?.contextLines ?? []),
      ].join(' ');
      expect(flaggedText).not.toContain('Chhatarpur');
      expect(flaggedText).not.toContain('to ensure on-time delivery');
      const repeated = slop.find((s) => s.type === 'repeated-verbs');
      const repeatedText = [...(repeated?.matchedPhrases ?? []), ...(repeated?.contextLines ?? [])].join(' ');
      expect(repeatedText).not.toContain('project');
      expect(repeatedText).not.toContain('chhatarpur');
    });
  });

  // ------------------------------------------------------------------
  // 2. Clean Tech SWE resume + JD
  // ------------------------------------------------------------------
  describe('Fixture 2: Clean Tech SWE resume + JD', () => {
    const resumeText = `Rohan Verma
rohan.verma@gmail.com
+91 9876543210
Chhatarpur, M.P., India
https://rohan.dev
linkedin.com/in/rohanverma
github.com/rohanverma

SUMMARY
Software Engineer with 5+ years building web applications.

E X P E R I E N C E
Senior Software Engineer (Jan 2020 – Present)
TechFlow Solutions
• Built and launched customer-facing features increasing revenue by 25%.
• Led a team of 4 engineers and reduced latency by 40%.
• Designed REST APIs handling 1M+ requests/day.

S K I L L S
React, TypeScript, Node.js, AWS, Docker

E D U C A T I O N
B.Tech Computer Science, State University (Jan 2015 – Dec 2019)

P R O J E C T S
Portfolio Dashboard (Jan 2023 – Present)
• Built with React and Node.js, deployed on vercel.app.
`;

    // Structured scoring input with .years dates so date consistency can be
    // evaluated (mirrors parser output but keeps dates in .years).
    const refined = {
      personalInfo: {
        name: 'Rohan Verma',
        email: 'rohan.verma@gmail.com',
        phone: '+91 9876543210',
        location: 'Chhatarpur, M.P., India',
        website: 'https://rohan.dev',
        linkedin: 'linkedin.com/in/rohanverma',
        github: 'github.com/rohanverma',
      },
      workExperience: [
        {
          company: 'TechFlow Solutions',
          title: 'Senior Software Engineer',
          years: 'Jan 2020 – Present',
          description: [
            'Built and launched customer-facing features increasing revenue by 25%.',
            'Led a team of 4 engineers and reduced latency by 40%.',
            'Designed REST APIs handling 1M+ requests/day.',
          ],
        },
      ],
      education: [
        {
          institution: 'State University',
          degree: 'B.Tech Computer Science',
          years: 'Jan 2015 – Dec 2019',
        },
      ],
      personalProjects: [
        {
          name: 'Portfolio Dashboard',
          years: 'Jan 2023 – Present',
          descriptions: ['Built with React and Node.js, deployed on vercel.app.'],
        },
      ],
      additional: { technicalSkills: ['React', 'TypeScript', 'Node.js', 'AWS', 'Docker'] },
      summary: 'Software Engineer with 5+ years building web applications.',
    };

    const parsed = parseResume(resumeText);
    const result = computeATSScore(
      refined,
      { role: 'Software Engineer', required_skills: ['React', 'Node.js'], preferred_skills: ['AWS'], keywords: [] },
      80,
      [],
      [],
    );

    it('detects all sections including projects via kerned headings', () => {
      const detected = parsed.detectedSectionNames;
      expect(detected).toContain('experience');
      expect(detected).toContain('education');
      expect(detected).toContain('skills');
      expect(detected).toContain('projects');
    });

    it('reports section_completeness 100 (5 of 5)', () => {
      expect(result.sub_scores.section_completeness).toBe(100);
    });

    it('detects the portfolio URL and excludes LinkedIn/GitHub profiles', () => {
      expect(result.breakdown.contact_essentials.hasPortfolio).toBe(true);
    });

    it('scores keyword match when a JD is provided', () => {
      expect(result.sub_scores.keyword_match).toBeGreaterThan(0);
    });

    it('reports date_consistency 100 for single-format dates', () => {
      expect(result.sub_scores.date_consistency).toBe(100);
    });
  });

  // ------------------------------------------------------------------
  // 3. Minimal / fresher resume (< 2 dates, no JD)
  // ------------------------------------------------------------------
  describe('Fixture 3: Minimal fresher resume (< 2 dates, no JD)', () => {
    const refined = {
      personalInfo: { email: 'fresher@example.com', phone: '+91 9000000000' },
      workExperience: [{ title: 'Intern', company: 'Acme', years: 'Jan 2025 – Present', description: [] }],
      education: [{ institution: 'College', degree: 'B.Sc', years: '' }],
      additional: { technicalSkills: [] },
      sectionMeta: [],
    };

    it('returns date_consistency null without crashing', () => {
      expect(() => computeATSScore(refined, noJd, null, [], [])).not.toThrow();
      const result = computeATSScore(refined, noJd, null, [], []);
      expect(result.sub_scores.date_consistency).toBeNull();
      expect(result.sub_scores.section_completeness).not.toBeNull();
    });
  });

  // ------------------------------------------------------------------
  // 4. Canva / Figma kerned resume
  // ------------------------------------------------------------------
  describe('Fixture 4: Canva / Figma kerned resume', () => {
    const resumeText = `Rohan Verma
rohan.verma@gmail.com
+91 9876543210
• Chhatarpur M.P. , India.

E X P E R I E N C E
Senior Software Engineer at TechCorp
Jan 2020 – Present
• Built a scalable platform that improved
  project quality norms and reduced latency.
• Led the migration to cloud infrastructure.

E D U C A T I O N
B.Tech Computer Science at State University
2015 - 2019

S K I L L S
React, TypeScript, Node.js, AWS
`;

    const parsed = parseResume(resumeText);
    const slop = detectSlop(resumeText);

    it('detects kerned spaced-caps sections cleanly', () => {
      const detected = parsed.detectedSectionNames;
      expect(detected).toContain('experience');
      expect(detected).toContain('education');
      expect(detected).toContain('skills');
    });

    it('produces zero false slop flags on the address bullet or wrapped continuation lines', () => {
      const missingMetrics = slop.find((s) => s.type === 'missing-metrics');
      const flaggedText = [
        ...(missingMetrics?.matchedPhrases ?? []),
        ...(missingMetrics?.contextLines ?? []),
      ].join(' ');
      expect(flaggedText).not.toContain('Chhatarpur');
      expect(flaggedText).not.toContain('project quality norms');
      const repeated = slop.find((s) => s.type === 'repeated-verbs');
      const repeatedText = [...(repeated?.matchedPhrases ?? []), ...(repeated?.contextLines ?? [])].join(' ');
      expect(repeatedText).not.toContain('project');
      expect(repeatedText).not.toContain('chhatarpur');
    });
  });
});
