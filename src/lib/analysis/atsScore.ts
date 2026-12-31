/**
 * Deterministic ATS Scoring (0-100) - Ported from Resume-Matcher's transparent scoring
 * 
 * Combines 8 weighted components:
 * - keyword_match (25%): Final keyword match % from refinement pipeline
 * - skills_coverage (15%): Overlap between resume technical skills and JD required skills
 * - title_match (10%): Posting's exact job title in resume headline/summary
 * - section_completeness (15%): Contact info + essential sections present and visible
 * - date_consistency (10%): Share of resume dates written in a single format
 * - contact_essentials (10%): Email, phone, location/links completeness
 * - parseability_readability (10%): Text extraction quality, bullet structure, length sanity, no garbled text
 * - impact_language_quality (5%): Quantified results, action verbs, low cliché density
 * 
 * Components that cannot be evaluated return None and their weight is redistributed.
 * Non-resume documents (missing core sections) score low (<35) with amber warning.
 */

// Skill canonicalization for variant-spelling matching
import { canonicalizeSkillText, canonicalizeSkills, isSkillBoundary } from './skillCanonicalizer';
import { hasQuantifiedMetric, getMetricEligibleLogicalBullets } from '../algorithms/slopRules';

// Weights must sum to 1.0
export const ATS_WEIGHTS: Record<string, number> = {
  keyword_match: 0.25,
  skills_coverage: 0.15,
  title_match: 0.10,
  section_completeness: 0.15,
  date_consistency: 0.10,
  contact_essentials: 0.10,
  parseability_readability: 0.10,
  impact_language_quality: 0.05,
};

// Typed view of the loosely-structured resume / JD keyword objects that flow
// through the scoring functions. Bracket access is used throughout (the code
// never uses dot access on these), so the index signature keeps arbitrary
// keys available while the declared keys are typed for direct property access.
type ResumeRecord = {
  personalInfo?: {
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    github?: string;
    website?: string;
    title?: string;
  };
  sectionMeta?: unknown;
  workExperience?: unknown[];
  education?: unknown[];
  personalProjects?: unknown[];
  additional?: { technicalSkills?: unknown[] };
  customSections?: ResumeRecord;
  role?: string;
  required_skills?: unknown[];
  preferred_skills?: unknown[];
  keywords?: unknown[];
  [key: string]: unknown;
};

// Entries found inside custom sections (used for date chronology validation).
type ChronologyEntry = {
  date?: string;
  years?: string;
  company?: string;
  school?: string;
  name?: string;
  title?: string;
  degree?: string;
  project?: string;
  jobTitle?: string;
};

// Section patterns for detection (must stay aligned with the 5-section count
// used by the ATS Section Check card: Contact Info + Work Experience,
// Education, Skills, Projects — summary is not a scored section).
const SECTION_PATTERNS = {
  summary: ['summary', 'objective', 'profile', 'about'],
  experience: ['experience', 'work history', 'employment', 'work experience', 'career'],
  education: ['education', 'academic', 'degree', 'qualification'],
  skills: ['skills', 'technologies', 'competencies', 'technical', 'tech stack', 'technical skills'],
  projects: ['projects', 'project', 'personal projects'],
};

// Content sections counted for section completeness (excludes summary and
// contact, which is counted separately as +1, giving a 5/5 max = 100). The
// 5-section source of truth is: Contact + Work Experience + Education +
// Skills + Projects (personalProjects is the Projects section).

// Contact essentials patterns
const EMAIL_RE = /\S+@\S+\.\S+/;
const PHONE_RE = /(?:\+?91[\s-]?)?(?:\d{3}[\s-]?\d{3}[\s-]?\d{4}|\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}|\d{10})/;
const INDIAN_PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{9}/;
const LINKEDIN_RE = /linkedin\.com\/in\/[\w-]+/i;
const GITHUB_RE = /github\.com\/[\w-]+/i;
// Genuine portfolio/personal-website URLs only. Matches http(s):// or www.
// prefixed URLs (excluding linkedin.com and github.com profile URLs), or
// explicit portfolio/dev domains (github.io, vercel.app, netlify.app,
// pages.dev, workers.dev, behance.net, dribbble.com, dev.to). Deliberately
// does NOT match bare dotted tokens/abbreviations (M.P., Ltd., B.E., Sr.No,
// R.G.P.V) or email domains (@gmail.com).
const PORTFOLIO_RE =
  /(?:https?:\/\/|www\.)(?!linkedin\.com|github\.com)[\w.-]+\.[a-z]{2,}(?:\/[^\s]*)?|\b(?:github\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|behance\.net|dribbble\.com|dev\.to)\b/i;

// Indian location formats: "Chhatarpur M.P., India.", "Chhatarpur M.P. , India.",
// "Current Location: Chhatarpur", dotted state abbreviations (M.P., U.P., A.P.,
// H.P., T.N., M.H., K.A.), and ", India" / "India." (text is lowercased before
// testing, so patterns are case-insensitive).
const INDIAN_STATE_ABBR_RE = /\b(?:m\.?p\.?|u\.?p\.?|a\.?p\.?|h\.?p\.?|t\.?n\.?|m\.?h\.?|k\.?a\.?)\b/i;
const INDIA_RE = /\bIndia\.?\b/i;
const CURRENT_LOCATION_RE = /current\s*location\s*[:=]\s*\S/i;

// Title match scores
const TITLE_IN_HEADLINE = 100;
const TITLE_IN_SUMMARY = 75;
const TITLE_OVERLAP_MAX = 50;
const TITLE_STOPWORDS = new Set(['a', 'an', 'and', 'the', 'of', 'for', 'in', 'to', 'at', '&', 'with', 'at']);

// Date patterns for consistency checking

const DATE_STYLE_PATTERNS = [
  // ISO: 2020-01
  { name: 'iso', regex: /\b(?:19|20)\d{2}[-/]\d{1,2}\b/ },
  // Numeric: 01/2020, 01-2020, 01.2020
  { name: 'numeric', regex: /\b\d{1,2}[/.-](?:19|20)\d{2}\b/ },
  // Named month + year: Jan 2020, January 2020, Jan. 2020
  { name: 'named_year', regex: /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?,?\s+(?:19|20)\d{2}\b/i },
  // Named month short + year: Jan '20
  { name: 'named_short_year', regex: /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+'\d{2}\b/i },
  // Bare year: 2020
  { name: 'year', regex: /\b(?:19|20)\d{2}\b/ },
];

const MIN_DATES_FOR_CONSISTENCY = 2;

/**
 * Unicode Private Use Area and common bullet glyphs emitted by MS Word
 * (Wingdings) and other PDF producers, normalized to a standard bullet so
 * MS Word-exported PDFs are not scored as "Bullet Points: 0".
 * Covers \uF0B7 \uF0A7 \uF076 \uF0D8 \uF0FC plus ● ○ ▪ ▸ ► ✔ ➤ ‣ ⁃ ∙.
 */
const BULLET_GLYPHS = /[\uF0B7\uF0A7\uF076\uF0D8\uF0FC\u25CF\u25CB\u25AA\u25B8\u25BA\u2714\u27A4\u2023\u2043\u2219]/g;

/**
 * Unicode replacement char (U+FFFD) plus non-printable CMap garbage glyphs
 * emitted by broken/custom PDF fonts (Canva, Figma, scanned). Excludes
 * normal whitespace (\t \n \r) so layout whitespace doesn't inflate the ratio.
 */
  // eslint-disable-next-line no-control-regex
  const GARBAGE_GLYPH_RE = /[\uFFFD\u0000-\u0008\u000B\u000E-\u001F\u007F-\u009F]/g;

/**
 * Normalize resume text extracted from MS-Word-exported PDFs (or pasted) so
 * scoring is source-consistent:
 * 1. Apply Unicode NFKC normalization so Overleaf/LaTeX ligatures (ﬁ ﬂ ﬀ ﬃ ﬄ)
 *    cleanly convert to standard ASCII ("fi", "fl", "ff") and never break
 *    keyword matching.
 * 2. Map Wingdings/PUA and Unicode bullet glyphs to a standard `•`.
 * 3. Collapse excessive intra-line whitespace (multiple spaces/tabs → one)
 *    while preserving `\n` line breaks.
 * Count garbage glyphs on the raw text before calling this: U+FFFD is removed.
 */
export function normalizeResumeText(text: string): string {
  if (typeof text !== 'string' || text.length === 0) return '';
  return text
    .normalize('NFKC')
    .replace(BULLET_GLYPHS, '•')
    .replace(/\uFFFD/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' '))
    .join('\n');
}

