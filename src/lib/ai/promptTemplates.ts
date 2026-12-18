import type { SlopSignal } from '../algorithms/slopRules';

const BUZZWORDS = [
  'spearheaded',
  'leveraged',
  'synergized',
  'orchestrated',
  'delve',
  'tapestry',
  'realm',
  'unlock',
  'seamless',
  'holistic',
  'paradigm',
  'transformative',
];

const STAGED_OPENERS = [
  "in today's fast-paced world",
  'in the realm of',
  'delving into',
  'navigating the landscape',
];

const INFLATED_VERBS = ['single-handedly', 'revolutionized', 'pioneered'];

export type ExperienceLevel = 'fresher' | 'junior' | 'senior';

interface PromptContext {
  resume: string;
  jd: string;
  experienceLevel: ExperienceLevel;
  matchedKeywords: string[];
  slopSignals: SlopSignal[];
}

function buildBannedWordsSection(): string {
  const allBanned = [
    ...BUZZWORDS,
    ...INFLATED_VERBS,
    ...STAGED_OPENERS,
    'em-dash (—)',
    'reveal bridges (not just X but Y, it\'s not X it\'s Y, no X no Y no Z)',
    'forced triads (X, Y, and Z patterns)',
  ];
  return `- BANNED WORDS/PATTERNS: ${allBanned.join(', ')}`;
}

function buildKeywordInjectionSection(matchedKeywords: string[]): string {
  if (matchedKeywords.length === 0) return '';
  return `- KEYWORD INJECTION: Naturally incorporate these JD keywords: ${matchedKeywords.join(', ')}`;
}

function buildExperienceGuidance(experienceLevel: ExperienceLevel): string {
  switch (experienceLevel) {
    case 'fresher':
      return `- EXPERIENCE LEVEL: Fresher (0 years). Focus on: academic projects, internships, coursework, hackathons, learning agility, potential. Use Action Verb + Metric + Context + Outcome format even for academic work.`;
    case 'junior':
      return `- EXPERIENCE LEVEL: Junior (0-2 years). Focus on: early career contributions, specific technical skills, growth trajectory, mentorship received, measurable impact in first roles.`;
    case 'senior':
      return `- EXPERIENCE LEVEL: Senior (3+ years). Focus on: leadership, architecture decisions, team mentorship, business impact metrics, strategic initiatives, cross-functional collaboration.`;
  }
}

function buildIndianConventionsSection(): string {
  return `- INDIAN ENGLISH CONVENTIONS: Use LPA/CTC for compensation, notice period (30/60/90 days), relieving letter, joining bonus, variable pay, ESOPs. Format dates as MM/YYYY.`;
}

function buildFormatConstraints(): string {
  return `- FORMAT: Every bullet MUST follow: Action Verb + Metric + Context + Outcome. Example: "Reduced API latency 40% by implementing Redis caching for 1M+ daily requests."`;
}

function buildSystemPrompt(context: PromptContext): string {
  const { experienceLevel, matchedKeywords, slopSignals } = context;
  
  const slopGuidance = slopSignals.length > 0
    ? `\n- ANTI-SLOP RULES: The resume currently has these AI-slop signals: ${slopSignals.map(s => `${s.type} (${s.count})`).join(', ')}. Ensure output avoids ALL of these patterns.`
    : '';

  return `<system>
You are an expert resume writer for the Indian tech job market.
Constraints:
${buildBannedWordsSection()}
${buildFormatConstraints()}
${buildIndianConventionsSection()}
${buildExperienceGuidance(experienceLevel)}
${buildKeywordInjectionSection(matchedKeywords)}
${slopGuidance}
Output: JSON array of tailored bullets matching JD keywords.
</system>`;
}

function buildResumeSection(resume: string): string {
  return `<resume>
${resume}
</resume>`;
}

function buildJobDescriptionSection(jd: string): string {
  return `<job_description>
${jd}
</job_description>`;
}

function buildInstructionsSection(): string {
  return `<instructions>
Analyze the resume against the job description. Generate 5-8 tailored bullet points that:
1. Match the experience level guidance
2. Incorporate JD keywords naturally
3. Follow Action Verb + Metric + Context + Outcome format
4. Avoid all banned words and patterns
5. Use Indian English conventions
Return ONLY a JSON array of strings (the bullet points).
</instructions>`;
}

