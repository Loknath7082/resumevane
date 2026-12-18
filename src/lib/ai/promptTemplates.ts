import { SlopSignal } from '../algorithms/slopRules';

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

const REVEAL_BRIDGES = [
  /not just \w+ but \w+/gi,
  /it's not \w+, it's \w+/gi,
  /no \w+, no \w+, no \w+/gi,
];

const STAGED_OPENERS = [
  "in today's fast-paced world",
  'in the realm of',
  'delving into',
  'navigating the landscape',
];

const FORCED_TRIADS = /([\w-]+),\s+([\w-]+),\s+and\s+([\w-]+)/g;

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