/**
 * Ratio of Unicode replacement characters (U+FFFD) and non-printable CMap
 * garbage glyphs in extracted text. Used to detect Canva/Figma custom-font
 * PDFs whose text didn't extract cleanly. Returns 0 for empty text.
 */
export function computeGarbageGlyphRatio(text: string): number {
  if (typeof text !== 'string' || text.length === 0) return 0;
  const garbage = (text.match(GARBAGE_GLYPH_RE) || []).length;
  return garbage / text.length;
}

/**
 * Returns true when the replacement-char / garbage-glyph ratio meets or
 * exceeds `threshold` (default 10%). Non-blocking: extraction may proceed,
 * but the caller should show an amber warning.
 */
export function hasGarbageFonts(text: string, threshold = 0.10): boolean {
  return computeGarbageGlyphRatio(text) >= threshold;
}

// Action verbs for impact scoring
const STRONG_ACTION_VERBS = new Set([
  'built', 'created', 'developed', 'designed', 'implemented', 'launched', 'delivered',
  'led', 'directed', 'managed', 'oversaw', 'guided', 'mentored', 'coached',
  'improved', 'optimized', 'reduced', 'increased', 'decreased', 'accelerated', 'streamlined',
  'automated', 'architected', 'engineered', 'constructed', 'established', 'founded',
  'generated', 'produced', 'achieved', 'exceeded', 'surpassed', 'outperformed',
  'resolved', 'solved', 'fixed', 'eliminated', 'prevented', 'mitigated',
  'negotiated', 'secured', 'won', 'acquired', 'captured', 'expanded', 'grew',
  'trained', 'hired', 'recruited', 'onboarded', 'upskilled', 'coached',
  'presented', 'authored', 'published', 'spearheaded', 'pioneered', 'innovated',
]);

// Common resume gerunds (-ing) that open achievement bullets and function as
// strong action verbs. Kept separate from STRONG_ACTION_VERBS (past tense) so
// both forms are recognized in computeImpactStats.
const STRONG_ACTION_GERUNDS = new Set([
  'interpreting', 'planning', 'monitoring', 'managing', 'coordinating',
  'collaborating', 'building', 'leading', 'developing', 'designing',
  'optimizing', 'implementing', 'deploying', 'executing', 'ensuring',
  'assisting', 'resolving', 'tracking', 'raising', 'delivering',
  'automating', 'analyzing', 'streamlining', 'reducing', 'increasing',
]);

/**
 * Minimal verb stemmer for -ing / -ed / -s forms used to match strong action
 * verbs regardless of tense (e.g. "building" -> "build", "managed" -> "manage",
 * "developing" -> "develop" -> "developed").
 */
function simpleVerbStem(word: string): string {
  const w = word.toLowerCase();
  if (w.endsWith('ing') && w.length > 4) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 3) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 2) return w.slice(0, -1);
  return w;
}

/**
 * Returns true when a word is a strong action verb in any common resume form
 * (past tense, gerund, or stemmed base).
 */
function isStrongActionVerb(word: string): boolean {
  if (!word) return false;
  if (STRONG_ACTION_VERBS.has(word) || STRONG_ACTION_GERUNDS.has(word)) return true;
  const stem = simpleVerbStem(word);
  return (
    STRONG_ACTION_VERBS.has(stem) ||
    STRONG_ACTION_GERUNDS.has(stem) ||
    STRONG_ACTION_VERBS.has(stem + 'ed')
  );
}

// Cliché words for impact/language quality penalty
const CLIHÉ_WORDS = new Set([
  'synergy', 'results-driven', 'detail-oriented', 'dynamic', 'passionate',
  'proven track record', 'hardworking', 'team player', 'fast learner',
  'utilize', 'cutting-edge', 'seamless', 'robust', 'streamlined', 'delve', 'tapestry',
]);

// Passive/weak phrases
const PASSIVE_PHRASES = new Set([
  'responsible for', 'handled', 'worked on', 'assisted with', 'helped with',
  'involved in', 'duties included', 'tasked with', 'participated in',
]);

export interface ATSScoreResult {
  overall_score: number;
  sub_scores: {
    keyword_match: number | null;
    skills_coverage: number | null;
    title_match: number | null;
    section_completeness: number | null;
    date_consistency: number | null;
    contact_essentials: number | null;
    parseability_readability: number | null;
    impact_language_quality: number | null;
  };
  missing_keywords: string[];
  injectable_keywords: string[];
  recommendations: string[];
  isValidResume: boolean;
  warningMessage?: string;
  // Detailed breakdown for UI display
  breakdown?: ATSBreakdown;
}

export interface ATSBreakdown {
  contact_essentials: {
    score: number;
    hasEmail: boolean;
    hasPhone: boolean;
    hasLocation: boolean;
    hasLinkedIn: boolean;
    hasGitHub: boolean;
    hasPortfolio: boolean;
    details: string[];
  };
  section_structure: {
    score: number;
    hasSummary: boolean;
    hasExperience: boolean;
    hasEducation: boolean;
    hasSkills: boolean;
    hasProjects: boolean;
    detectedSections: string[];
    details: string[];
  };
  parseability_readability: {
    score: number;
    wordCount: number;
    bulletCount: number;
    bulletsWithMetrics: number;
    hasGarbledText: boolean;
    avgBulletLength: number;
    details: string[];
  };
  impact_language_quality: {
    score: number;
    quantifiedBullets: number;
    totalBullets: number;
    strongActionVerbs: number;
    clicheCount: number;
    passivePhraseCount: number;
    repeatedVerbCount: number;
    details: string[];
  };
  date_consistency: {
    score: number;
    detectedDates: string[];
    consistent: boolean;
    details: string[];
  };
  date_issues?: {
    invertedRanges: Array<{ section: string; entry: string; start: number; end: number; contextLine: string }>;
    implausibleFutureDates: Array<{ section: string; entry: string; date: string; contextLine: string }>;
    missingDates: Array<{ section: string; entry: string; contextLine: string }>;
  };
}

/**
 * Extract all text from a resume object
 */
function extractAllText(data: ResumeRecord): string {
  const parts: string[] = [];
  
  function walk(obj: unknown): void {
    if (typeof obj === 'string') {
      parts.push(obj);
    } else if (Array.isArray(obj)) {
      for (const item of obj) walk(item);
    } else if (obj && typeof obj === 'object') {
      for (const v of Object.values(obj)) walk(v);
    }
  }
  
  walk(data);
  return normalizeResumeText(parts.join(' '));
}

/**
 * Check if a section is visible (not hidden via sectionMeta)
 */
