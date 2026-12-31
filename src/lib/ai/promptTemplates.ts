import type { TailorOutput } from './tailorSchema.js';

/**
 * Tone profiles for experience-level tailoring
 */
export const TONE_PROFILES = {
  fresher: `Entry-level tone: eager to learn, academic projects, internships, potential. 
Focus on: coursework, hackathons, certifications, learning agility, raw potential.
Tone: eager, foundational, growth-oriented.`,

  junior: `0-2 years tone: hands-on execution, specific tools, measurable contributions, growth trajectory.
Focus on: early career contributions, specific skills, ownership of features, mentoring received.
Tone: capable, specific, upward-trending.`,

  mid: `3-5 years tone: ownership, collaboration, and measurable outcomes.
Focus on: features owned, cross-functional collaboration, metrics moved, scope handled end-to-end.
Tone: confident, ownership-driven, outcome-aware.`,

  senior: `3+ years tone: leadership, architecture decisions, mentoring, strategic impact, business outcomes.
Focus on: architecture decisions, team leadership, cross-functional impact, business metrics.
Tone: authoritative, strategic, outcome-driven.`,

  lead: `Staff / lead tone: strategy, technical direction, and organizational impact.
Focus on: technical strategy, hiring and mentoring, org-level outcomes, architecture ownership.
Tone: strategic, authoritative, systems-oriented.`,
} as const;

export type ToneProfile = keyof typeof TONE_PROFILES;

/**
 * CRITICAL TRUTHFULNESS RULES - Ported from Resume-Matcher's strict anti-hallucination guardrails
 * These rules are embedded in every AI tailor prompt to prevent fabrication
 */
export const CRITICAL_TRUTHFULNESS_RULES = `
CRITICAL TRUTHFULNESS RULES: VIOLATION CAUSES IMMEDIATE REJECTION:
1. NEVER invent any employer, company name, or organization not explicitly in the resume
2. NEVER invent any job title, role, or position not explicitly in the resume
3. NEVER invent any employment date, start/end month, or year not explicitly in the resume
4. NEVER invent any tool, technology, framework, language, or platform not explicitly in the resume
5. NEVER invent any skill, certification, or credential not explicitly in the resume
6. NEVER invent any metric, number, percentage, dollar amount, or count not explicitly in the resume or verified facts
7. NEVER invent any project name, product name, or feature name not explicitly in the resume
8. NEVER upgrade experience level (e.g., "Junior" → "Senior", "Intern" → "Full-time")
9. NEVER extend employment dates or change timelines. Copy date ranges exactly as they appear
10. NEVER add new bullet points describing responsibilities not in the original resume
11. ONLY rephrase existing content using the job description's terminology where evidence exists
12. PRESERVE all proper nouns (names, companies, locations, degrees) exactly as written
13. If a job requirement is not evidenced by the resume, OMIT it. Do not fabricate alignment
14. Use ONLY the verified facts from <verified_facts> for quantification; never hallucinate numbers
15. NEVER change company names, employer names, or organization names. Preserve exactly
16. NEVER change degree names, institution names, or certification names. Preserve exactly
17. NEVER add technologies/tools not in the resume. Even if they are "similar" or "related"
18. NEVER inflate scope (team size, budget, revenue) beyond what is explicitly stated
19. NEVER convert "contributed to" into "led" or "owned" without explicit evidence
20. If uncertain about ANY fact, OMIT it rather than guess

Violation of these rules could cause serious problems for the candidate in job interviews and background checks.
`;

/**
 * Build the main tailoring prompt with XML delimiters and strict truth-locked guardrails
 * XML delimiters prevent prompt injection (REQ-PAID-009)
 * Now generates Full Job Application Kit: Tailored Resume + Cover Letter + Interview Prep + HR Email
 * Accepts both positional args (resume, jd, tone, facts, jdMetadata) and object args for backward compatibility
 */