export function buildFreePrompt(resume: string, jd: string, experienceLevel: ExperienceLevel, matchedKeywords: string[] = [], slopSignals: SlopSignal[] = []): string {
  const context: PromptContext = { resume, jd, experienceLevel, matchedKeywords, slopSignals };
  
  return `${buildSystemPrompt(context)}

${buildResumeSection(resume)}

${buildJobDescriptionSection(jd)}

${buildInstructionsSection()}`;
}

export function buildPaidPrompt(resume: string, jd: string, experienceLevel: ExperienceLevel, matchedKeywords: string[] = [], slopSignals: SlopSignal[] = []): string {
  // Paid mode has more sophisticated prompting with multi-pass refinement
  const freePrompt = buildFreePrompt(resume, jd, experienceLevel, matchedKeywords, slopSignals);
  return freePrompt + '\n\n<paid_mode_enhancement>\nAdditional paid-mode constraints: Include salary negotiation talking points, competing offer strategies, and role-specific technical deep-dives.\n</paid_mode_enhancement>';
}

// Phase 2: Paid Mode - AI Tailor Prompt Templates

export const TONE_PROFILES = {
  fresher: 'Entry-level candidate (0 years experience). Emphasize: academic projects, internships, coursework, hackathons, certifications, learning agility, raw potential. Tone: eager, foundational, growth-oriented.',
  junior: 'Early-career professional (0-2 years). Emphasize: first job contributions, specific technical skills, mentorship received, measurable impact in initial roles, growth trajectory. Tone: competent, developing, hands-on.',
  senior: 'Experienced professional (3+ years). Emphasize: leadership, architecture decisions, team mentorship, business impact metrics, strategic initiatives, cross-functional collaboration, technical ownership. Tone: authoritative, strategic, results-driven.',
} as const;

export type ToneProfile = keyof typeof TONE_PROFILES;

/**
 * Build the main tailoring prompt with XML delimiters
 */
export function buildTailorPrompt(params: {
  resume: string;
  jd: string;
  tone: ToneProfile;
  facts?: Array<{ questionId: string; fact: string }>;
}): string {
  const { resume, jd, tone, facts = [] } = params;
  const toneProfile = TONE_PROFILES[tone];
  
  let prompt = `<system>
You are an expert resume writer for the Indian tech job market.
Constraints:
- Output format: JSON matching TailorOutputSchema exactly
- Every bullet MUST follow: Action Verb + Metric + Context + Outcome
- BANNED: em-dashes (—), buzzwords (spearheaded, leveraged, etc.), reveal bridges, staged openers, forced triads, inflated verbs
- Use Indian English conventions: LPA/CTC, notice period, relieving letter, joining bonus, variable pay, ESOPs
- ${toneProfile}
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>

<tone>
${tone}
</tone>`;

  if (facts.length > 0) {
    prompt += `\n<verified_facts>\n${facts.map(f => `${f.questionId}: ${f.fact}`).join('\n')}\n</verified_facts>`;
  }

  prompt += `\n<instructions>
Analyze the resume against the job description. Generate tailored bullets that match JD keywords naturally.
Return ONLY valid JSON matching the schema.
</instructions>`;

  return prompt;
}

/**
 * Build interviewer prompt for Truth-Locked Evidence Interviewer
 */
export function buildInterviewPrompt(resume: string, jd: string): string {
  return `<system>
You are a technical interviewer conducting a Truth-Locked Evidence Interview.
Generate exactly 3 questions to extract verifiable facts from the candidate.
Each question must target a different field: metric, scope, tech_stack, outcome, or timeline.
Return ONLY valid JSON matching InterviewQuestionsSchema.
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>`;
}

/**
 * Build fact extraction prompt from interview answers
 */
export function buildFactExtractionPrompt(answers: Array<{ questionId: string; answer: string }>): string {
  return `<system>
You are a fact extraction system. Given interview answers, extract verifiable facts.
Each fact must have a confidence score (0-1) based on specificity and verifiability.
Return ONLY valid JSON matching InterviewFactsSchema.
</system>

<answers>
${answers.map(a => `${a.questionId}: ${a.answer}`).join('\n')}
</answers>`;
}