function isSectionVisible(resume: ResumeRecord, key: string): boolean {
  const sectionMeta = resume['sectionMeta'];
  if (Array.isArray(sectionMeta)) {
    for (const meta of sectionMeta) {
      if (meta && typeof meta === 'object' && meta.key === key) {
        return meta.isVisible !== false;
      }
    }
  }
  return true;
}

/**
 * Get rendered content (respecting section visibility)
 */
function getRenderedContent(resume: ResumeRecord): ResumeRecord {
  const content: ResumeRecord = {};
  
  for (const [key, value] of Object.entries(resume)) {
    if (key !== 'sectionMeta' && isSectionVisible(resume, key)) {
      content[key] = value;
    }
  }
  
  // Handle condensed work entries
  if (Array.isArray(content['workExperience'])) {
    content['workExperience'] = content['workExperience'].map((entry) => {
      const e = entry as { condensed?: boolean; title?: string; company?: string; years?: string } | undefined;
      if (e?.condensed) {
        return { title: e.title, company: e.company, years: e.years };
      }
      return entry;
    });
  }
  
  // Handle custom sections
  if (content['customSections'] && typeof content['customSections'] === 'object') {
    const visibleCustom: ResumeRecord = {};
    for (const [key, value] of Object.entries(content['customSections'])) {
      if (isSectionVisible(resume, key)) {
        visibleCustom[key] = value;
      }
    }
    content['customSections'] = visibleCustom;
  }
  
  return content;
}

/**
 * Compute skills coverage score (0-100)
 * Checks how many required/preferred skills from JD appear in resume
 */
function computeSkillsCoverage(
  resume: ResumeRecord,
  jobKeywords: ResumeRecord,
  rawText?: string
): number | null {
  const jdSkills: string[] = [
    ...(jobKeywords['required_skills'] || []),
    ...(jobKeywords['preferred_skills'] || []),
  ].filter((s): s is string => typeof s === 'string');
  
  const canonicalJdSkills = canonicalizeSkills(jdSkills);
  if (!canonicalJdSkills.length) return null;
  
  const content = getRenderedContent(resume);
  const resumeSkills: string[] = (content['additional']?.technicalSkills || []).filter((s: unknown): s is string => typeof s === 'string');
  const resumeText = canonicalizeSkillText(rawText || extractAllText(content));
  
  // Canonicalize JD skills and resume skills so variant spellings match
  const canonicalResumeSkills = new Set(canonicalizeSkills(resumeSkills));
  
  let matched = 0;
  for (const skill of canonicalJdSkills) {
    // Direct skill list match (canonical) or whole-word text match
    if (canonicalResumeSkills.has(skill) || keywordInText(canonicalizeSkillText(skill), resumeText)) {
      matched++;
    }
  }
  
  return (matched / canonicalJdSkills.length) * 100;
}

/**
 * Check if keyword appears as whole word in text
 */
function keywordInText(keyword: string, text: string): boolean {
  const term = keyword.trim().toLowerCase();
  if (!term) return false;
  for (let i = text.indexOf(term); i !== -1; i = text.indexOf(term, i + 1)) {
    if (isSkillBoundary(text, i, term.length)) return true;
  }
  return false;
}

/**
 * Extract title tokens (lowercased, minus stopwords)
 */
function getTitleTokens(text: string): Set<string> {
  return new Set(
    text.toLowerCase()
      .match(/[^\W_]+/g)
      ?.filter(token => !TITLE_STOPWORDS.has(token)) || []
  );
}

/**
 * Compute title match score (0-100) or null
 * 100 = exact title in headline, 75 = in summary, up to 50 for word overlap
 */
function computeTitleMatch(
  resume: ResumeRecord,
  jobKeywords: ResumeRecord
): number | null {
  const role = jobKeywords['role'];
  if (!role || typeof role !== 'string' || !role.trim()) return null;
  
  const personalInfo = resume['personalInfo'] || {};
  const headline = String(personalInfo.title || '');
  const summary = isSectionVisible(resume, 'summary') ? String(resume['summary'] || '') : '';
  
  if (keywordInText(role, headline.toLowerCase())) {
    return TITLE_IN_HEADLINE;
  }
  if (keywordInText(role, summary.toLowerCase())) {
    return TITLE_IN_SUMMARY;
  }
  
  const roleTokens = getTitleTokens(role);
  if (roleTokens.size === 0) return 0;
  
  const headlineTokens = getTitleTokens(headline);
  const overlap = [...roleTokens].filter(t => headlineTokens.has(t)).length;
  return Math.round((overlap / roleTokens.size) * TITLE_OVERLAP_MAX * 10) / 10;
}

/**
 * Collect date strings from visible dated entries for the date-consistency score.
 *
 * Work-experience date ranges are always included. Education dates are included
 * only when they are real ranges (e.g. "Jan 2015 - Dec 2019"); bare single-year
 * graduation dates (e.g. "2022") are deliberately excluded so a year-only
 * graduation year never penalizes a resume whose Work Experience uses
 * Month+Year ranges. Date format consistency is therefore evaluated within
 * Work Experience, separately from Education graduation years.
 */
function collectDateStrings(resume: ResumeRecord): string[] {
  const entries: unknown[] = [];
  const visibleSections = ['workExperience', 'education', 'personalProjects'];

  for (const key of visibleSections) {
    if (isSectionVisible(resume, key) && Array.isArray(resume[key])) {
      for (const e of resume[key]) {
        if (key === 'education') {
          const date = e?.date || e?.years;
          // Exclude bare single-year graduation dates (e.g. "2022"); keep ranges.
          if (typeof date === 'string' && /^\s*(19|20)\d{2}\s*$/.test(date)) continue;
        }
        entries.push(e);
      }
    }
  }

  // Custom sections
  if (resume['customSections'] && typeof resume['customSections'] === 'object') {
    for (const [key, section] of Object.entries(resume['customSections'])) {
      if (isSectionVisible(resume, key) && section && typeof section === 'object' && Array.isArray((section as { items: ChronologyEntry[] }).items)) {
        entries.push(...(section as { items: ChronologyEntry[] }).items);
      }
    }
  }

  return entries
    .map((e) => (e as { date?: string; years?: string })?.date || (e as { date?: string; years?: string })?.years)
    .filter(value => typeof value === 'string');
}

/**
 * Compute date consistency score (0-100) or null
 * Returns share of dates written in the dominant format
 */
function computeDateConsistency(resume: ResumeRecord): number | null {
  const styleCounts: Record<string, number> = {};
  
  for (const value of collectDateStrings(resume)) {
    for (const { name, regex } of DATE_STYLE_PATTERNS) {
      const matches = value.match(regex);
      if (matches) {
        styleCounts[name] = (styleCounts[name] || 0) + matches.length;
        break; // Count each date once with its first matching style
      }
    }
  }
  
  const total = Object.values(styleCounts).reduce((a, b) => a + b, 0);
  if (total < MIN_DATES_FOR_CONSISTENCY) return null;
  
  const maxCount = Math.max(...Object.values(styleCounts));
  return Math.round((maxCount / total) * 1000) / 10;
}

/**
 * Compute section completeness score (0-100)
 * Checks contact info + essential sections present and visible
 *
 * 5-section source of truth aligned with the ATS Section Check card:
 * Contact + Work Experience + Education + Skills + Projects.
 * - `personalProjects` is the Projects section (parsed.projects is mapped to
 *   personalProjects in Workspace.tsx).
 * - `skills` lives under `additional.technicalSkills`; visibility is checked
 *   against `additional` so it matches the score breakdown exactly.
 */