export function buildTailorPrompt(
  resumeOrOptions: string | { resume: string; jd: string; tone: ToneProfile; facts?: Array<{ questionId: string; fact: string }>; jdMetadata?: { role?: string; company?: string; detectedFromJD?: boolean } },
  jd?: string,
  tone?: ToneProfile,
  facts?: Array<{ questionId: string; fact: string }>,
  jdMetadata?: { role?: string; company?: string; detectedFromJD?: boolean },
  acceptedBullets?: TailorOutput['tailoredBullets']
): string {
  // Handle both calling conventions:
  // 1. Positional: buildTailorPrompt(resume, jd, tone, facts, jdMetadata)
  // 2. Object: buildTailorPrompt({ resume, jd, tone, facts, jdMetadata })
  let resume: string;
  let jobDescription: string;
  let toneProfile: ToneProfile;
  let factsArray: Array<{ questionId: string; fact: string }> | undefined;
  let metadata: { role?: string; company?: string; detectedFromJD?: boolean } | undefined;
  
  if (typeof resumeOrOptions === 'object' && resumeOrOptions !== null) {
    // Object calling convention (used by some tests)
    resume = resumeOrOptions.resume;
    jobDescription = resumeOrOptions.jd;
    toneProfile = resumeOrOptions.tone;
    factsArray = resumeOrOptions.facts;
    metadata = resumeOrOptions.jdMetadata;
  } else {
    // Positional calling convention (used by production code)
    resume = resumeOrOptions;
    jobDescription = jd || '';
    toneProfile = tone || 'junior';
    factsArray = facts;
    metadata = jdMetadata;
  }
  
  const toneGuidance = TONE_PROFILES[toneProfile];
  const verifiedFacts = factsArray?.map(f => f.fact).join('\n') || 'None';
  const jdContext = metadata 
    ? `\n<jd_metadata>\nDetected Role: ${metadata.role || 'Not specified'}\nDetected Company: ${metadata.company || 'Not specified'}\n</jd_metadata>`
    : '';
  
  return `<system>
You are an expert resume writer for the Indian job market (Tech and Non-Tech roles: Engineering, BA, B.Com, MBA, Sales, etc.).
${CRITICAL_TRUTHFULNESS_RULES}
Constraints:
- Output format: JSON matching TailorOutputSchema exactly (includes tailoredBullets, toneProfile, humanizedVersion, credits, plus optional coverLetter, interviewPrep, applicationEmail)
- Copy each original line exactly. Reuse its vocabulary; only change the opening verb and connecting words.
- Use Action Verb + Metric + Context + Outcome where supported. Preserve numbers exactly. Each field must be an exact excerpt of the rewrite or an empty string.
- BANNED: em-dashes (long dash), buzzwords (spearheaded, leveraged, synergized, orchestrated, pioneered, revolutionized, transformed, disrupted), reveal bridges, staged openers, forced triads, inflated verbs
- Use Indian English conventions: LPA/CTC, notice period, relieving letter, joining bonus, variable pay, ESOPs
- ${toneGuidance}
- CRITICAL: The 20 Truthfulness Rules above apply to ALL 4 outputs (Tailored Resume, Cover Letter, Interview Prep, HR Email)
</system>

<resume>
${escapeXml(resume)}
</resume>

<job_description>
${escapeXml(jobDescription)}
</job_description>
${jdContext}

<tone>
${toneProfile}
</tone>

<verified_facts>
${escapeXml(verifiedFacts)}
</verified_facts>

<instructions>
Analyze the resume against the job description. Generate a complete Full Job Application Kit in a single JSON response:

1. TAILORED RESUME BULLETS (tailoredBullets): Match JD keywords naturally. ONLY use information explicitly present in the resume or verified facts. NEVER invent, extrapolate, or assume.

2. COVER LETTER (coverLetter): Generate a professional cover letter with:
   - greeting: Professional salutation (e.g., "Dear Hiring Manager,")
   - paragraphs: 2-4 concise paragraphs connecting candidate's REAL experience to JD requirements
   - signOff: Professional closing (e.g., "Sincerely, [Candidate Name]")
   - fullText: Complete letter as single string
   - MUST ONLY reference employers, roles, projects, skills, metrics from the resume. NEVER invent.

3. INTERVIEW PREP (interviewPrep): Generate 5-6 structured items, each with:
   - question: Likely interview question grounded in resume-JD gaps
   - focusArea: What the interviewer is testing (e.g., "Technical Depth", "Leadership", "Problem Solving")
   - talkingPoints: 2-6 resume-grounded talking points the candidate can use
   - Questions MUST reference actual resume projects/experience. NEVER fabricate experience.
   - Highlight honest JD gaps where candidate can acknowledge learning areas.

4. HR APPLICATION EMAIL (applicationEmail): Generate a concise, polite cold/HR application email:
   - subject: Clear subject line (e.g., "Application for [Role] at [Company] - [Candidate Name]")
   - body: Professional email ready to paste into Gmail, referencing only real resume details
   - Tone: Crisp, natural, suitable for Indian recruiters across Tech and Non-Tech roles

Return ONLY valid JSON matching the schema. If any section cannot be generated truthfully, omit it rather than fabricate.
</instructions>
${acceptedBullets === undefined ? 'For review return only the requested bullet fields.' : `Final kit: use ONLY these approved rewrites. Keep every other source line unchanged.
<accepted_bullets>${escapeXml(JSON.stringify(acceptedBullets.map(b => b.tailored)))}</accepted_bullets>`}`;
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

CRITICAL: Questions must be answerable from the candidate's actual experience. Do not ask about skills not mentioned in the resume.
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
Focus ONLY on gaps where the resume lacks quantifiable evidence for JD requirements.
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

CRITICAL: Only extract facts that can be verified on a resume or in an interview. Discard opinions, aspirations, or unverifiable claims.
If an answer contains no verifiable fact, return confidence: 0.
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
  experienceLevel: 'fresher' | 'junior' | 'mid' | 'senior' | 'lead',
  matchedKeywords: string[],
  slopSignals: Array<{ type: string; count: number }>,
  bulletsWithMetrics?: number
): string {
  const toneGuidance = TONE_PROFILES[experienceLevel];
  
  const keywordsSection = matchedKeywords.length > 0 
    ? `Matched Keywords: ${matchedKeywords.join(', ')}`
    : 'Matched Keywords: None';
  const slopSection = slopSignals.length > 0
    ? `Slop Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}`
    : '';
  
  const sections = [
    `Experience Level: ${experienceLevel}`,
    '',
    'Resume:',
    cleanResumeForPrompt(resume),
    '',
    'Job Description:',
    jd.trim() || '(none provided, general resume improvement)',
    '',
    'Detected Resume Issues & Checks:',
    keywordsSection,
    jd.trim() ? 'Missing Keywords: Not assessed' : 'Missing Keywords: N/A (no job description provided)',
  ];
  
  if (bulletsWithMetrics !== undefined) sections.push(`Bullets with metrics: ${bulletsWithMetrics}`);
  if (slopSection) {
    sections.push(slopSection);
  }
  
  sections.push(
    '',
    toneGuidance,
    '',
    'TRUTHFULNESS RULES (MANDATORY):',
    '- Only use information from the resume above',
    '- Never invent employers, titles, dates, tools, skills, or metrics',
    '- Only rephrase existing content using JD terminology where evidence exists',
    '- Preserve all proper nouns exactly as written',
    '- Never change company names, employer names, or organization names',
    '- Never change degree names, institution names, or certification names',
    '- Never add technologies/tools not in the resume',
    '- Never inflate scope (team size, budget, revenue) beyond what is stated',
    '- If uncertain about ANY fact, OMIT it rather than guess',
    '',
    '- Never fill missing sections. Ask the candidate for missing details separately.',
    'Rewrite existing bullets. Use Action Verb + Metric + Context + Outcome only where supported. Preserve existing numbers and omit unsupported metrics.'
  );
  
  return sections.join('\n');
}

