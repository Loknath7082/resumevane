import { describe, it, expect } from 'vitest';
import { computeATSScore, getScoreColor, getSubScoreLabel } from '../src/lib/analysis/atsScore';

describe('atsScore - computeATSScore', () => {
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
    expect(result.sub_scores.date_consistency).toBe(50); // named_year vs bare-year mix
    expect(result.sub_scores.section_completeness).toBe(100);
    // Fixture provides email+phone only → 2/6 = ~33; rounded to nearest tenth = 33.3 → 33?
    expect(result.sub_scores.contact_essentials).toBe(50); // email+phone only → 50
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
    expect(getSubScoreLabel('parseability_readability')).toBe('Parseability & Readability');
    expect(getSubScoreLabel('impact_language_quality')).toBe('Impact & Language Quality');
  });
});