function computeSectionCompleteness(resume: ResumeRecord, rawResumeText?: string): number {
  const personalInfo = resume['personalInfo'] || {};
  const rawText = rawResumeText ? normalizeResumeText(rawResumeText) : '';
  // Allow raw-text regex fallback so split PDF contact lines (e.g. "City |
  // email | phone") still count as contact, keeping Section Completeness,
  // Contact Essentials, and the ATS Section Check in sync.
  const hasContact =
    Boolean(personalInfo.email || personalInfo.phone) ||
    EMAIL_RE.test(rawText) ||
    INDIAN_PHONE_RE.test(rawText);

  const contentChecks = [
    {
      has: Boolean(resume['workExperience']?.length),
      visible: isSectionVisible(resume, 'workExperience'),
    },
    {
      has: Boolean(resume['education']?.length),
      visible: isSectionVisible(resume, 'education'),
    },
    {
      has: Boolean(resume['additional']?.technicalSkills?.length),
      // Skills are always counted when present — never dropped due to
      // isSectionVisible(resume, 'additional') returning false. Keeps ATS
      // Section Check and Section Completeness 100% aligned.
      visible: true,
    },
    {
      has: Boolean(resume['personalProjects']?.length),
      visible: isSectionVisible(resume, 'personalProjects'),
    },
  ];

  const sectionsFound = contentChecks.filter((c) => c.has && c.visible).length;

  // Denominator is 5: Contact Info + Work Experience + Education + Skills +
  // Projects — aligned with the ATS Section Check card (never 3/5 vs 4/5).
  if (sectionsFound > 0) {
    return Math.round(((sectionsFound + (hasContact ? 1 : 0)) / 5) * 1000) / 10;
  }

  // Legacy/unstructured: scan text for section headings (same 5-section rule)
  const content = getRenderedContent(resume);
  const text = extractAllText(content).toLowerCase();
  const contentSectionKeys = ['experience', 'education', 'skills', 'projects'] as const;
  const headingsFound = contentSectionKeys.filter(
    (key) => SECTION_PATTERNS[key].some((p) => text.includes(p))
  ).length;

  if (hasContact) {
    return Math.round(((headingsFound + 1) / 5) * 1000) / 10;
  }
  return Math.round((headingsFound / 4) * 1000) / 10;
}

/**
 * Compute contact essentials score (0-100)
 * Checks email, phone, location, LinkedIn, GitHub, portfolio
 *
 * Always evaluates the full normalized raw text (when provided) in addition to
 * structured fields, so Indian location fallbacks like "Chhatarpur M.P. , India."
 * are always detected from the complete document text.
 */
function computeContactEssentials(resume: ResumeRecord, rawText?: string, pdfLinkUrls?: string[]): number {
  const personalInfo = resume['personalInfo'] || {};
  const text = (rawText ? normalizeResumeText(rawText) : extractAllText(resume)).toLowerCase();
  // Link-annotation URLs extracted from the PDF (clickable LinkedIn / GitHub / Portfolio text
  // that may not appear as plain text). Lowercased for case-insensitive matching.
  const linkUrlsText = (pdfLinkUrls || []).map(u => u.toLowerCase()).join(' ');
  
  const checks = [
    { name: 'email', check: () => EMAIL_RE.test(personalInfo.email || '') || EMAIL_RE.test(text) },
    { name: 'phone', check: () => PHONE_RE.test(personalInfo.phone || '') || INDIAN_PHONE_RE.test(text) },
    {
      name: 'location',
      check: () =>
        Boolean(personalInfo.location) ||
        /[a-z]+,\s*[a-z]{2,}/i.test(text) ||
        INDIAN_STATE_ABBR_RE.test(text) ||
        INDIA_RE.test(text) ||
        CURRENT_LOCATION_RE.test(text),
    },
    { name: 'linkedin', check: () => Boolean(personalInfo.linkedin) || LINKEDIN_RE.test(text) || LINKEDIN_RE.test(linkUrlsText) },
    { name: 'github', check: () => Boolean(personalInfo.github) || GITHUB_RE.test(text) || GITHUB_RE.test(linkUrlsText) },
    { name: 'portfolio', check: () => Boolean(personalInfo.website) || PORTFOLIO_RE.test(text) || PORTFOLIO_RE.test(linkUrlsText) },
  ];
  
  const passed = checks.filter(c => c.check()).length;
  return Math.round((passed / checks.length) * 1000) / 10;
}

interface ParseabilityStats {
  wordCount: number;
  bulletCount: number;
  bulletsWithMetrics: number;
  hasGarbledText: boolean;
  avgBulletLength: number;
}

/** Metric regex shared by scoring and slop detection so Quantified == Total − Missing. */

/**
 * Compute stats from continuation-merged logical bullets (single source of
 * truth shared with export and slop detection).
 */
function logicalBulletStats(bullets: string[]): { total: number; withMetrics: number } {
  const total = bullets.length;
  const withMetrics = bullets.filter(b => hasQuantifiedMetric(b)).length;
  return { total, withMetrics };
}

/**
 * Compute parseability & readability stats (single source of truth for both the
 * score and the UI breakdown — previously the breakdown hardcoded zeros).
 *
 * Always evaluates the full normalized raw text (when provided) in addition to
 * structured fields, so word count, bullet count, and metrics are computed from
 * the complete document text — guaranteeing top-banner word count and the
 * Parseability & Readability Word Count match.
 *
 * When `logicalBullets` (continuation-merged bullets from resumeParser) is
 * supplied, bullet counting uses those logical bullets instead of raw physical
 * line splits, keeping Home scoring identical to export.
 */
function computeParseabilityStats(resume: ResumeRecord, rawText?: string, logicalBullets?: string[]): ParseabilityStats {
  const text = rawText ? normalizeResumeText(rawText) : extractAllText(resume);
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  
  let bulletCount: number;
  let bulletsWithMetrics: number;
  let avgBulletLength: number;
  if (logicalBullets && logicalBullets.length > 0) {
    const eligible = getMetricEligibleLogicalBullets(logicalBullets);
    const m = logicalBulletStats(eligible);
    bulletCount = m.total;
    bulletsWithMetrics = m.withMetrics;
    avgBulletLength = bulletCount > 0
      ? logicalBullets.reduce((sum, b) => sum + b.split(/\s+/).length, 0) / bulletCount
      : 0;
  } else {
    // Bullet detection — matches MS-Word-normalized `•` plus -, *, and numbered lists.
    const bulletLines = text.split('\n').filter(line => /^[\s]*[•*-]\s/.test(line.trim()) || /^[\s]*\d+\.\s/.test(line.trim()));
    bulletCount = bulletLines.length;
    bulletsWithMetrics = bulletLines.filter(line => hasQuantifiedMetric(line.replace(/^\s*\d+\.\s+/, ''))).length;
    avgBulletLength = bulletCount > 0
      ? bulletLines.reduce((sum, line) => sum + line.trim().split(/\s+/).length, 0) / bulletCount
      : 0;
  }
  
  // Check for garbled text (excessive special chars, repeated chars, mojibake)
  // eslint-disable-next-line no-control-regex
  const garbledIndicators = (text.match(/[^\x00-\x7F]/g) || []).length / Math.max(text.length, 1);
  const hasGarbledText = garbledIndicators > 0.15; // >15% non-ASCII
  
  return { wordCount, bulletCount, bulletsWithMetrics, hasGarbledText, avgBulletLength };
}

/**
 * Compute parseability & readability score (0-100)
 * Text extraction quality, bullet structure, length sanity, no garbled text
 */