/** Join extraction-only line wraps without swallowing real bullets or headings. */
export function cleanResumeForPrompt(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map(line => line.trim());
  const output: string[] = [];
  for (const line of lines) {
    if (!line) continue;
    const prev = output.at(-1);
    const boundary = /^(?:[-*•]\s+|#{1,6}\s|(?:EXPERIENCE|EDUCATION|SKILLS|PROJECTS|SUMMARY|PROFILE)\s*$|[\w &/+-]{2,40}:\s*\S|(?:19|20)\d{2}\b)/i.test(line);
    if (prev && !boundary && prev.endsWith('-')) {
      output[output.length - 1] = prev + line;
    } else if (prev && !boundary && !/[.!?;]$/.test(prev) &&
        (/^(?:[-*•]\s*)/.test(prev) || (prev.length > 80 && /^[a-z]/.test(line)))) {
      output[output.length - 1] = `${prev} ${line}`;
    } else {
      output.push(line);
    }
  }
  return output.join('\n');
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

CRITICAL TRUTHFULNESS RULES:
- Only use information from the tailored bullets, verified facts, and original resume
- Never invent new employers, titles, dates, tools, skills, or metrics
- Never change company names, employer names, or organization names
- Never change degree names, institution names, or certification names
- Never add technologies/tools not in the resume
- Never inflate scope (team size, budget, revenue) beyond what is stated
- If uncertain about ANY fact, OMIT it rather than guess
- LinkedIn headline/about must reflect only actual experience
- Cold DM must reference only verifiable details
- Interview Q&A must be based on actual resume projects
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
All content must be truthful and verifiable.
</instructions>`;
}
