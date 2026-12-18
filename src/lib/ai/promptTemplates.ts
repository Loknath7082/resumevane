import type { TailorOutput } from './tailorSchema.js';

/**
 * Tone profiles for experience-level tailoring
 */
export const TONE_PROFILES = {
  fresher: `Entry-level tone: eager to learn, academic projects, internships, potential. 
Focus on: coursework, hackathons, certifications, learning agility, raw potential.
Tone: eager, foundational, growth-oriented.
Indian context: CGPA, final year project, internship stipend, placement cell, training period.`,

  junior: `0-2 years tone: hands-on execution, specific tools, measurable contributions, growth trajectory.
Focus on: early career contributions, specific skills, ownership of features, mentoring received.
Tone: capable, specific, upward-trending.
Indian context: LPA/CTC, notice period, relieving letter, variable pay, ESOPs, skill certifications.`,

  senior: `3+ years tone: leadership, architecture decisions, mentoring, strategic impact, business outcomes.
Focus on: architecture decisions, team leadership, cross-functional impact, business metrics.
Tone: authoritative, strategic, outcome-driven.
Indian context: team size, budget ownership, vendor management, appraisal cycle, promotion track, technical strategy.`,
} as const;

export type ToneProfile = keyof typeof TONE_PROFILES;

/**
 * Build the main tailoring prompt with XML delimiters
 * XML delimiters prevent prompt injection (REQ-PAID-009)
 */
export function buildTailorPrompt(
  resume: string,
  jd: string,
  tone: ToneProfile,
  facts?: Array<{ questionId: string; fact: string }>
): string {
  const toneGuidance = TONE_PROFILES[tone];
  const verifiedFacts = facts?.map(f => f.fact).join('\n') || 'None';
  
  return `<system>
You are an expert resume writer for the Indian tech job market.
Constraints:
- Output format: JSON matching TailorOutputSchema exactly
- Every bullet MUST follow: Action Verb + Metric + Context + Outcome
- BANNED: em-dashes (—), buzzwords (spearheaded, leveraged, synergized, orchestrated, pioneered, revolutionized, transformed, disrupted), reveal bridges, staged openers, forced triads, inflated verbs
- Use Indian English conventions: LPA/CTC, notice period, relieving letter, joining bonus, variable pay, ESOPs
- ${toneGuidance}
</system>

<resume>
${escapeXml(resume)}
</resume>

<job_description>
${escapeXml(jd)}
</job_description>

<tone>
${tone}
</tone>

<verified_facts>
${escapeXml(verifiedFacts)}
</verified_facts>

<instructions>
Analyze the resume against the job description. Generate tailored bullets that match JD keywords naturally.
Return ONLY valid JSON matching the schema.
</instructions>`;
}

/**
 * Build interviewer prompt for Truth-Locked Evidence Interviewer
 * Generates 2-3 factual questions targeting resume gaps
 */
export function buildInterviewPrompt(resume: string, jd: string): string {
  return `<system>
Analyze the resume against the job description. Identify 3 specific gaps where factual evidence is needed.
Target areas: metrics (quantifiable results), scope (team/budget size), tech stack (specific tools/versions), outcomes (business impact), timelines (project duration).
Return ONLY valid JSON matching InterviewQuestionsSchema.
Each question must have: id (q1/q2/q3), question (specific, factual), field (metric|scope|tech_stack|outcome|timeline), context (why this matters for the role).
</system>

<resume>
${escapeXml(resume)}
</resume>

<job_description>
${escapeXml(jd)}
</job_description>

<instructions>
Generate 3 targeted questions to extract verifiable facts from the candidate.
Questions should be specific enough that answers can be independently verified.
</instructions>`;
}

/**
 * Build fact extraction prompt from user answers
 * Extracts verifiable facts with confidence scores
 */
export function buildFactExtractionPrompt(answers: Array<{ questionId: string; answer: string }>): string {
  const answersText = answers.map(a => `${a.questionId}: ${a.answer}`).join('\n');
  
  return `<system>
Extract verifiable facts from user answers. Return only independently verifiable facts.
For each answer, extract: the core factual claim, confidence score (0-1), and whether it's quantifiable.
Return ONLY valid JSON matching InterviewFactsSchema.
</system>

<answers>
${escapeXml(answersText)}
</answers>

<instructions>
Extract facts that can be verified (e.g., "led team of 5" -> {fact: "led team of 5 engineers", confidence: 0.9, quantifiable: true}).
Discard opinions, aspirations, or unverifiable claims.
</instructions>`;
}

/**
 * Escape XML special characters to prevent injection
 */
function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Build free mode prompt (used by SmartPrompt component)
 * Simpler prompt for free mode users to copy-paste into their AI tool
 */
export function buildFreePrompt(
  resume: string,
  jd: string,
  experienceLevel: 'fresher' | 'junior' | 'senior',
  matchedKeywords: string[],
  slopSignals: Array<{ type: string; count: number }>
): string {
  const toneGuidance = TONE_PROFILES[experienceLevel];
  
  return `Experience Level: ${experienceLevel}

Resume:
${resume}

Job Description:
${jd}

Matched Keywords: ${matchedKeywords.join(', ')}
Missing Keywords: N/A (free mode)
Slop Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}

${toneGuidance}

Please generate tailored resume bullets that match the job description. Each bullet should follow: Action Verb + Metric + Context + Outcome.`;
}

/**
 * Build application pack prompt for generating 4 artifacts
 */
export function buildPackPrompt(
  tailoredBullets: TailorOutput['tailoredBullets'],
  tone: ToneProfile,
  interviewFacts: TailorOutput['interviewFacts'],
  resume: string,
  jd: string
): string {
  const acceptedBullets = tailoredBullets.filter(b => b.tailored).map(b => b.tailored).join('\n- ');
  const factsText = interviewFacts?.map(f => f.extractedFact).join('\n- ') || 'None';
  
  return `<system>
Generate 4 application pack artifacts from tailored resume bullets and extracted facts.
Return ONLY valid JSON matching ApplicationPackSchema.
Artifacts:
1. tailoredResumeMarkdown: Full resume in markdown with tailored bullets
2. linkedInSync: headline (max 220 chars) + about (max 2600 chars)
3. coldDM: subject (max 100) + body (max 500) + cta (max 50)
4. interviewQA: 5 STAR-format Q&A pairs based on tailored resume
</system>

<tailored_bullets>
${escapeXml(acceptedBullets)}
</tailored_bullets>

<tone>
${tone}
</tone>

<verified_facts>
${escapeXml(factsText)}
</verified_facts>

<original_resume>
${escapeXml(resume)}
</original_resume>

<job_description>
${escapeXml(jd)}
</job_description>

<instructions>
Create all 4 artifacts. LinkedIn headline must be <= 220 chars. About <= 2600 chars.
Cold DM subject <= 100, body <= 500, CTA <= 50.
Interview Q&A: 5 questions with STAR format answers (Situation, Task, Action, Result).
</instructions>`;
}