function computeParseabilityReadability(resume: ResumeRecord, rawText?: string, logicalBullets?: string[]): number {
  const { wordCount, bulletCount, bulletsWithMetrics, hasGarbledText } = computeParseabilityStats(resume, rawText, logicalBullets);
  
  // Scoring components
  let score = 0;
  const details: string[] = [];
  
  // Word count sanity (300-800 words ideal)
  if (wordCount >= 300 && wordCount <= 800) {
    score += 25;
    details.push('Word count in optimal range (300-800)');
  } else if (wordCount >= 150 && wordCount <= 1200) {
    score += 15;
    details.push('Word count acceptable');
  } else {
    details.push(`Word count ${wordCount} - outside ideal range`);
  }
  
  // Bullet structure
  if (bulletCount >= 5 && bulletCount <= 20) {
    score += 25;
    details.push(`${bulletCount} bullets - good structure`);
  } else if (bulletCount > 0) {
    score += 15;
    details.push(`${bulletCount} bullets - consider adding more`);
  } else {
    details.push('No bullet points detected');
  }
  
  // Bullets with metrics
  if (bulletCount > 0) {
    const metricRatio = bulletsWithMetrics / bulletCount;
    if (metricRatio >= 0.6) {
      score += 25;
      details.push(`${Math.round(metricRatio * 100)}% bullets have metrics`);
    } else if (metricRatio >= 0.3) {
      score += 15;
      details.push(`${Math.round(metricRatio * 100)}% bullets have metrics - add more`);
    } else {
      details.push(`Only ${Math.round(metricRatio * 100)}% bullets have metrics`);
    }
  }
  
  // No garbled text
  if (!hasGarbledText) {
    score += 25;
    details.push('Text extraction clean');
  } else {
    details.push('Possible text extraction issues (garbled characters)');
  }
  
  return Math.min(100, Math.round(score * 10) / 10);
}

/**
 * Compute impact & language quality score (0-100)
 * Quantified results, action verbs, low cliché density
 */
interface ImpactStats {
  quantifiedBullets: number;
  totalBullets: number;
  strongActionVerbs: number;
  clicheCount: number;
  passivePhraseCount: number;
  repeatedVerbCount: number;
}

/**
 * Compute impact & language quality stats (single source of truth for both the
 * score and the UI breakdown — previously the breakdown hardcoded zeros).
 *
 * Always evaluates the full normalized raw text (when provided) in addition to
 * structured fields, so action verbs, quantified bullets, clichés, and passive
 * phrases are computed from the complete document text.
 *
 * When `logicalBullets` (continuation-merged bullets from resumeParser) is
 * supplied, bullet counting, quantified-bullet count and opening-verb analysis
 * use those logical bullets instead of raw physical line splits, keeping Home
 * scoring identical to export. Cliché and passive-phrase scans remain full-text.
 */
function computeImpactStats(resume: ResumeRecord, rawText?: string, logicalBullets?: string[]): ImpactStats {
  const text = rawText ? normalizeResumeText(rawText) : extractAllText(resume);
  const textLower = text.toLowerCase();
  
  let totalBullets: number;
  let quantifiedBullets: number;
  let strongActionVerbs = 0;
  const firstVerbs: string[] = [];
  
  if (logicalBullets && logicalBullets.length > 0) {
    const eligible = getMetricEligibleLogicalBullets(logicalBullets);
    totalBullets = eligible.length;
    quantifiedBullets = eligible.filter(b => hasQuantifiedMetric(b)).length;
    for (const bullet of eligible) {
      const firstWord = bullet.split(/\s+/)[0]?.toLowerCase().replace(/[.,;:]$/, '');
      if (firstWord && isStrongActionVerb(firstWord)) strongActionVerbs++;
      if (firstWord) firstVerbs.push(firstWord);
    }
  } else {
    // Bullet detection — matches MS-Word-normalized `•` plus -, *, and numbered lists.
    const bulletLines = text.split('\n').filter(line => /^[\s]*[•*-]\s/.test(line.trim()) || /^[\s]*\d+\.\s/.test(line.trim()));
    totalBullets = bulletLines.length;
    quantifiedBullets = bulletLines.filter(line => hasQuantifiedMetric(line.replace(/^\s*\d+\.\s+/, ''))).length;
    bulletLines.forEach(line => {
      const trimmed = line.trim().replace(/^[•*-]\s*/, '').replace(/^\d+\.\s*/, '');
      const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase().replace(/[.,;:]$/, '');
      if (firstWord && isStrongActionVerb(firstWord)) strongActionVerbs++;
      if (firstWord) firstVerbs.push(firstWord);
    });
  }
  
  // Cliché count
  let clicheCount = 0;
  for (const cliche of CLIHÉ_WORDS) {
    const regex = new RegExp(`\\b${cliche.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    const matches = textLower.match(regex);
    if (matches) clicheCount += matches.length;
  }
  
  // Passive phrase count
  let passivePhraseCount = 0;
  for (const phrase of PASSIVE_PHRASES) {
    const regex = new RegExp(`\\b${phrase.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    const matches = textLower.match(regex);
    if (matches) passivePhraseCount += matches.length;
  }
  
  // Repeated opening verbs
  const verbCounts: Record<string, number> = {};
  firstVerbs.forEach(v => { verbCounts[v] = (verbCounts[v] || 0) + 1; });
  const repeatedVerbCount = Object.values(verbCounts).filter(c => c > 1).length;
  
  return { quantifiedBullets, totalBullets, strongActionVerbs, clicheCount, passivePhraseCount, repeatedVerbCount };
}

/**
 * Compute impact & language quality score (0-100)
 * Quantified results, action verbs, low cliché density
 */
function computeImpactLanguageQuality(resume: ResumeRecord, rawText?: string, logicalBullets?: string[]): number {
  const { quantifiedBullets, totalBullets, strongActionVerbs, clicheCount, passivePhraseCount, repeatedVerbCount } = computeImpactStats(resume, rawText, logicalBullets);
  
  // Scoring
  let score = 0;
  const details: string[] = [];
  
  // Quantified bullets (0-30 pts)
  if (totalBullets > 0) {
    const quantRatio = quantifiedBullets / totalBullets;
    if (quantRatio >= 0.7) {
      score += 30;
      details.push(`${Math.round(quantRatio * 100)}% bullets quantified`);
    } else if (quantRatio >= 0.4) {
      score += 20;
      details.push(`${Math.round(quantRatio * 100)}% bullets quantified - add more metrics`);
    } else if (quantRatio > 0) {
      score += 10;
      details.push(`Only ${Math.round(quantRatio * 100)}% bullets quantified`);
    } else {
      details.push('No quantified bullets');
    }
  }
  
  // Strong action verbs (0-25 pts)
  if (totalBullets > 0) {
    const verbRatio = strongActionVerbs / totalBullets;
    if (verbRatio >= 0.7) {
      score += 25;
      details.push(`${strongActionVerbs} strong action verbs`);
    } else if (verbRatio >= 0.4) {
      score += 15;
      details.push(`${strongActionVerbs} strong action verbs - use more`);
    } else {
      score += 5;
      details.push(`Only ${strongActionVerbs} strong action verbs`);
    }
  }
  
  // Low cliché density (0-20 pts)
  if (clicheCount === 0) {
    score += 20;
    details.push('No clichés detected');
  } else if (clicheCount <= 2) {
    score += 15;
    details.push(`${clicheCount} cliché(s) found`);
  } else if (clicheCount <= 5) {
    score += 10;
    details.push(`${clicheCount} clichés - consider removing`);
  } else {
    details.push(`${clicheCount} clichés - high density`);
  }
  
  // Low passive phrase count (0-15 pts)
  if (passivePhraseCount === 0) {
    score += 15;
    details.push('No passive duty phrases');
  } else if (passivePhraseCount <= 2) {
    score += 10;
    details.push(`${passivePhraseCount} passive phrase(s)`);
  } else {
    score += 5;
    details.push(`${passivePhraseCount} passive phrases - rephrase as achievements`);
  }
  
  // No repeated opening verbs (0-10 pts)
  if (repeatedVerbCount === 0) {
    score += 10;
    details.push('All opening verbs unique');
  } else if (repeatedVerbCount <= 2) {
    score += 5;
    details.push(`${repeatedVerbCount} repeated opening verb(s)`);
  } else {
    details.push(`${repeatedVerbCount} repeated opening verbs - vary your verbs`);
  }
  
  return Math.min(100, Math.round(score * 10) / 10);
}

/**
 * Parse date range string into start/end years
 * Returns { startYear, endYear, isPresent, originalString } or null if unparseable
 */
function parseDateRange(dateStr: string): { startYear: number; endYear: number; isPresent: boolean; original: string } | null {
  const str = dateStr.trim();
  if (!str) return null;
  
  // Handle "Present", "Current", "Now"
  const isPresent = /present|current|now|ongoing/i.test(str);
  
  // Extract years (4-digit)
  const years = str.match(/\b(19|20)\d{2}\b/g);
  if (!years || years.length === 0) return null;
  
  const startYear = Number(years[0]);
  const endYear = isPresent ? new Date().getFullYear() : Number(years[years.length - 1]);
  
  return { startYear, endYear, isPresent, original: str };
}

/**
 * Validate date chronology and collect issues
 */
function validateDateChronology(resume: ResumeRecord): ATSBreakdown['date_issues'] {
  const currentYear = new Date().getFullYear();
  const maxFutureYear = currentYear + 4; // Allow expected graduation up to 4 years ahead
  
  const invertedRanges: Array<{ section: string; entry: string; start: number; end: number; contextLine: string }> = [];
  const implausibleFutureDates: Array<{ section: string; entry: string; date: string; contextLine: string }> = [];
  const missingDates: Array<{ section: string; entry: string; contextLine: string }> = [];
  
  // Sections to check
  const sectionsToCheck = [
    { key: 'workExperience', label: 'Work Experience' },
    { key: 'education', label: 'Education' },
    { key: 'personalProjects', label: 'Projects' },
  ];
  
  for (const { key, label } of sectionsToCheck) {
    if (!isSectionVisible(resume, key) || !Array.isArray(resume[key])) continue;
    
    for (const entry of resume[key]) {
      if (!entry || typeof entry !== 'object') continue;
      
      const dateStr = entry.date || entry.years;
      if (!dateStr || typeof dateStr !== 'string' || !dateStr.trim()) {
        // Missing date: only work experience entries require dates in ATS tools.
        // Personal / open-source projects do not require dates and must not be
        // flagged as "Missing Dates".
        if (key !== 'workExperience') continue;
        const labelText = [
          entry.jobTitle,
          entry.company,
          entry.school,
          entry.degree,
          entry.name,
          entry.project,
        ]
          .filter(Boolean)
          .join(' ');
        // Skip if the identifying label already carries a recognizable date/year.
        if (/\b(19|20)\d{2}\b/.test(labelText) || /\bpresent\b/i.test(labelText)) {
          continue;
        }
        // Skip table-header noise (mark-sheet / MS-Word table columns).
        if (/^(?:sr\.?\s*no|s\.?\s*no|university\s*\/?\s*board|yearofpassing|percentages?)\b/i.test(labelText)) {
          continue;
        }
        // Never emit "Unknown entry": skip entries with no meaningful label.
        if (!labelText.trim()) {
          continue;
        }
        missingDates.push({
          section: label,
          entry: labelText,
          contextLine: labelText,
        });
        continue;
      }
      
      const parsed = parseDateRange(dateStr);
      if (!parsed) continue;
      
      // Check inverted range (start > end and not "Present")
      if (!parsed.isPresent && parsed.startYear > parsed.endYear) {
        const contextLine = [
          entry.company || entry.school || entry.name || '',
          entry.jobTitle || entry.title || entry.degree || '',
          dateStr
        ].filter(Boolean).join(' | ');
        
        invertedRanges.push({
          section: label,
          entry: contextLine,
          start: parsed.startYear,
          end: parsed.endYear,
          contextLine,
        });
      }
      
      // Check implausible future dates (end year > maxFutureYear and not education)
      // For education, allow expected graduation up to currentYear + 4
      const isEducation = key === 'education';
      if (!parsed.isPresent && parsed.endYear > maxFutureYear && !isEducation) {
        const contextLine = [
          entry.company || entry.school || entry.name || '',
          entry.jobTitle || entry.title || entry.degree || '',
          dateStr
        ].filter(Boolean).join(' | ');
        
        implausibleFutureDates.push({
          section: label,
          entry: contextLine,
          date: dateStr,
          contextLine,
        });
      }
      
      // For education, check if graduation year is implausibly far in future
      if (isEducation && !parsed.isPresent && parsed.endYear > maxFutureYear) {
        const contextLine = [
          entry.school || entry.name || '',
          entry.degree || '',
          dateStr
        ].filter(Boolean).join(' | ');
        
        implausibleFutureDates.push({
          section: label,
          entry: contextLine,
          date: dateStr,
          contextLine,
        });
      }
    }
  }
  
  // Custom sections
  if (resume['customSections'] && typeof resume['customSections'] === 'object') {
    for (const [key, section] of Object.entries(resume['customSections'])) {
      if (!isSectionVisible(resume, key) || !section || typeof section !== 'object' || !Array.isArray((section as { items: ChronologyEntry[] }).items)) continue;
      
      const label = key.charAt(0).toUpperCase() + key.slice(1).replace(/[-_]/g, ' ');
      
      for (const entry of (section as { items: ChronologyEntry[] }).items) {
        if (!entry || typeof entry !== 'object') continue;
        
        const dateStr = entry.date || entry.years;
        if (!dateStr || typeof dateStr !== 'string' || !dateStr.trim()) {
          // Custom sections do not require dates for ATS purposes; only
          // work experience entries produce "Missing Dates" warnings.
          continue;
        }
        
        const parsed = parseDateRange(dateStr);
        if (!parsed) continue;
        
        if (!parsed.isPresent && parsed.startYear > parsed.endYear) {
          const contextLine = [
            entry.company || '',
            entry.title || '',
            dateStr
          ].filter(Boolean).join(' | ');
          
          invertedRanges.push({
            section: label,
            entry: contextLine,
            start: parsed.startYear,
            end: parsed.endYear,
            contextLine,
          });
        }
        
        if (!parsed.isPresent && parsed.endYear > maxFutureYear) {
          const contextLine = [
            entry.company || '',
            entry.title || '',
            dateStr
          ].filter(Boolean).join(' | ');
          
          implausibleFutureDates.push({
            section: label,
            entry: contextLine,
            date: dateStr,
            contextLine,
          });
        }
      }
    }
  }
  
  return {
    invertedRanges,
    implausibleFutureDates,
    missingDates,
  };
}

/**
 * Order keywords as the job posting lists them; unknown ones last, A-Z
 */
function orderKeywordsByPosting(keywords: string[], jobKeywords: ResumeRecord): string[] {
  const rank: Record<string, number> = {};
  let rankIndex = 0;
  
  for (const field of ['required_skills', 'preferred_skills', 'keywords'] as const) {
    for (const keyword of jobKeywords[field] || []) {
      if (typeof keyword === 'string') {
        const lower = keyword.toLowerCase();
        if (!(lower in rank)) {
          rank[lower] = rankIndex++;
        }
      }
    }
  }
  
  return [...keywords].sort((a, b) => {
    const ra = rank[a.toLowerCase()] ?? rankIndex;
    const rb = rank[b.toLowerCase()] ?? rankIndex;
    if (ra !== rb) return ra - rb;
    return a.localeCompare(b);
  });
}

/**
 * Generate actionable recommendations based on sub-scores
 */
function generateRecommendations(
  subScores: ATSScoreResult['sub_scores'],
  role: string,
  missingKeywords: string[],
  injectableKeywords: string[],
  breakdown?: ATSBreakdown
): string[] {
  const tips: string[] = [];
  
  const keywordScore = subScores.keyword_match || 0;
  const skillsScore = subScores.skills_coverage || 0;
  const sectionScore = subScores.section_completeness || 0;
  const titleScore = subScores.title_match;
  const dateScore = subScores.date_consistency;
  const contactScore = subScores.contact_essentials || 0;
  const parseScore = subScores.parseability_readability || 0;
  const impactScore = subScores.impact_language_quality || 0;
  
  if (titleScore !== null && titleScore < TITLE_IN_HEADLINE) {
    tips.push(
      `Use the exact job title "${role}" in your resume headline. Recruiters ` +
      'filter by title literally, so synonyms are missed. Edit the headline in ' +
      'the Builder; tailoring does not change it.'
    );
  }
  
  if (keywordScore < 60 && missingKeywords.length > 0 && subScores.keyword_match !== null) {
    const top = missingKeywords.slice(0, 5).join(', ');
    tips.push(`Add these high-priority missing keywords: ${top}.`);
  }
  
  if (injectableKeywords.length > 0) {
    const topInjectable = injectableKeywords.slice(0, 5).join(', ');
    tips.push(
      `The following skills are in your master resume but not in this tailored version. Consider adding them: ${topInjectable}.`
    );
  }
  
  if (skillsScore < 60 && subScores.skills_coverage !== null) {
    tips.push(
      'Expand your Skills section to include more of the tools and technologies listed in the job description.'
    );
  }
  
  if (sectionScore < 100) {
    tips.push(
      'Make sure your resume shows contact details and visible Summary, Work Experience, Education, and Skills sections.'
    );
  }
  
  if (dateScore !== null && dateScore < 100) {
    tips.push(
      'Write every date range in one format (e.g., "Jan 2020 - Mar 2023"). Mixed formats can make an ATS miscount your years of experience.'
    );
  }
  
  if (contactScore < 80) {
    tips.push(
      'Add missing contact details: email, phone, location, and LinkedIn/GitHub profile links. ATS systems often filter by these.'
    );
  }
  
  if (parseScore < 70) {
    tips.push(
      'Improve readability: use clear bullet points (5-15 bullets), add metrics to bullets, and ensure text extracts cleanly from your PDF.'
    );
  }
  
  if (impactScore < 60) {
    tips.push(
      'Strengthen your bullets: start with strong action verbs (built, led, improved, reduced), add numbers/percentages, and remove clichés like "results-driven" or "team player".'
    );
  }
  if (subScores.keyword_match === null) {
    if (breakdown?.impact_language_quality.passivePhraseCount) {
      tips.push('Replace passive duty phrases with specific actions you took and outcomes you can verify.');
    }
    if (breakdown?.impact_language_quality.repeatedVerbCount) {
      tips.push('Vary repeated opening verbs across your achievement bullets.');
    }
    if (breakdown?.impact_language_quality.totalBullets &&
        breakdown.impact_language_quality.quantifiedBullets < breakdown.impact_language_quality.totalBullets) {
      tips.push('Add measurable results to unquantified bullets where you have verified numbers.');
    }
    tips.push('Paste a job description for role-specific keyword matching.');
  }
  
  // Date chronology issues
  if (breakdown?.date_issues) {
    const { invertedRanges, implausibleFutureDates, missingDates } = breakdown.date_issues;
    
    if (invertedRanges.length > 0) {
      tips.push(
        `Fix ${invertedRanges.length} inverted date range(s) (start date after end date). Example: "${invertedRanges[0]?.contextLine ?? ''}".`
      );
    }
    
    if (implausibleFutureDates.length > 0) {
      tips.push(
        `Fix ${implausibleFutureDates.length} implausible future date(s). Example: "${implausibleFutureDates[0]?.contextLine ?? ''}".`
      );
    }
    
    if (missingDates.length > 0) {
      tips.push(
        `Add missing dates to ${missingDates.length} experience/education entry/entries. Example: "${missingDates[0]?.contextLine ?? ''}".`
      );
    }
  }
  
  if (subScores.keyword_match !== null && keywordScore >= 80 && skillsScore >= 80) {
    tips.push(
      'Strong keyword and skills alignment. Consider quantifying your achievements with metrics and numbers.'
    );
  }
  
  if (tips.length === 0) {
    tips.push(
      'Your resume is well-aligned with the job description. Review for any niche certifications or tools to add.'
    );
  }
  
  return tips;
}

/**
 * Main ATS Score Computation
 * 
 * @param refinedResume - The fully processed resume data
 * @param jobKeywords - Extracted JD keywords (role, required_skills, etc.)
 * @param keywordMatchPercentage - Final keyword match % from refiner
 * @param missingKeywords - Keywords absent from tailored resume
 * @param injectableKeywords - Keywords absent but present in master resume
 * @returns ATSScoreResult with overall score, breakdown, and recommendations
 */
export function computeATSScore(
  refinedResume: ResumeRecord,
  jobKeywords: ResumeRecord,
  keywordMatchPercentage: number | null,
  missingKeywords: string[],
  injectableKeywords: string[],
  rawResumeText?: string, // raw normalized text — stats functions always evaluate full text in addition to structured fields
  pdfLinkUrls?: string[], // clickable hyperlink annotation URLs extracted from the PDF (contact detection)
  logicalBullets?: string[] // continuation-merged logical bullets shared with export / slop detection
): ATSScoreResult {
  // Validate resume first
  const personalInfo = refinedResume['personalInfo'] || {};
  const hasContact = Boolean(personalInfo.email || personalInfo.phone);
  const hasExperience = Boolean(refinedResume['workExperience']?.length);
  const hasEducation = Boolean(refinedResume['education']?.length);
  const hasSkills = Boolean(refinedResume['additional']?.technicalSkills?.length);
  const coreSections = [hasContact, hasExperience, hasEducation, hasSkills].filter(Boolean).length;
  const isValidResume = coreSections >= 2;
  
  let warningMessage: string | undefined;
  if (!isValidResume) {
    const missing = [];
    if (!hasContact) missing.push('Contact Info');
    if (!hasExperience) missing.push('Work Experience');
    if (!hasEducation) missing.push('Education');
    if (!hasSkills) missing.push('Skills');
    warningMessage = `This file doesn't look like a resume. Missing: ${missing.slice(0, 4).join(', ')}. Upload a resume for accurate ATS scoring.`;
  }
  
  // Order keywords consistently
  const orderedMissing = orderKeywordsByPosting(missingKeywords, jobKeywords);
  const orderedInjectable = orderKeywordsByPosting(injectableKeywords, jobKeywords);
  
  // When no job description was provided, JD-dependent sub-scores are null (N/A)
  // so ATS_WEIGHTS redistributes their weight across the resume-only dimensions.
  const hasJd = keywordMatchPercentage !== null;

  // Compute sub-scores
  const subScores = {
    keyword_match: keywordMatchPercentage !== null ? Math.min(100, Math.max(0, keywordMatchPercentage)) : null,
    skills_coverage: hasJd ? computeSkillsCoverage(refinedResume, jobKeywords, rawResumeText) : null,
    title_match: hasJd ? computeTitleMatch(refinedResume, jobKeywords) : null,
    section_completeness: computeSectionCompleteness(refinedResume, rawResumeText),
    date_consistency: computeDateConsistency(refinedResume),
    contact_essentials: computeContactEssentials(refinedResume, rawResumeText, pdfLinkUrls),
    parseability_readability: computeParseabilityReadability(refinedResume, rawResumeText, logicalBullets),
    impact_language_quality: computeImpactLanguageQuality(refinedResume, rawResumeText, logicalBullets),
  };
  
  // Full normalized text — always available for contact/parseability/impact stats
  // so Indian location fallbacks like "Chhatarpur M.P. , India." are detected
  // from the complete document text, not just structured fields.
  const fullText = (rawResumeText ? normalizeResumeText(rawResumeText) : extractAllText(refinedResume)).toLowerCase();
  // Link-annotation URLs extracted from the PDF (clickable LinkedIn / GitHub / Portfolio text
  // that may not appear as plain text). Lowercased for case-insensitive matching.
  const linkUrlsText = (pdfLinkUrls || []).map(u => u.toLowerCase()).join(' ');

  // Compute detailed breakdown for UI
  const breakdown: ATSBreakdown = {
    contact_essentials: {
      score: subScores.contact_essentials || 0,
      hasEmail: EMAIL_RE.test(personalInfo.email || '') || EMAIL_RE.test(fullText),
      hasPhone: PHONE_RE.test(personalInfo.phone || '') || INDIAN_PHONE_RE.test(fullText),
      hasLocation:
        Boolean(personalInfo.location) ||
        /[a-z]+,\s*[a-z]{2,}/i.test(fullText) ||
        INDIAN_STATE_ABBR_RE.test(fullText) ||
        INDIA_RE.test(fullText) ||
        CURRENT_LOCATION_RE.test(fullText),
      hasLinkedIn: Boolean(personalInfo.linkedin) || LINKEDIN_RE.test(fullText) || LINKEDIN_RE.test(linkUrlsText),
      hasGitHub: Boolean(personalInfo.github) || GITHUB_RE.test(fullText) || GITHUB_RE.test(linkUrlsText),
      hasPortfolio: Boolean(personalInfo.website) || PORTFOLIO_RE.test(fullText) || PORTFOLIO_RE.test(linkUrlsText),
      details: [],
    },
    section_structure: {
      score: subScores.section_completeness || 0,
      hasSummary: Boolean(refinedResume['summary']) && isSectionVisible(refinedResume, 'summary'),
      hasExperience: Boolean(refinedResume['workExperience']?.length) && isSectionVisible(refinedResume, 'workExperience'),
      hasEducation: Boolean(refinedResume['education']?.length) && isSectionVisible(refinedResume, 'education'),
      hasSkills: Boolean(refinedResume['additional']?.technicalSkills?.length) && isSectionVisible(refinedResume, 'additional'),
      hasProjects: Boolean(refinedResume['personalProjects']?.length) && isSectionVisible(refinedResume, 'personalProjects'),
      detectedSections: [],
      details: [],
    },
    parseability_readability: (() => {
      const s = computeParseabilityStats(refinedResume, rawResumeText, logicalBullets);
      return {
        score: subScores.parseability_readability || 0,
        wordCount: s.wordCount,
        bulletCount: s.bulletCount,
        bulletsWithMetrics: s.bulletsWithMetrics,
        hasGarbledText: s.hasGarbledText,
        avgBulletLength: s.avgBulletLength,
        details: [],
      };
    })(),
    impact_language_quality: (() => {
      const s = computeImpactStats(refinedResume, rawResumeText, logicalBullets);
      return {
        score: subScores.impact_language_quality || 0,
        quantifiedBullets: s.quantifiedBullets,
        totalBullets: s.totalBullets,
        strongActionVerbs: s.strongActionVerbs,
        clicheCount: s.clicheCount,
        passivePhraseCount: s.passivePhraseCount,
        repeatedVerbCount: s.repeatedVerbCount,
        details: [],
      };
    })(),
    date_consistency: (() => {
      const workExp = (Array.isArray(refinedResume['workExperience']) ? refinedResume['workExperience'] : []) as { date?: string; years?: string }[];
      const detectedDates = workExp
        .map((e) => e.date || e.years)
        .filter((v): v is string => typeof v === 'string');
      const score = subScores.date_consistency ?? 0;
      const consistent = score >= 100;
      const details = detectedDates.length
        ? [`Detected work-experience dates: ${detectedDates.join(', ')}`]
        : ['No work-experience dates found.'];
      return { score, detectedDates, consistent, details };
    })(),
    date_issues: validateDateChronology(refinedResume),
  };
  
  // Calculate overall score with weight redistribution for None values
  const scored: Record<string, number> = {};
  for (const [key, value] of Object.entries(subScores)) {
    if (value !== null) {
      scored[key] = value;
    }
  }
  
  const totalWeight = Object.keys(scored).reduce((sum, key) => sum + (ATS_WEIGHTS[key] ?? 0), 0);
  const overall = totalWeight > 0
    ? Object.entries(scored).reduce((sum, [key, value]) => sum + value * (ATS_WEIGHTS[key] ?? 0), 0) / totalWeight
    : 0;
  
  const recommendations = generateRecommendations(
    subScores,
    String(jobKeywords['role'] || '').trim(),
    orderedMissing,
    orderedInjectable,
    breakdown
  );
  
  return {
    overall_score: Math.round(overall * 10) / 10,
    sub_scores: {
      keyword_match: subScores.keyword_match !== null ? Math.round(subScores.keyword_match * 10) / 10 : null,
      skills_coverage: subScores.skills_coverage !== null ? Math.round(subScores.skills_coverage * 10) / 10 : null,
      title_match: subScores.title_match !== null ? Math.round(subScores.title_match * 10) / 10 : null,
      section_completeness: Math.round(subScores.section_completeness * 10) / 10,
      date_consistency: subScores.date_consistency !== null ? Math.round(subScores.date_consistency * 10) / 10 : null,
      contact_essentials: Math.round(subScores.contact_essentials * 10) / 10,
      parseability_readability: Math.round(subScores.parseability_readability * 10) / 10,
      impact_language_quality: Math.round(subScores.impact_language_quality * 10) / 10,
    },
    missing_keywords: orderedMissing.slice(0, 10),
    injectable_keywords: orderedInjectable.slice(0, 10),
    recommendations,
    isValidResume,
    warningMessage,
    breakdown,
  };
}

/**
 * Get human-readable label for sub-score
 */
export function getSubScoreLabel(key: keyof ATSScoreResult['sub_scores']): string {
  const labels: Record<string, string> = {
    keyword_match: 'Keyword Match',
    skills_coverage: 'Skills Coverage',
    title_match: 'Title Match',
    section_completeness: 'Section Completeness',
    date_consistency: 'Date Consistency',
    contact_essentials: 'Contact & Essentials',
    parseability_readability: 'Formatting & Readability',
    impact_language_quality: 'Impact & Language Quality',
  };
  return labels[key] || key;
}

/**
 * Get color for score (for UI)
 */
export function getScoreColor(score: number | null): 'green' | 'amber' | 'red' | 'gray' {
  if (score === null) return 'gray';
  if (score >= 80) return 'green';
  if (score >= 60) return 'amber';
  return 'red';
}
