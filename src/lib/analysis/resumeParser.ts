/**
 * Resume Section Parser - Adapted from OpenResume's proven section-grouping
 * and feature-scoring architecture (D:\github-tolls\open-resume\src\app\lib\parse-resume-from-pdf\)
 * 
 * This module provides:
 * - Line grouping from raw text
 * - Section detection via heading heuristics
 * - Feature-scoring extraction for Profile, Work Experience, Education, Projects, Skills
 * - Indian phone number (+91/10-digit) and degree (B.Tech, B.E., B.Com, BCA, MCA, MBA, B.Sc, CGPA) support
 */

import { normalizeResumeText } from './atsScore';
import type { PdfTextItem } from '@/components/islands/PDFExtractor';

// ============================================================================
// Types (adapted from OpenResume)
// ============================================================================

export interface TextItem {
  text: string;
  lineIndex: number;
  isBold: boolean;
  isUpperCase: boolean;
  fontSize?: number;
  // Positional metadata (populated only by the pdfItems path).
  x?: number;
  y?: number;
  width?: number;
}

export interface Line {
  items: TextItem[];
  lineIndex: number;
  // Vertical metadata (populated only by the pdfItems path).
  y?: number;
  gapToPrev?: number;
}

export interface Section {
  name: string;
  lines: Line[];
  startLineIndex: number;
  endLineIndex: number;
}

export interface ParsedResume {
  sections: Section[];
  profile: ProfileData;
  workExperience: WorkExperience[];
  education: Education[];
  projects: Project[];
  skills: SkillData;
  detectedSectionNames: string[];
}

export interface ProfileData {
  name: string;
  headline?: string;
  email: string;
  phone: string;
  location: string;
  url: string;
  summary: string;
}

export interface WorkExperience {
  company: string;
  jobTitle: string;
  date: string;
  descriptions: string[];
}

export interface Education {
  school: string;
  degree: string;
  gpa: string;
  date: string;
  descriptions: string[];
}

export interface Project {
  name: string;
  stack?: string;
  date: string;
  descriptions: string[];
  links?: Array<{ label: string; url: string }>;
}

export interface SkillData {
  featuredSkills: string[];
  descriptions: string[];
}

/** Keep labeled rows intact while retaining skills from unlabeled rows. */
export function formatSkillsForExport(skills: SkillData): string[] {
  const categories = skills.descriptions.filter(line => /^[\w &/+-]{2,40}:\s*\S/.test(line));
  if (!categories.length) return [...new Set([...skills.featuredSkills, ...skills.descriptions])];
  const listed = categories.flatMap(line => splitSkills(line.slice(line.indexOf(':') + 1)))
    .map(part => part.trim().toLowerCase());
  return [...skills.featuredSkills.filter(skill => !listed.includes(skill.toLowerCase())), ...skills.descriptions];
}

// ============================================================================
// Constants - Section Keywords (from OpenResume + Indian variants)
// ============================================================================

const PRIMARY_SECTION_KEYWORDS = [
  'experience',
  'education',
  'project',
  'skill',
  'profile',
  'summary',
  'objective',
];

const SECONDARY_SECTION_KEYWORDS = [
  'work',
  'employment',
  'history',
  'job',
  'career',
  'professional',
  'academic',
  'qualification',
  'course',
  'certification',
  'award',
  'honor',
  'achievement',
  'publication',
  'patent',
  'volunteer',
  'extracurricular',
  'leadership',
  'training',
  'internship',
  'co-op',
  'coop',
  'proficienc', // Technical Proficiencies
  'capabilit',   // Key Capabilities
  'competenc',   // Core Competencies
];

const ALL_SECTION_KEYWORDS = [...PRIMARY_SECTION_KEYWORDS, ...SECONDARY_SECTION_KEYWORDS];

// Table-header row keywords (Indian mark-sheets and MS-Word tables). A line
// matching these is a column header, never a section heading.
const TABLE_HEADER_RE = /^(?:sr?\.?\s*no|roll\s*no)\b|^(?:(?:year\s*of\s*passing|university\s*\/?\s*board|percentages?|division|grade|subject|paper|max\s*marks|obtained\s*marks)\b[\s|,/:]*)+$/i;

// Indian degree keywords
const INDIAN_DEGREE_KEYWORDS = [
  'b.tech', 'btech', 'b.tech.',
  'b.e.', 'be', 'b.e',
  'b.com', 'bcom', 'b.com.',
  'bca', 'b.c.a.',
  'b.sc', 'bsc', 'b.sc.',
  'b.sc.', 'b.sc (hons)', 'bsc (hons)',
  'm.tech', 'mtech', 'm.tech.',
  'm.e.', 'me', 'm.e',
  'mca', 'm.c.a.',
  'm.sc', 'msc', 'm.sc.',
  'mba', 'm.b.a.',
  'm.com', 'mcom',
  'phd', 'ph.d.', 'ph.d',
  'diploma', 'polytechnic',
  'cgpa', 'gpa', 'percentage', 'marks',
  'bachelor', 'master', 'doctorate',
  'engineering', 'technology', 'science', 'commerce', 'arts',
  'computer', 'information technology', 'electronics', 'electrical',
  'mechanical', 'civil', 'chemical', 'aerospace',
];

// ============================================================================
// Text Processing Utilities
// ============================================================================

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function hasLetter(text: string): boolean {
  return /[a-zA-Z]/.test(text);
}

function isAllUpperCase(text: string): boolean {
  return hasLetter(text) && text.toUpperCase() === text;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function startsWithCapital(text: string): boolean {
  return /^[A-Z]/.test(text.trim());
}

/**
 * Normalize PDF kerning-split section headings on all-caps candidates.
 * Collapses Canva/Figma inter-letter kerning spaces so headings like
 * "E X P E R I E N C E" → "experience" and
 * "W O R K   E X P E R I E N C E" → "work experience" match known section
 * keywords. Normal Title-Case multi-word phrases (e.g. "Work Experience")
 * bypass this and are returned lowercased unchanged.
 */
function normalizeSectionName(text: string): string {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();
  if (!isAllUpperCase(trimmed)) return lower;

  // Detect Canva-style kerning: every space-separated token is a single
  // letter (e.g. "E X P E R I E N C E"). Multi-space runs are word gaps.
  const spaceTokens = trimmed.split(/\s+/);
  const isKerned = spaceTokens.length > 1 && spaceTokens.every((t) => t.length === 1);

  let collapsed: string;
  if (isKerned) {
    // Remove inter-letter single spaces, preserve multi-space word gaps.
    const placeholder = '\x00';
    collapsed = trimmed
      .replace(/\s{2,}/g, placeholder) // word gaps → placeholder
      .replace(/\s/g, '')               // kerning single spaces → removed
      .replace(new RegExp(placeholder, 'g'), ' '); // restore word gaps
  } else {
    // Normal all-caps multi-word: just collapse wide gaps to single spaces.
    collapsed = trimmed.replace(/\s{2,}/g, ' ');
  }

  const collapsedLower = collapsed.toLowerCase();

  // Known section keyword present in the collapsed form.
  if (ALL_SECTION_KEYWORDS.some((kw) => collapsedLower.includes(kw.toLowerCase()))) {
    return collapsedLower;
  }

  // Residual kerning across word boundaries (no spaces at all).
  const noSpaces = collapsed.replace(/\s+/g, '').toLowerCase();
  if (ALL_SECTION_KEYWORDS.some((kw) => noSpaces.includes(kw.replace(/\s+/g, '')))) {
    return collapsedLower;
  }

  return collapsedLower;
}

function hasOnlyLettersSpacesAmpersands(text: string): boolean {
  // Allow parentheses: section headings often carry a trailing qualifier,
  // e.g. "Skills (Technical)", "Skills (table parsing test)",
  // "Experience (Work)". Without this, such headings fail section detection
  // and their comma/pipe-separated content is lost from featuredSkills.
  return /^[A-Za-z\s&()]+$/.test(text.trim());
}

// ============================================================================
// Line Grouping (from OpenResume's group-text-items-into-lines)
// ============================================================================

/**
 * Groups raw text into lines, preserving basic structure
 */
function groupTextIntoLines(text: string): Line[] {
  const rawLines = text.split('\n');
  const lines: Line[] = [];
  
  for (let i = 0; i < rawLines.length; i++) {
    const rawLine = rawLines[i] ?? '';
    const trimmed = rawLine.trim();
    
    if (!trimmed) continue;
    
    // Simple heuristic: detect if line looks like a heading
    const isBold = isAllUpperCase(trimmed) && wordCount(trimmed) <= 4;
    const isUpperCase = isAllUpperCase(trimmed);
    
    lines.push({
      items: [{
        text: trimmed,
        lineIndex: i,
        isBold,
        isUpperCase,
      }],
      lineIndex: i,
    });
  }
  
  return lines;
}

// ============================================================================
// PDF Positional Line Grouping (from OpenResume's group-text-items-into-lines)
// ============================================================================

/**
 * Tolerance (in points) for treating two text items as belonging to the same
 * visual line. Mirrors PDFExtractor's PDF_LINE_Y_TOLERANCE.
 */
const PDF_PARSER_LINE_Y_TOLERANCE = 3;

/**
 * Groups PdfTextItem[] into visual lines, merging adjacent items on the same
 * line whose horizontal gap is <= typicalCharWidth (fixing Canva/Word kerning
 * splits like "W O R K" / "EXPER IENCE" at the geometry level).
 *
 * Each resulting Line carries `y` and `gapToPrev` for vertical line-gap
 * subsection splitting downstream.
 */
/**
 * Drop zero-height ghost text items that duplicate a real-height item at the
 * same (page, x, y). pdfjs-dist sometimes emits an h=0 placeholder item
 * alongside the real one; keeping both inflates counts and skews bold/kerning
 * heuristics.
 */
function dedupePdfGhostItems(items: PdfTextItem[]): PdfTextItem[] {
  const realKeys = new Set<string>();
  for (const item of items) {
    if ((item.height ?? 0) > 0) {
      realKeys.add(ghostKey(item));
    }
  }
  return items.filter((item) => {
    if ((item.height ?? 0) === 0 && realKeys.has(ghostKey(item))) return false;
    return true;
  });
}

function ghostKey(item: PdfTextItem): string {
  return `${item.page ?? 1}|${Math.round((item.x ?? 0) * 100)}|${Math.round((item.y ?? 0) * 100)}|${item.text}`;
}

function groupPdfItemsIntoLines(pdfItems: PdfTextItem[]): Line[] {
  if (pdfItems.length === 0) return [];

  // Sort strictly by page ascending FIRST (never interleave items across
  // pages), then y descending (top to bottom; pdfjs y grows upward from
  // the page bottom), then x ascending (left to right) within the same line.
  const sorted = dedupePdfGhostItems(pdfItems).map(item => ({ ...item })).sort((a, b) => {
    const pa = a.page ?? 1;
    const pb = b.page ?? 1;
    if (pa !== pb) return pa - pb;
    if (a.column !== b.column) return (a.column ?? 0) - (b.column ?? 0);
    const ya = Math.round(a.y);
    const yb = Math.round(b.y);
    if (ya !== yb) return yb - ya;
    return (a.x ?? 0) - (b.x ?? 0);
  });

  // Cluster items into lines by rounded Y within tolerance.
  const lines: Array<{ items: PdfTextItem[]; y: number }> = [];
  let current: PdfTextItem[] = [];
  let currentY: number | null = null;

  const flush = () => {
    if (current.length === 0) return;
    current.sort((a, b) => a.x - b.x);
    lines.push({ items: [...current], y: currentY! });
    current = [];
    currentY = null;
  };

  for (const item of sorted) {
    const y = Math.round(item.y);
    const first = current[0];
    if (currentY === null || (first?.page === item.page && first.column === item.column &&
        Math.abs(y - currentY) <= PDF_PARSER_LINE_Y_TOLERANCE)) {
      const prev = current[current.length - 1];
      if (prev && prev.text === item.text && prev.x === item.x && prev.y === item.y) continue;
      current.push(item);
      if (currentY === null) currentY = y;
    } else {
      flush();
      current = [item];
      currentY = y;
    }
  }
  flush();

  // Compute typical character width from the most common font+height pair.
  const typicalCharWidth = getTypicalCharWidth(lines.flatMap((line) => line.items));

  // Merge adjacent items on the same line whose horizontal gap <= typicalCharWidth.
  // Iterate right-to-left so splicing doesn't disturb earlier indices.
  for (const line of lines) {
    for (let i = line.items.length - 1; i > 0; i--) {
      const currentItem = line.items[i]!;
      const leftItem = line.items[i - 1]!;
      const leftItemXEnd = leftItem.x + leftItem.width;
      const distance = currentItem.x - leftItemXEnd;
      if (distance <= typicalCharWidth) {
        const repeated = leftItem.text.length > 1 && leftItem.text === currentItem.text;
        const separator = repeated || (!joinsContactFragments(leftItem.text, currentItem.text, distance) &&
          (distance > 2 || shouldAddSpaceBetweenText(leftItem.text, currentItem.text)))
          ? ' '
          : '';
        leftItem.text = leftItem.text + separator + currentItem.text;
        const currentItemXEnd = currentItem.x + currentItem.width;
        leftItem.width = currentItemXEnd - leftItem.x;
        line.items.splice(i, 1);
      }
    }
  }

  return lines.map((line, i) => {
    const textItems = line.items.map((item) => ({
      text: item.text,
      lineIndex: i,
      isBold: item.isBold,
      isUpperCase: isAllUpperCase(item.text),
      x: item.x,
      y: item.y,
      width: item.width,
    }));
    return {
      items: textItems,
      lineIndex: i,
      y: line.y,
      gapToPrev: i === 0 ? 0 : lines[i - 1]!.y - line.y,
    };
  });
}

/**
 * Return the width of a typical character. Extracts the most typically used
 * font family and font height, then computes the average character width using
 * text items that match. Mirrors OpenResume's getTypicalCharWidth.
 */
function getTypicalCharWidth(items: PdfTextItem[]): number {
  const filtered = items.filter((item) => item.text.trim() !== '');
  if (filtered.length === 0) return 0;

  const heightToCount: Record<number, number> = {};
  let commonHeight = 0;
  let heightMaxCount = 0;
  const fontNameToCount: Record<string, number> = {};
  let commonFontName = '';
  let fontNameMaxCount = 0;

  for (const item of filtered) {
    const h = Math.round(item.height);
    const prevH = heightToCount[h];
    heightToCount[h] = (prevH ?? 0) + 1;
    if (heightToCount[h]! > heightMaxCount) {
      commonHeight = h;
      heightMaxCount = heightToCount[h]!;
    }

    const prevF = fontNameToCount[item.fontName];
    fontNameToCount[item.fontName] = (prevF ?? 0) + item.text.length;
    if (fontNameToCount[item.fontName]! > fontNameMaxCount) {
      commonFontName = item.fontName;
      fontNameMaxCount = fontNameToCount[item.fontName]!;
    }
  }

  const commonItems = filtered.filter(
    (item) => Math.round(item.height) === commonHeight && item.fontName === commonFontName,
  );

  const [totalWidth, numChars] = commonItems.reduce(
    (acc, cur) => [acc[0] + cur.width, acc[1] + cur.text.length],
    [0, 0],
  );

  return numChars > 0 ? totalWidth / numChars : 0;
}

/**
 * Sometimes a space is lost while merging adjacent text items. This accounts
 * for some of those cases (e.g. punctuation boundaries).
 */
export function joinsContactFragments(left: string, right: string, gap: number): boolean {
  if (gap > 2 || /\s$/.test(left) || /^\s/.test(right)) return false;
  if (/^(?:https?:\/\/|www\.|\S+@)/i.test(right) && /(?:@|https?:\/\/|www\.)\S+$/i.test(left)) return false;
  return /(?:@|https?:|www\.)\S*$/i.test(left) || /^[@./]/.test(right) || /[./]$/.test(left);
}

function shouldAddSpaceBetweenText(leftText: string, rightText: string): boolean {
  const leftTextEnd = leftText[leftText.length - 1] ?? '';
  const rightTextStart = rightText[0] ?? '';
  const conditions = [
    [':', ',', '|'].includes(leftTextEnd) && rightTextStart !== ' ',
    leftTextEnd !== ' ' && '|'.includes(rightTextStart),
  ];
  return conditions.some((condition) => condition);
}

// ============================================================================
// Section Detection (from OpenResume's group-lines-into-sections)
// ============================================================================

/**
 * Determines if a line is a section title using OpenResume's heuristics:
 * 1. Bold + ALL CAPS (primary heuristic)
 * 2. Fallback: <= 2 words, letters/spaces/&, starts with capital, contains section keyword
 */
function isSectionTitle(line: Line, lineIndex: number): boolean {
  const item = line.items[0];
  if (!item) return false;
  
  const text = item.text.trim();
  
  // Skip first two lines (usually name/header)
  if (lineIndex < 2) return false;
  if (isSubLabel(text) || DURATION_RE.test(text) || /^Role\s*:/i.test(text)) return false;
  
  // Primary heuristic: Bold + ALL CAPS
  if (item.isBold && item.isUpperCase) {
    return true;
  }

  // Real isBold from PDF: bold Title-Case section headings
  // (e.g. "Work Experience", "Education", "Projects", "Skills") are reliably
  // detected using actual PDF font metadata. Table-header guard is preserved.
  if (item.isBold && !TABLE_HEADER_RE.test(text)) {
    const boldWordCount = wordCount(text);
    const boldIsShortHeading = boldWordCount >= 1 && boldWordCount <= 6;
    const boldStartsWithCap = startsWithCapital(text);
    const boldOnlyLettersSpacesAmp = hasOnlyLettersSpacesAmpersands(text);
    const boldHasSectionKeyword = ALL_SECTION_KEYWORDS.some((kw) =>
      text.toLowerCase().includes(kw.toLowerCase()),
    );
    if (
      boldIsShortHeading &&
      boldStartsWithCap &&
      boldOnlyLettersSpacesAmp &&
      boldHasSectionKeyword
    ) {
      return true;
    }
  }

  // Canva/Figma spaced-caps headings: all-caps where letters are kerned with
  // single spaces (e.g. "E X P E R I E N C E") or word gaps are wide
  // (e.g. "W O R K   E X P E R I E N C E"). Collapse kerning and match
  // against known section keywords so these are detected as titles. Table
  // header rows (e.g. mark-sheet columns) are rejected so they are never
  // misclassified as section headings.
  if (item.isUpperCase && !TABLE_HEADER_RE.test(text)) {
    const collapsed = normalizeSectionName(text);
    if (ALL_SECTION_KEYWORDS.some((kw) => collapsed.includes(kw.toLowerCase()))) {
      return true;
    }
  }

  // Fallback heuristic: Title-Case headings (e.g., Work Experience, Education,
  // Projects, Skills, Professional Work Experience, Technical Skills & Tools,
  // Technical Proficiencies, Key Capabilities, Core Competencies,
  // Academic Background) detected alongside ALL-CAPS headings.
  // Markdown heading prefixes (#, ##, ...) are stripped before checks so that
  // "## Work Experience" is detected the same as "Work Experience".
  // 1-6 words, letters/spaces/& only, starts with a capital, and contains a
  // known section keyword.
  const headingText = text.replace(/^#+\s*/, '');
  const wordCount_ = wordCount(headingText);
  const isShortHeading = wordCount_ >= 1 && wordCount_ <= 6;
  const startsWithCap = startsWithCapital(headingText);
  const onlyLettersSpacesAmp = hasOnlyLettersSpacesAmpersands(headingText);
  const hasSectionKeyword = ALL_SECTION_KEYWORDS.some(kw => 
    headingText.toLowerCase().includes(kw.toLowerCase())
  );
  
  return (
    isShortHeading &&
    startsWithCap &&
    onlyLettersSpacesAmp &&
    hasSectionKeyword &&
    !TABLE_HEADER_RE.test(headingText)
  );
}

/**
 * Groups lines into sections based on section titles
 */
function groupLinesIntoSections(lines: Line[]): Section[] {
  const sections: Section[] = [];
  let currentSectionName = 'profile'; // Default first section
  let currentSectionLines: Line[] = [];
  let sectionStartIndex = 0;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const inSkills = currentSectionName.includes('skill');
    const skillLabel = line.items[0]?.text.trim() ?? '';
    const standaloneSkill = inSkills && isAllUpperCase(skillLabel) &&
      !ALL_SECTION_KEYWORDS.some(kw => normalizeSectionName(skillLabel).includes(kw));
    if (!standaloneSkill && isSectionTitle(line, i)) {
      // Save previous section
      if (currentSectionLines.length > 0) {
        sections.push({
          name: currentSectionName,
          lines: currentSectionLines,
          startLineIndex: sectionStartIndex,
          endLineIndex: i - 1,
        });
      }
      
      // Start new section (strip markdown heading prefix so section names
      // are clean, e.g. "work experience" not "## work experience")
      currentSectionName = normalizeSectionName(line.items[0]?.text.replace(/^#+\s*/, '') ?? '');
      currentSectionLines = [];
      sectionStartIndex = i + 1;
    } else {
      currentSectionLines.push(line);
    }
  }
  
  // Don't forget the last section
  if (currentSectionLines.length > 0) {
    sections.push({
      name: currentSectionName,
      lines: currentSectionLines,
      startLineIndex: sectionStartIndex,
      endLineIndex: lines.length - 1,
    });
  }
  
  return sections;
}

// ============================================================================
// Feature Scoring System (from OpenResume's feature-scoring-system)
// ============================================================================

type FeatureScore = -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5;
type FeatureFn = (item: TextItem) => boolean | RegExpMatchArray | null;
type FeatureSet = [FeatureFn, FeatureScore] | [FeatureFn, FeatureScore, true];

interface TextScore {
  text: string;
  score: number;
  match: boolean;
}

/**
 * Computes feature scores for text items
 */
function computeFeatureScores(textItems: TextItem[], featureSets: FeatureSet[]): TextScore[] {
  const textScores: TextScore[] = textItems.map(item => ({
    text: item.text,
    score: 0,
    match: false,
  }));
  
  for (let i = 0; i < textItems.length; i++) {
    const textItem = textItems[i];
    if (!textItem) continue;

    for (const featureSet of featureSets) {
      const [hasFeature, score] = featureSet;
      const returnMatchingText = featureSet[2] === true;
      const result = hasFeature(textItem);
      
      if (result) {
        let text = textItem.text;
        if (returnMatchingText && typeof result === 'object' && result !== null) {
          text = result[0];
        }
        
        const textScore = textScores[i];
        if (!textScore) continue;
        if (textItem.text === text) {
          textScore.score += score;
          if (returnMatchingText) {
            textScore.match = true;
          }
        } else {
          textScores.push({ text, score, match: true });
        }
      }
    }
  }
  
  return textScores;
}

/**
 * Gets text with highest feature score
 */
function getTextWithHighestFeatureScore(
  textItems: TextItem[],
  featureSets: FeatureSet[],
  returnEmptyIfNotPositive = true,
  returnConcatenated = false
): [string, TextScore[]] {
  const textScores = computeFeatureScores(textItems, featureSets);
  
  let textsWithHighestScore: string[] = [];
  let highestScore = -Infinity;
  
  for (const { text, score } of textScores) {
    if (score >= highestScore) {
      if (score > highestScore) {
        textsWithHighestScore = [];
      }
      textsWithHighestScore.push(text);
      highestScore = score;
    }
  }
  
  if (returnEmptyIfNotPositive && highestScore <= 0) {
    return ['', textScores];
  }
  
  const text = !returnConcatenated
    ? textsWithHighestScore[0] ?? ''
    : textsWithHighestScore.map(s => s.trim()).join(' ');
  
  return [text, textScores];
}

// ============================================================================
// Common Feature Functions (from OpenResume's common-features)
// ============================================================================

function hasNumber(item: TextItem): boolean {
  return /[0-9]/.test(item.text);
}

function hasComma(item: TextItem): boolean {
  return item.text.includes(',');
}

function hasAt(item: TextItem): boolean {
  return item.text.includes('@');
}

function hasParenthesis(item: TextItem): boolean {
  return /\([0-9]+\)/.test(item.text);
}

function hasSlash(item: TextItem): boolean {
  return item.text.includes('/');
}

function getHasText(searchText: string) {
  return (item: TextItem) => item.text.includes(searchText);
}

// Date features
function hasYear(item: TextItem): boolean {
  return /(?:19|20)\d{2}/.test(item.text);
}

function hasMonth(item: TextItem): boolean {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(item.text);
}

function hasSeason(item: TextItem): boolean {
  const seasons = ['Summer', 'Fall', 'Spring', 'Winter'];
  return seasons.some(season => item.text.includes(season));
}

function hasPresent(item: TextItem): boolean {
  return item.text.toLowerCase().includes('present');
}

function hasMoreThan5Words(item: TextItem): boolean {
  return wordCount(item.text) > 5;
}

function has4OrMoreWords(item: TextItem): boolean {
  return wordCount(item.text) >= 4;
}

// ============================================================================
// Regex Patterns (Extended for Indian formats)
// ============================================================================

// Email: xxx@xxx.xxx
const EMAIL_REGEX = /\S+@\S+\.\S+/;

// Phone: Enhanced for Indian +91 and 10-digit numbers, including space-separated
// groups such as "+91 96308 77082" (5-5 spacing), which are preserved as-is.
// Matches: +91-XXXXXXXXXX, +91 XXXXXXXXXX, +91 96308 77082, 91XXXXXXXXXX,
// XXXXXXXXXX, (XXX) XXX-XXXX, etc.
const PHONE_REGEX = /(?:\+?91[\s-]?)?(?:\d{3}[\s-]?\d{3}[\s-]?\d{4}|\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}|\d{10}|\d[\d\s-]{8,}\d)/;

// Location: "City, ST" or "City, State" — extended for Indian formats:
// "Chhatarpur M.P., India." (dotted state abbreviations + ", India").
const LOCATION_REGEX = /[A-Z][a-zA-Z\s.]+,\s*[A-Z]{2,}/;

// Indian location strings: "Current Location: Chhatarpur",
// "Chhatarpur M.P. , India." / "Chhatarpur M.P., India.", ", India" / "India."
const INDIAN_LOCATION_RE = /(?:current\s+location\s*:\s*\S+)|(?:[a-z][a-z\s.]*?(?:m\.?p\.?|u\.?p\.?|a\.?p\.?|h\.?p\.?|t\.?n\.?|m\.?h\.?|k\.?a\.?)\s*,?\s*india\.?\b)|(?:,\s*india\.?\b)|(?:\bindia\.?\b)/i;

// URL patterns
const URL_REGEX = /\S+\.[a-z]+\/\S+/;
const URL_HTTP_REGEX = /https?:\/\/\S+\.\S+/;
const URL_WWW_REGEX = /www\.\S+\.\S+/;

// Indian phone pattern: +91 or 10 digits starting with 6-9
const INDIAN_PHONE_REGEX = /(?:\+?91[\s-]?)?[6-9]\d{9}/;

// ============================================================================
// Feature Sets for Profile Extraction (from OpenResume's extract-profile)
// ============================================================================

// Generic tokens and section headings that must never be treated as a person's
// name (e.g. "Objective", "Summary", "resume.", "Profile").
const NON_NAME_WORDS = new Set([
  'objective', 'summary', 'profile', 'resume', 'curriculum', 'vitae', 'cv',
  'candidate', 'name', 'your name', 'unknown',
]);
function isNonNameWord(text: string): boolean {
  const n = text.trim().toLowerCase();
  if (!n) return false;
  if (NON_NAME_WORDS.has(n)) return true;
  const words = n.split(/\s+/).filter(Boolean);
  return words.length === 1 && NON_NAME_WORDS.has(words[0]!);
}

const NAME_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(/^[a-zA-Z\s\.]+$/), 3, true],
  [(item) => item.isBold, 2],
  [(item) => item.isUpperCase, 2],
  [(item) => isNonNameWord(item.text), -4],
  [hasAt, -4],
  [hasNumber, -4],
  [hasParenthesis, -4],
  [hasComma, -4],
  [hasSlash, -4],
  [has4OrMoreWords, -2],
];

const EMAIL_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(EMAIL_REGEX), 4, true],
  [(item) => item.isBold, -1],
  [(item) => item.isUpperCase, -1],
  [hasParenthesis, -4],
  [hasComma, -4],
  [hasSlash, -4],
  [has4OrMoreWords, -4],
];

const PHONE_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(PHONE_REGEX), 4, true],
  [(item) => item.text.match(INDIAN_PHONE_REGEX), 5, true], // Higher score for Indian format
  [(item) => hasLetter(item.text), -4],
];

const LOCATION_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(LOCATION_REGEX), 4, true],
  [(item) => item.text.match(INDIAN_LOCATION_RE), 4, true],
  [(item) => item.isBold, -1],
  [hasAt, -4],
  [hasParenthesis, -3],
  [hasSlash, -4],
];

const URL_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(URL_REGEX), 4, true],
  [(item) => item.text.match(URL_HTTP_REGEX), 3, true],
  [(item) => item.text.match(URL_WWW_REGEX), 3, true],
  [(item) => item.isBold, -1],
  [hasAt, -4],
  [hasParenthesis, -3],
  [hasComma, -4],
  [has4OrMoreWords, -4],
];

const SUMMARY_FEATURE_SETS: FeatureSet[] = [
  [has4OrMoreWords, 4],
  [(item) => item.isBold, -1],
  [hasAt, -4],
  [hasParenthesis, -3],
  [(item) => item.text.match(LOCATION_REGEX), -4],
];

// ============================================================================
// Feature Sets for Work Experience (from OpenResume's extract-work-experience)
// ============================================================================

const JOB_TITLES = [
  'Accountant', 'Administrator', 'Advisor', 'Agent', 'Analyst', 'Apprentice', 'Architect',
  'Assistant', 'Associate', 'Auditor', 'Bartender', 'Biologist', 'Bookkeeper', 'Buyer',
  'Carpenter', 'Cashier', 'CEO', 'Clerk', 'Co-op', 'Co-Founder', 'Consultant',
  'Coordinator', 'CTO', 'Developer', 'Designer', 'Director', 'Driver', 'Editor',
   'Electrician', 'Engineer', 'Executive', 'Postmaster', 'Extern', 'Founder', 'Freelancer', 'Head', 'Intern',
  'Janitor', 'Journalist', 'Laborer', 'Lawyer', 'Lead', 'Manager', 'Mechanic',
  'Member', 'Nurse', 'Officer', 'Operator', 'Operation', 'Photographer', 'President',
  'Producer', 'Recruiter', 'Representative', 'Researcher', 'Sales', 'Server',
  'Scientist', 'Specialist', 'Supervisor', 'Teacher', 'Technician', 'Trader',
  'Trainee', 'Treasurer', 'Tutor', 'Vice', 'VP', 'Volunteer', 'Webmaster', 'Worker',
  // Indian specific
  'Software Engineer', 'Senior Engineer', 'Lead Engineer', 'Principal Engineer',
  'Data Scientist', 'ML Engineer', 'DevOps Engineer', 'Full Stack Developer',
  'Frontend Developer', 'Backend Developer', 'Mobile Developer', 'QA Engineer',
  'Test Engineer', 'Automation Engineer', 'System Engineer', 'Network Engineer',
  'Security Engineer', 'Cloud Engineer', 'Site Reliability Engineer', 'SRE',
  'Technical Lead', 'Team Lead', 'Engineering Manager', 'VP Engineering', 'CTO',
];

function hasJobTitle(item: TextItem): boolean {
  const words = item.text.split(/\s+/);
  return JOB_TITLES.some(jobTitle => 
    words.some(word => word.toLowerCase() === jobTitle.toLowerCase())
  );
}

const JOB_TITLE_FEATURE_SET: FeatureSet[] = [
  [hasJobTitle, 4],
  [hasNumber, -4],
  [hasMoreThan5Words, -2],
];

const DATE_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(DURATION_RE), 2, true],
  [hasYear, 1],
  [hasMonth, 1],
  [hasSeason, 1],
  [hasPresent, 1],
];

// Matches date ranges such as "Mar 2026 – Present", "Jun 2023 – Mar 2026",
// "2023 - 2026", "Jan 2025 – Jan 2026" (en-dash, hyphen, or em-dash separators).
// Used to pull right-aligned dates off role/company lines in both positional
// (pdfItems x-coordinate) and plain-text (line-end) modes.
const DATE_RANGE_RE = /(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:-\d{2})?\s*(?:[–—]|\s-\s|(?<=\d{4})-(?=\d{4})|\bto\b)\s*(?:(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}(?:-\d{2})?|present|current|now|ongoing)/i;
const DURATION_RE = /\(\s*\d+\s*(?:years?|months?)\s*\)/i;
const WORK_MODE_RE = /^(?:remote|hybrid|on[- ]?site|india(?:\s*\((?:remote|hybrid|on[- ]?site)\))?)$/i;
const STACK_RE = /^(?:tech\s+stack|stack|technologies)\s*:\s*/i;

function isSubLabel(text: string): boolean {
  return /^(?:minor|major|key\s+responsibilities|responsibilities)\s*:$/i.test(text) ||
    (/:\s*$/.test(text) && !ALL_SECTION_KEYWORDS.some(keyword => normalizeSectionName(text).includes(keyword)));
}

// ============================================================================
// Feature Sets for Education (from OpenResume's extract-education + Indian degrees)
// ============================================================================

const SCHOOLS = [
  'College', 'University', 'Institute', 'School', 'Academy', 'BASIS', 'Magnet',
  'IIT', 'IIM', 'NIT', 'IIIT', 'BITS', 'VIT', 'SRM', 'Manipal', 'Amrita',
  'Anna University', 'JNTU', 'DTU', 'NSIT', 'IIIT',
];

function hasSchool(item: TextItem): boolean {
  return SCHOOLS.some(school => item.text.toLowerCase().includes(school.toLowerCase()));
}

const DEGREES = [
  'Associate', 'Bachelor', 'Master', 'PhD', 'Ph.D.', 'Ph.D',
  'B.Tech', 'B.E.', 'B.Com', 'BCA', 'B.Sc', 'BBA',
  'M.Tech', 'M.E.', 'M.Com', 'MCA', 'M.Sc', 'MBA',
  'Diploma', 'Polytechnic',
  'Higher Secondary', 'High School', 'Secondary School',
  '10th Standard', '12th Standard', 'Class 10', 'Class 12', 'SSC', 'HSC',
];

function hasDegree(item: TextItem): boolean {
  return DEGREES.some(degree => item.text.includes(degree)) ||
    /[ABM][A-Z\.]/.test(item.text); // Match AA, B.S., MBA, etc.
}

function matchGPA(item: TextItem): RegExpMatchArray | null {
  return item.text.match(/[0-4]\.\d{1,2}/); // GPA 0.00-4.00
}

function matchCGPA(item: TextItem): RegExpMatchArray | null {
  return item.text.match(/(?:CGPA|GPA|Percentage)\s*[:\-]?\s*[0-9]\.?\d*/i);
}

function matchGrade(item: TextItem): RegExpMatchArray | null {
  const grade = parseFloat(item.text);
  if (Number.isFinite(grade) && grade <= 110) {
    return [String(grade)] as RegExpMatchArray;
  }
  return null;
}

const SCHOOL_FEATURE_SETS: FeatureSet[] = [
  [hasSchool, 4],
  [hasDegree, -4],
  [hasNumber, -4],
];

const DEGREE_FEATURE_SETS: FeatureSet[] = [
  [hasDegree, 4],
  [hasNumber, -3],
];

const GPA_FEATURE_SETS: FeatureSet[] = [
  [matchGPA, 4, true],
  [matchCGPA, 4, true],
  [matchGrade, 3, true],
  [hasComma, -3],
  [(item) => hasLetter(item.text), -4],
];

// ============================================================================
// Feature Sets for Projects (from OpenResume's extract-project)
// ============================================================================

// ============================================================================
// Subsection Division (from OpenResume's subsections)
// ============================================================================

function divideSectionIntoSubsections(lines: Line[]): Line[][] {
  // If lines carry vertical position info (pdfItems path), use vertical
  // line-gap subsection splitting: split when gap > 1.4 * typicalLineGap,
  // with a bold-line fallback. Otherwise fall back to the existing
  // blank-line/date heuristic for plain text.
  const hasVerticalInfo =
    lines.length > 0 &&
    lines[0]!.y !== undefined &&
    lines[0]!.gapToPrev !== undefined;

  if (hasVerticalInfo) {
    return divideSubsectionsByVerticalGap(lines);
  }

  // Existing plain-text heuristic: blank line or line with date indicates
  // a new subsection.
  const subsections: Line[][] = [];
  let currentSubsection: Line[] = [];

  for (const line of lines) {
    const firstItem = line.items[0];
    const text = firstItem?.text.trim() || '';
    const isBlank = text === '';

    const dateOnly = /^(?:19|20)\d{2}(?:\s*[-–—]\s*(?:\d{4}|present|current|now|ongoing))?$/i.test(text);
    if (isBlank || (firstItem && !dateOnly && !BULLET.test(text) && (hasYear(firstItem) || hasMonth(firstItem)))) {
      if (currentSubsection.length > 0) {
        subsections.push(currentSubsection);
        currentSubsection = [];
      }
    }
    currentSubsection.push(line);
  }

  if (currentSubsection.length > 0) {
    subsections.push(currentSubsection);
  }

  return subsections.length > 0 ? subsections : [lines];
}

/**
 * Divide lines into subsections using vertical line gaps. Splits when the
 * vertical gap between consecutive lines exceeds 1.4 * typicalLineGap.
 * Falls back to bold-line detection when the gap heuristic yields a single
 * subsection. Mirrors OpenResume's subsections.ts.
 */
function divideSubsectionsByVerticalGap(lines: Line[]): Line[][] {
  // Extract the common (most frequent) line gap.
  const lineGapToCount: Record<number, number> = {};
  let lineGapWithMostCount = 0;
  let maxCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const prevY = lines[i - 1]!.y;
    const currY = lines[i]!.y;
    if (prevY === undefined || currY === undefined) continue;
    const lineGap = Math.round(prevY - currY);
    if (lineGap <= 0) continue;
    const prevCount = lineGapToCount[lineGap];
    lineGapToCount[lineGap] = (prevCount ?? 0) + 1;
    if (lineGapToCount[lineGap]! > maxCount) {
      lineGapWithMostCount = lineGap;
      maxCount = lineGapToCount[lineGap]!;
    }
  }

  // Use the common line gap to set the subsection threshold.
  const subsectionLineGapThreshold = lineGapWithMostCount * 1.4;

  const createSubsections = (
    isLineNewSubsection: (line: Line, prevLine: Line) => boolean,
  ): Line[][] => {
    const subsections: Line[][] = [];
    let subsection: Line[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      if (i === 0) {
        subsection.push(line);
        continue;
      }
      if (isLineNewSubsection(line, lines[i - 1]!)) {
        subsections.push(subsection);
        subsection = [];
      }
      subsection.push(line);
    }
    if (subsection.length > 0) {
      subsections.push(subsection);
    }
    return subsections.length > 0 ? subsections : [lines];
  };

  // Main heuristic: vertical line gap > 1.4 * typicalLineGap.
  let subsections = createSubsections((line, prevLine) => {
    const prevY = prevLine.y;
    const currY = line.y;
    if (prevY === undefined || currY === undefined) return false;
    return Math.round(prevY - currY) > subsectionLineGapThreshold;
  });

  // Fallback heuristic: if the gap heuristic didn't split, use bold-line
  // detection (a bold line following a non-bold line starts a new subsection).
  if (subsections.length === 1) {
    subsections = createSubsections((line, prevLine) => {
      const prevBold = prevLine.items[0]?.isBold;
      const currBold = line.items[0]?.isBold;
      if (!prevBold && currBold) return true;
      return false;
    });
  }

  return subsections;
}

// ============================================================================
// Bullet Points (from OpenResume's bullet-points)
// ============================================================================

const BULLET = /^[-*•▪◦‣]\s*/;

function lineText(line: Line): string {
  return line.items.map(item => item.text.trim()).filter(Boolean).join(' ');
}

function getDescriptionsLineIdx(subsectionLines: Line[]): number | undefined {
  for (let i = 0; i < subsectionLines.length; i++) {
    const line = subsectionLines[i];
    if (!line) continue;
    const text = lineText(line);
    // Look for bullet points or lines starting with action verbs
    if (BULLET.test(text) ||
        /^(Developed|Built|Designed|Led|Managed|Created|Implemented|Improved|Optimized|Automated|Reduced|Increased|Decreased|Collaborated|Mentored|Spearheaded|Delivered|Achieved|Launched|Maintained|Configured|Deployed|Architected)/i.test(text)) {
      return i;
    }
  }
  return undefined;
}

function getBulletPointsFromLines(lines: Line[]): string[] {
  const bullets: string[] = [];
  let previousLine: Line | undefined;

  // Leftmost x of the lines (pdf path). Wrapped continuation lines are indented
  // just right of this margin so they align with the bullet text.
  let baseX: number | undefined;
  for (const line of lines) {
    const x = line.items[0]?.x;
    if (typeof x === 'number') {
      baseX = baseX === undefined ? x : Math.min(baseX, x);
    }
  }

  for (const line of lines) {
    const text = lineText(line);
    if (!text) continue;

    // Remove bullet markers
    const cleaned = text.replace(BULLET, '').trim();
    if (!cleaned) continue;

    const prev = bullets[bullets.length - 1];
    const prevEndsSentence = prev ? /[.!?;]\s*$/.test(prev) : false;

    // De-hyphenation: a line-wrapped hyphenated word rejoins without a space,
    // keeping the hyphen — "Aho-" + "Corasick" -> "Aho-Corasick". A trailing
    // hyphen on the previous bullet is a strong wrap signal, so the next line
    // is always treated as its continuation (even if it starts with a capital).
    if (prev && prev.endsWith('-') && !BULLET.test(text) &&
        !DATE_RANGE_RE.test(cleaned) && !isSectionTitle(line, line.lineIndex)) {
      bullets[bullets.length - 1] = prev + cleaned;
      previousLine = line;
      continue;
    }

    // A wrapped continuation line merges back into the previous bullet instead
    // of becoming a fake extra bullet. A line that starts with a metric
    // (digit immediately followed by % or $, e.g. "50% faster builds") is a
    // standalone quantified bullet, not a continuation, so it is kept separate.
    const isMetricLead = /^\d[\d.,]*[%$]/.test(cleaned);
    const heading = isSectionTitle(line, line.lineIndex);
    const gap =
      previousLine?.y !== undefined && line.y !== undefined
        ? previousLine.y - line.y
        : 0;
    const normalGap = line.gapToPrev ?? gap;
    const dateYear = /^(?:19|20)\d{2}\b/.test(cleaned);
    const newEntry = isEntryTitleLine(line, 'project') &&
      (DATE_RANGE_RE.test(cleaned) || /\b(?:19|20)\d{2}\b/.test(cleaned) ||
        line.items[0]?.isBold || /^(?:[A-Z][\w.+-]*\s+){1,6}[A-Z][\w.+-]*$/.test(cleaned));

    const wrapped = prev && !prevEndsSentence && !BULLET.test(text) &&
      !heading && !newEntry && !DATE_RANGE_RE.test(cleaned) && !dateYear &&
      gap <= Math.max(normalGap * 1.4, 22);

    // Uppercase proper-noun / acronym continuations ("Corasick", "Next.js",
    // "AnveshX") merge into the previous bullet when it did not end a sentence
    // and the line is not a bullet, section header, or date-bearing entry header.
    const uppercaseContinuation =
      prev && !prevEndsSentence && !isMetricLead && !heading && !newEntry &&
      !DATE_RANGE_RE.test(cleaned) && !dateYear && !BULLET.test(text) &&
      /^[A-Z]/.test(cleaned);

    if (
      prev && !prevEndsSentence && !isMetricLead && !heading && !newEntry &&
      !DATE_RANGE_RE.test(cleaned) && !dateYear &&
      (wrapped || (isContinuationLine(line, baseX) && !BULLET.test(text)) || uppercaseContinuation)
    ) {
      bullets[bullets.length - 1] = prev + ' ' + cleaned;
      previousLine = line;
      continue;
    }

    bullets.push(cleaned);
    previousLine = line;
  }

  return bullets;
}

// ============================================================================
// Entry Boundary Detection (content-based split of a subsection into entries)
// ============================================================================

// Lines that can never start a new entry.
function isNonTitleLine(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (BULLET.test(t)) return true;
  if (isSubLabel(t) || /^(tech\s+stack|stack|technologies|tools|languages|frameworks|skills|summary|objective|profile)\s*:/i.test(t)) return true;
  if (/^https?:\/\//i.test(t)) return true;
  // Table header / mark-sheet noise.
  if (TABLE_HEADER_RE.test(t)) return true;
  return false;
}

// A wrapped / continuation line (indented via leading whitespace or x-offset,
// or starts lowercase or with a digit). `baseX` is the leftmost x of the
// subsection (pdf path only). Lines starting just right of the subsection
// margin are wrapped continuations aligned with the bullet text; lines starting
// far right are continuations too.
function isContinuationLine(line: Line, baseX?: number): boolean {
  const text = lineText(line);
  if (/^\s+/.test(text)) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^[a-z0-9]/.test(trimmed)) return true;
  if (baseX !== undefined) {
    const firstX = line.items[0]?.x;
    if (typeof firstX === 'number' && firstX > baseX + 5) return true;
  }
  return false;
}

// Education-specific title words not in the generic DEGREES list.
const EDUCATION_TITLE_WORDS = [
  'higher secondary', 'high school', 'secondary school', 'senior secondary',
  'class 10', 'class 12', 'class 11', 'puc', 'intermediate',
];

function isEntryTitleLine(
  line: Line,
  sectionType: 'project' | 'experience' | 'education',
  baseX?: number,
): boolean {
  const text = lineText(line);
  const trimmed = text.trim();
  if (sectionType === 'education' && !BULLET.test(trimmed) &&
      DEGREES.some(degree => trimmed.includes(degree))) return true;
  if (isNonTitleLine(trimmed) || isContinuationLine(line, baseX)) return false;
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  if (words < 2) return false;
  if (!/^[A-Z]/.test(trimmed)) return false;

  if (sectionType === 'education') {
    // Education titles carry a degree keyword or a 4-digit year.
    const hasDegree = DEGREES.some((d) => trimmed.includes(d)) ||
      EDUCATION_TITLE_WORDS.some((w) => trimmed.toLowerCase().includes(w));
    const hasYear = /\b(19|20)\d{2}\b/.test(trimmed);
    return words <= 10 && (hasDegree || hasYear);
  }

  if (sectionType === 'experience') {
    if (words > 12 && (/\.\s+[A-Z]/.test(trimmed) || /[.!?]$/.test(trimmed))) return false;
    const firstWords = trimmed.split(/\s+/).slice(0, 4).join(' ');
    const hasJobTitle = JOB_TITLES.some((j) => new RegExp(`\\b${j.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(firstWords));
    const hasYear = /\b(19|20)\d{2}\b/.test(trimmed);
    const hasDateRange = DATE_RANGE_RE.test(trimmed);
    // A short line that is just a date range is never a role title.
    if (hasDateRange && !trimmed.replace(DATE_RANGE_RE, '').replace(/[()]/g, '').trim()) return false;
    // Role header lines carry a date range (e.g. "Role | Company Jan 2020 – Present")
    // or start with a known job title. Long lines that carry company + date on
    // one line are still headers, so allow up to 18 words.
    return words <= 18 && (hasJobTitle || hasDateRange || DURATION_RE.test(trimmed) || /^Role\s*:/i.test(trimmed));
  }

  // Project titles can be wordy but must be title-like. A line ending in
  // terminal punctuation (a wrapped sentence fragment) with no date is a
  // continuation, not a title.
  if (sectionType === 'project') {
    if (/[.!?]\s*$/.test(trimmed)) return false;
    if (
      words > 7 &&
      /[.!?]\s*$/.test(trimmed) &&
      !/\b(19|20)\d{2}\b/.test(trimmed)
    ) {
      return false;
    }
    return words <= 14;
  }
  return false;
}

/**
 * Split a subsection into one entry per detected entry-title line.
 * Each entry starts at a title line and runs until the next title line.
 */
function splitSubsectionIntoEntries(
  lines: Line[],
  sectionType: 'project' | 'experience' | 'education',
): Line[][] {
  // Leftmost x of the subsection (pdf positional path). Used to detect
  // indented wrapped continuation lines that are not entry titles.
  let baseX: number | undefined;
  for (const line of lines) {
    const x = line.items[0]?.x;
    if (typeof x === 'number') {
      baseX = baseX === undefined ? x : Math.min(baseX, x);
    }
  }

  const entries: Line[][] = [];
  let current: Line[] = [];
  for (const line of lines) {
    const previous = current.at(-1);
    const pairedDegree = sectionType === 'education' && previous &&
      hasSchool({ text: lineText(previous) } as TextItem) &&
      !current.some(row => hasDegree({ text: lineText(row) } as TextItem)) &&
      hasDegree({ text: lineText(line) } as TextItem);
    const pairedRole = sectionType === 'experience' && previous &&
      DURATION_RE.test(lineText(previous)) && !/^Role\s*:/i.test(lineText(previous)) &&
      (/^Role\s*:/i.test(lineText(line)) || hasJobTitle({ text: lineText(line) } as TextItem));
    if (current.length > 0 && !pairedDegree && !pairedRole && isEntryTitleLine(line, sectionType, baseX)) {
      entries.push(current);
      current = [];
    }
    current.push(line);
  }
  if (current.length > 0) entries.push(current);
  return entries.length > 0 ? entries : [lines];
}

function getEntries(lines: Line[], sectionType: 'project' | 'experience'): Line[][] {
  const contentLines = lines.filter(line => !isSubLabel(lineText(line)));
  const groups = sectionType === 'experience' && contentLines.some(line => DURATION_RE.test(lineText(line)))
    ? splitSubsectionIntoEntries(contentLines, sectionType)
    : divideSectionIntoSubsections(contentLines).flatMap(group => splitSubsectionIntoEntries(group, sectionType));
  const entries: Line[][] = [];
  for (const group of groups) {
    const hasTitle = group.slice(0, 2).some(line => isEntryTitleLine(line, sectionType)) || group[0]?.items[0]?.isBold;
    if (entries.length && !hasTitle) entries[entries.length - 1]!.push(...group);
    else entries.push(group);
  }
  return entries;
}

/**
 * Extract a clean date substring (range or single year) from a potentially
 * long line, so ".date" never swallows the whole role/degree line.
 */
function cleanDateString(date: string): string {
  if (!date || date.length <= 16) return date;
  const rangeMatch = date.match(DATE_RANGE_RE);
  if (rangeMatch) return rangeMatch[0];
  const yearMatch = date.match(/\b(?:19|20)\d{2}(?:-\d{2})?\b/);
  if (yearMatch) return yearMatch[0];
  return date;
}

/**
 * Extract the leading title from a job/role info line that may also carry
 * company, location and date (e.g. "Senior Engineer | Acme Corp Jan 2020 – Present").
 * Returns the portion before the first date range, pipe, or " at " / " at " separator.
 */
function extractLeadingTitle(infoText: string): string {
  let cut = infoText;
  // Cut at a date range
  const dateMatch = infoText.match(DATE_RANGE_RE);
  if (dateMatch && dateMatch.index !== undefined) {
    cut = infoText.slice(0, dateMatch.index);
  }
  // Cut at a pipe separator
  const pipeIdx = cut.indexOf('|');
  if (pipeIdx !== -1) cut = cut.slice(0, pipeIdx);
  // Cut at " at " (role at company)
  const atIdx = cut.search(/\s+at\s+/i);
  if (atIdx !== -1) cut = cut.slice(0, atIdx);
  return cut.trim().replace(/[|,]\s*$/, '').replace(/[\s\(\)]+$/, '').trim();
}

/**
 * Split a pre-date role line into (title, company) using a pipe, comma, or " at ".
 */
function splitTitleCompany(roleLine: string): { title: string; company: string } {
  const pipeIdx = roleLine.indexOf('|');
  if (pipeIdx !== -1) {
    const company = roleLine.slice(pipeIdx + 1).trim();
    return { title: roleLine.slice(0, pipeIdx).trim(), company: WORK_MODE_RE.test(company) ? '' : company };
  }
  const commaIdx = roleLine.indexOf(',');
  if (commaIdx !== -1) {
    return { title: roleLine.slice(0, commaIdx).trim(), company: roleLine.slice(commaIdx + 1).trim() };
  }
  const atIdx = roleLine.search(/\s+at\s+/i);
  if (atIdx !== -1) {
    return { title: roleLine.slice(0, atIdx).trim(), company: roleLine.slice(atIdx).trim() };
  }
  return { title: roleLine.trim(), company: '' };
}

// ============================================================================
// Section Line Retrieval (from OpenResume's get-section-lines)
// ============================================================================

function getSectionLinesByKeywords(sections: Section[], keywords: string[]): Line[] {
  const result: Line[] = [];
  
  for (const section of sections) {
    const sectionNameLower = section.name.toLowerCase();
    if (sectionNameLower.includes('skill') && !keywords.includes('skill')) continue;
    if (keywords.some(kw => sectionNameLower.includes(kw.toLowerCase()))) {
      result.push(...section.lines);
    }
  }
  
  return result;
}

// ============================================================================
// Main Extraction Functions
// ============================================================================

/**
 * Extracts profile information from profile section
 */
function extractProfile(sections: Section[]): ProfileData {
  const profileSection = sections.find(s => s.name === 'profile') || sections[0];
  const textItems = profileSection?.lines.flatMap(l => l.items) || [];

  // Rejoin fragmented PDF contact-line items: items on the same visual line
  // (same page + y within tolerance) are joined into a single line so that
  // split contact lines like "City | email | phone" match whole-line
  // email/phone/URL regexes instead of failing on fragments.
  const lineItems = reconstructProfileLineItems(textItems).map(item => ({
    ...item, text: item.text.replace(/\[([^\]]+)\]/g, '$1'),
  }));

  const [name] = getTextWithHighestFeatureScore(textItems, NAME_FEATURE_SETS);
  const [email] = getTextWithHighestFeatureScore(lineItems, EMAIL_FEATURE_SETS);
  const [phone] = getTextWithHighestFeatureScore(lineItems, PHONE_FEATURE_SETS);
  const [location] = getTextWithHighestFeatureScore(lineItems, LOCATION_FEATURE_SETS);
  const [url] = getTextWithHighestFeatureScore(lineItems, URL_FEATURE_SETS);
  const [summary] = getTextWithHighestFeatureScore(textItems, SUMMARY_FEATURE_SETS, undefined, true);
  const headerLines = profileSection?.lines.map(lineText) ?? [];
  const nameIndex = headerLines.findIndex(text => text === name);
  const underName = headerLines[nameIndex + 1] ?? '';
  const headline = nameIndex >= 0 && hasJobTitle({ text: underName } as TextItem) &&
    !EMAIL_REGEX.test(underName) && wordCount(underName) <= 14 ? underName : undefined;
  const addressLines = headerLines.slice(nameIndex + 1, nameIndex + 4)
    .map(text => text.replace(/^\[|\]$/g, '').trim())
    .filter(text => text !== headline && !hasJobTitle({ text } as TextItem) &&
      !EMAIL_REGEX.test(text) && !PHONE_REGEX.test(text) && !URL_REGEX.test(text) &&
      (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}$/.test(text) ||
        /^(?:Sector\s+\d+\b.*|[A-Z][a-zA-Z ]+\s*-\s*\d{6})$/i.test(text)));
  
  // Also check for dedicated summary/objective sections
  const summaryLines = getSectionLinesByKeywords(sections, ['summary', 'objective']);
  const summarySection = summaryLines
    .flatMap(l => l.items)
    .map(item => item.text)
    .join(' ');
  
  return {
    name,
    ...(headline ? { headline } : {}),
    email,
    phone,
    location: addressLines.join(', ') || location,
    url,
    // Never copy the headline into summary when there's no dedicated
    // Summary/Objective section — that would print the headline twice.
    summary: summarySection || (headline && summary === headline ? '' : summary),
  };
}

/**
 * Rejoin items on the same visual line into synthetic line items.
 * Groups by (page, rounded y within PROFILE_LINE_Y_TOLERANCE) and joins
 * text left-to-right, so fragmented contact lines match whole-line regexes.
 */
const PROFILE_LINE_Y_TOLERANCE = 3;

function reconstructProfileLineItems(items: TextItem[]): TextItem[] {
  if (items.length === 0) return [];
  if (items.every(item => item.y === undefined)) return items;
  const sorted = [...items].sort((a, b) => {
    const ya = Math.round(a.y ?? 0);
    const yb = Math.round(b.y ?? 0);
    if (ya !== yb) return ya - yb;
    return (a.x ?? 0) - (b.x ?? 0);
  });
  const lines: Array<{ y: number; text: string }> = [];
  let cur: TextItem[] = [];
  let curY: number | null = null;
  const flush = () => {
    if (cur.length === 0) return;
    cur.sort((a, b) => (a.x ?? 0) - (b.x ?? 0));
    lines.push({ y: curY!, text: cur.map((i) => i.text).join(' ') });
    cur = [];
    curY = null;
  };
  for (const item of sorted) {
    const y = Math.round(item.y ?? 0);
    if (curY === null || Math.abs(y - (curY ?? y)) <= PROFILE_LINE_Y_TOLERANCE) {
      cur.push(item);
      if (curY === null) curY = y;
    } else {
      flush();
      cur = [item];
      curY = y;
    }
  }
  flush();
  return lines.map((line, i) => ({
    text: line.text,
    lineIndex: i,
    isBold: false,
    isUpperCase: isAllUpperCase(line.text),
    x: 0,
    y: line.y,
    width: 0,
  }));
}

/**
 * Extracts work experience from experience sections
 */
function extractWorkExperience(sections: Section[]): WorkExperience[] {
  const experiences: WorkExperience[] = [];
  const lines = getSectionLinesByKeywords(sections, ['experience', 'work', 'employment', 'career', 'job', 'history']);
  const subsections = getEntries(lines, 'experience');
  
  for (const subsectionLines of subsections) {
    // Split on content-detected role title lines so each role becomes its own
    // entry even when titles lack dash separators or dates.
    const entries = splitSubsectionIntoEntries(subsectionLines, 'experience');
    
    for (const entryLines of entries) {
      const descriptionsLineIdx = getDescriptionsLineIdx(entryLines) ??
        (entryLines[1] && lineText(entryLines[1]).length > 90 ? 1 : 2);
      
      const entryInfoTextItems = entryLines
        .slice(0, descriptionsLineIdx)
        .flatMap(l => l.items);
      
      // --- Right-aligned date extraction ---
      const dateCandidates: Array<{ text: string; x: number; lineIndex: number }> = [];
      for (const item of entryInfoTextItems) {
        const match = item.text.match(DATE_RANGE_RE);
        if (match) {
          dateCandidates.push({ text: match[0]!, x: item.x ?? 0, lineIndex: item.lineIndex ?? 0 });
        }
      }
      let date = '';
      if (dateCandidates.length > 0) {
        dateCandidates.sort((a, b) => b.x - a.x || b.lineIndex - a.lineIndex);
        date = dateCandidates[0]!.text;
      }
      if (!date) {
        const [featureDate] = getTextWithHighestFeatureScore(entryInfoTextItems, DATE_FEATURE_SETS);
        date = featureDate;
      }
      date = cleanDateString(date);
      
      const entryInfoText = entryInfoTextItems.map((i) => i.text).join(' ').trim();
      // Job title + company: cut at date, then split title from company.
      const preDate = (date ? entryInfoText.replace(date, '') : entryInfoText).replace(/\(\s*\)/g, '').trim();
      const { title: leadingTitle, company: leadingCompany } = splitTitleCompany(preDate);
      const explicitRole = entryInfoTextItems.find(item => /^Role\s*:/i.test(item.text))?.text.replace(/^Role\s*:\s*/i, '');
      // Job title: prefer the boldest info item, else the cleaned leading title.
      const [jobTitleFeature] = getTextWithHighestFeatureScore(entryInfoTextItems, JOB_TITLE_FEATURE_SET);
      let jobTitle = leadingCompany ? leadingTitle : jobTitleFeature || leadingTitle || '';
      if (explicitRole) jobTitle = explicitRole;
      else if (preDate.includes('|') && !leadingCompany) jobTitle = leadingTitle;
      // If the detected title still carries the date, strip it down.
      if (jobTitle && date && jobTitle.includes(date)) {
        jobTitle = jobTitle.replace(date, '').replace(/[|,]\s*$/, '').trim();
      }
      
      const COMPANY_FEATURE_SET: FeatureSet[] = [[(item) => item.isBold, 2]];
      if (date) COMPANY_FEATURE_SET.push([getHasText(date), -4]);
      if (jobTitle) COMPANY_FEATURE_SET.push([getHasText(jobTitle), -4]);
      const [companyRaw] = getTextWithHighestFeatureScore(entryInfoTextItems, COMPANY_FEATURE_SET, false);
      // Clean company: strip the detected date and any leading role/title words
      // so "Senior Engineer | Acme Corp Jan 2020 – Present" -> "Acme Corp".
      let company = leadingCompany || companyRaw || '';
      if (explicitRole) company = (entryInfoTextItems[0]?.text ?? '').replace(DURATION_RE, '').trim();
      if (company) {
        if (date) company = company.replace(date, '').trim();
        if (jobTitle) company = company.replace(jobTitle, '').trim();
        company = company.replace(/^[|,–—-]\s*|\s*[|,–—-]$/, '').replace(/\(\s*$/, '').trim();
        if (company.toLowerCase() === (jobTitle ?? '').toLowerCase()) company = '';
        if (WORK_MODE_RE.test(company)) company = '';
      }

      const descriptionsLines = entryLines.slice(descriptionsLineIdx);
      const descriptions = getBulletPointsFromLines(descriptionsLines);
      
      if (company || jobTitle || date) {
        experiences.push({ company, jobTitle, date, descriptions });
      }
    }
  }
  
  return experiences;
}

/**
 * Returns true when a line is a table/mark-sheet header row (e.g. "Sr.No",
 * "University/Board", "YearofPassing", "Percentages") rather than a real
 * education record. Such rows must never be parsed as education entries.
 */
function isTableHeaderRow(text: string): boolean {
  return TABLE_HEADER_RE.test(text.trim());
}

/**
 * Extracts education from education sections
 */
function extractEducation(sections: Section[]): Education[] {
  const educations: Education[] = [];
  const lines = getSectionLinesByKeywords(sections, ['education', 'academic', 'qualification', 'degree']);
  const subsections = [lines.filter(line => !isTableHeaderRow(lineText(line)))];
  
  for (const subsectionLines of subsections) {
    // Split on content-detected education title lines so each degree becomes
    // its own entry even when titles lack dash separators.
    const entries = splitSubsectionIntoEntries(subsectionLines, 'education');
    
    for (const entryLines of entries) {
      const textItems = entryLines.flatMap(l => l.items);
      
      const undatedItems = textItems.map(item => ({
        ...item, text: item.text.replace(DATE_RANGE_RE, '').replace(/\(\s*\)/g, '').trim(),
      }));
      let [school] = getTextWithHighestFeatureScore(undatedItems, SCHOOL_FEATURE_SETS);
      let [degree] = getTextWithHighestFeatureScore(undatedItems, DEGREE_FEATURE_SETS);
      const [gpa] = getTextWithHighestFeatureScore(textItems, GPA_FEATURE_SETS);
      
      // Right-aligned date extraction for education.
      const eduDateCandidates: Array<{ text: string; x: number }> = [];
      for (const item of textItems) {
        const match = item.text.match(DATE_RANGE_RE);
        if (match) {
          eduDateCandidates.push({ text: match[0]!, x: item.x ?? 0 });
        }
      }
      let date = '';
      if (eduDateCandidates.length > 0) {
        eduDateCandidates.sort((a, b) => b.x - a.x);
        date = eduDateCandidates[0]!.text;
      }
      if (!date) {
        const [featureDate] = getTextWithHighestFeatureScore(textItems, DATE_FEATURE_SETS);
        date = featureDate;
      }
      date = cleanDateString(date);
      if (!school) {
        school = entryLines.slice(1).map(lineText).find(text =>
          /\b(?:university|college|school|institute|academy)\b/i.test(text) &&
          !BULLET.test(text) && !DEGREES.some(degree => text.includes(degree))
        ) ?? '';
      }
      // Strip the detected date from degree/school so they don't carry the year.
      if (degree && date) degree = degree.replace(date, '').trim();
      if (school && degree) school = school.replace(degree, '').trim();
      degree = degree.replace(/\(\s*\)/g, '').replace(/[|,\s]+$/, '').trim();
      degree = degree.replace(/\s*[-–—]?\s*Completed\s+in\s*$/i, '').trim();
      const inlineSchool = degree.split(/\s*\|\s*|\s*,\s*|\s+at\s+/i);
      if (inlineSchool.length > 1 && /university|college|school|institute|academy/i.test(inlineSchool.slice(1).join(' '))) {
        degree = inlineSchool[0]!;
        school = inlineSchool.slice(1).join(', ').replace(/[|,\s]+$/, '').trim();
      }
      
      let descriptions: string[] = [];
      const descriptionsLineIdx = getDescriptionsLineIdx(entryLines);
      if (descriptionsLineIdx !== undefined) {
        const descriptionsLines = entryLines.slice(descriptionsLineIdx);
        descriptions = getBulletPointsFromLines(descriptionsLines);
      }
      
      if (school || degree || date) {
        educations.push({ school, degree, gpa, date, descriptions });
      }
    }
  }
  
  // Add courses if found
  if (educations.length > 0) {
    const coursesLines = getSectionLinesByKeywords(sections, ['course']);
    if (coursesLines.length > 0) {
      const coursesText = coursesLines
        .flatMap(l => l.items)
        .map(item => item.text)
        .join(' ');
      const firstEducation = educations[0];
      if (firstEducation) {
        firstEducation.descriptions.push('Courses: ' + coursesText);
      }
    }
  }
  
  return educations;
}

/**
 * Extracts projects from project sections
 */
function extractProjects(sections: Section[]): Project[] {
  const projects: Project[] = [];
  const lines = getSectionLinesByKeywords(sections, ['project']);
  const subsections = getEntries(lines, 'project');
  
  for (const subsectionLines of subsections) {
    // Split on content-detected project title lines so each project becomes
    // its own entry even when titles lack dash separators or dates.
    const entries = splitSubsectionIntoEntries(subsectionLines, 'project');
    
    for (const entryLines of entries) {
      const stack = entryLines.map(lineText).filter(text => STACK_RE.test(text))
        .map(text => text.replace(STACK_RE, '').trim()).join('; ');
      const contentLines = entryLines.filter(line => !STACK_RE.test(lineText(line)));
      const descriptionsLineIdx = getDescriptionsLineIdx(contentLines) ?? 1;
      
      const entryInfoTextItems = contentLines
        .slice(0, descriptionsLineIdx)
        .flatMap(l => l.items);
      
      const entryInfoText = entryInfoTextItems.map((i) => i.text).join(' ').trim();
      const [dateRaw] = getTextWithHighestFeatureScore(entryInfoTextItems, DATE_FEATURE_SETS);
      const date = cleanDateString(dateRaw);
      
      // Project name: prefer a bold info item, else the cleaned leading title.
      const PROJECT_FEATURE_SET: FeatureSet[] = [
        [(item) => item.isBold, 2],
        [getHasText(date), -4],
      ];
      let [project] = getTextWithHighestFeatureScore(entryInfoTextItems, PROJECT_FEATURE_SET, false);
      if (!project && entryInfoText) {
        project = extractLeadingTitle(entryInfoText) || '';
      }
      
      const descriptionsLines = contentLines.slice(descriptionsLineIdx);
      const descriptions = getBulletPointsFromLines(descriptionsLines);
      
      if (project || date) {
        projects.push({ name: project, date, descriptions, ...(stack ? { stack } : {}) });
      }
    }
  }
  
  return projects;
}

/**
 * Extracts skills from skills sections
 */
function splitSkills(text: string): string[] {
  let depth = 0;
  let start = 0;
  const parts: string[] = [];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && /[,|;•▪◦‣]/.test(text[i]!)) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function extractSkills(sections: Section[]): SkillData {
  const lines = getSectionLinesByKeywords(sections, ['skill', 'technology', 'tool', 'language', 'framework', 'platform', 'database', 'competenc', 'proficienc', 'tech stack']);
  const skills = new Set<string>();
  const descriptions: string[] = [];
  const skillLines: string[] = [];
  for (const line of lines) {
    const text = lineText(line).trim();
    const previous = skillLines.at(-1);
    // De-hyphenation: a line-wrapped hyphenated skill rejoins without a space,
    // keeping the hyphen — "Aho-" + "Corasick" -> "Aho-Corasick".
    if (previous && previous.endsWith('-')) {
      skillLines[skillLines.length - 1] += text;
    } else if (previous && /\/$/.test(previous)) {
      skillLines[skillLines.length - 1] += text;
    } else if (previous && /(?:vendor|customer|team|project|risk|inventory|quality|data|business)$/i.test(previous) &&
        /^(?:relations|service|leadership|management|control|assurance|analysis|intelligence)\b/i.test(text)) {
      skillLines[skillLines.length - 1] += ` ${text}`;
    } else if (previous && /,\s*$/.test(previous) && !/^[\w &/+-]{2,40}:\s*\S/.test(text)) {
      // A category line ending in a trailing comma continues on the next line
      // (e.g. "Web and Cloud: ..., Cloudflare Workers, D1," + "KV, Redis").
      // Join the wrapped continuation onto the category instead of floating it
      // as a top-level skill.
      skillLines[skillLines.length - 1] += ` ${text}`;
    } else skillLines.push(text);
  }
  for (const textLine of skillLines) {
      const text = textLine.replace(BULLET, '');
      if (!text) continue;
      if (/^(?:category|level|proficiency|rating|type|name)\s*(?:\||$)/i.test(text)) continue;
      if (/^[\w &/+-]{2,40}:\s*\S/.test(text)) {
        descriptions.push(text);
        for (const part of splitSkills(text.slice(text.indexOf(':') + 1))) {
          if (part.trim()) skills.add(part.trim());
        }
        continue;
      }
      if (wordCount(text) > 6 && !/[|;•]/.test(text) && text.endsWith('.')) {
        descriptions.push(text);
        continue;
      }
      for (const part of splitSkills(text)) {
        if (part.trim()) skills.add(part.trim());
      }
  }
  return { featuredSkills: [...skills], descriptions };
}

/**
 * Collect every continuation-merged logical bullet from a parsed resume
 * (work experience, education and project descriptions). This is the single
 * source of truth used by scoring, slop detection and export so that bullet
 * identity never differs between Home and export.
 */
export function getLogicalBullets(parsed: ParsedResume): string[] {
  const bullets: string[] = [];
  const push = (b: string | undefined) => { if (b && b.trim()) bullets.push(b.trim()); };
  for (const exp of parsed.workExperience) for (const b of exp.descriptions) push(b);
  for (const edu of parsed.education) for (const b of edu.descriptions ?? []) push(b);
  for (const proj of parsed.projects) for (const b of proj.descriptions) push(b);
  return bullets;
}

export function getAdditionalSections(parsed: ParsedResume): Array<{ heading: string; lines: string[] }> {
  const core = ['profile', 'summary', 'objective', 'experience', 'work', 'employment', 'career', 'job', 'history', 'education', 'academic', 'qualification', 'degree', 'project', 'skill', 'technology', 'tool', 'language', 'framework', 'platform', 'database', 'competenc', 'proficienc', 'tech stack'];
  return parsed.sections
    .filter(section => !core.some(keyword => section.name.toLowerCase().includes(keyword)))
    .map(section => ({ heading: section.name.toUpperCase(), lines: section.lines.map(lineText).filter(Boolean) }));
}

// ============================================================================
// Public API
// ============================================================================

/**
 * Parses resume text into structured sections using OpenResume's algorithm
 */
function parseResume(text: string, pdfItems?: PdfTextItem[]): ParsedResume {
  // Step 1: Group text into lines.
  // When pdfItems are available (PDF uploads), use positional grouping with
  // kerning merge and real isBold metadata. Otherwise use the existing
  // plain-text line grouping (DOCX uploads, pasted text, existing tests).
  let lines: Line[];
  if (pdfItems && pdfItems.length > 0) {
    lines = groupPdfItemsIntoLines(pdfItems);
  } else {
    lines = groupTextIntoLines(normalizeResumeText(text));
  }
  
  // Step 2: Group lines into sections
  const sections = groupLinesIntoSections(lines);
  
  // Step 3: Extract structured data from sections
  const profile = extractProfile(sections);
  const workExperience = extractWorkExperience(sections);
  const education = extractEducation(sections);
  const projects = extractProjects(sections);
  const skills = extractSkills(sections);
  
  // Get detected section names for validation
  const detectedSectionNames = sections
    .filter(section => section.name !== 'profile' && section.lines.length > 0)
    .map(section => section.name);
  
  return {
    sections,
    profile,
    workExperience,
    education,
    projects,
    skills,
    detectedSectionNames,
  };
}

/**
 * Validates resume using parsed section detection (more accurate than keyword-only)
 */
function validateResumeWithParser(text: string, pdfItems?: PdfTextItem[]): {
  hasContactInfo: boolean;
  hasExperience: boolean;
  hasEducation: boolean;
  hasSkills: boolean;
  hasProjects: boolean;
  foundSections: string[];
  missingSections: string[];
  isValidResume: boolean;
  warningMessage: string;
  parsedData: ParsedResume;
} {
  const parsed = parseResume(text, pdfItems);
  
  // Check for contact info in profile
  const hasContactInfo = Boolean(parsed.profile.email || parsed.profile.phone);
  
  // Check for sections with actual content
  const hasExperience = parsed.workExperience.length > 0;
  const hasEducation = parsed.education.length > 0;
  const hasSkills = parsed.skills.featuredSkills.length > 0 || parsed.skills.descriptions.length > 0;
  const hasProjects = parsed.projects.length > 0;
  
  const foundSections: string[] = [];
  const missingSections: string[] = [];
  
  if (hasContactInfo) foundSections.push('Contact Info'); else missingSections.push('Contact Info');
  if (hasExperience) foundSections.push('Work Experience'); else missingSections.push('Work Experience');
  if (hasEducation) foundSections.push('Education'); else missingSections.push('Education');
  if (hasSkills) foundSections.push('Skills'); else missingSections.push('Skills');
  if (hasProjects) foundSections.push('Projects'); else missingSections.push('Projects');
  
  // Core sections (need at least 2 of 4)
  const coreSections = ['Contact Info', 'Work Experience', 'Education', 'Skills'];
  const coreFound = coreSections.filter(s => foundSections.includes(s)).length;
  const isValidResume = coreFound >= 2;
  
  let warningMessage = '';
  if (!isValidResume) {
    warningMessage = `This file doesn't look like a resume. Missing: ${missingSections.slice(0, 4).join(', ')}. Upload a resume for accurate ATS scoring.`;
  }
  
  return {
    hasContactInfo,
    hasExperience,
    hasEducation,
    hasSkills,
    hasProjects,
    foundSections,
    missingSections,
    isValidResume,
    warningMessage,
    parsedData: parsed,
  };
}

// Export types and utilities for testing
export type { PdfTextItem };
export {
  groupTextIntoLines,
  groupLinesIntoSections,
  isSectionTitle,
  divideSectionIntoSubsections,
  groupPdfItemsIntoLines,
  getTypicalCharWidth,
  divideSubsectionsByVerticalGap,
  getDescriptionsLineIdx,
  getBulletPointsFromLines,
  getSectionLinesByKeywords,
  extractProfile,
  extractWorkExperience,
  extractEducation,
  extractProjects,
  extractSkills,
  parseResume,
  validateResumeWithParser,
  NAME_FEATURE_SETS,
  EMAIL_FEATURE_SETS,
  PHONE_FEATURE_SETS,
  LOCATION_FEATURE_SETS,
  URL_FEATURE_SETS,
  SUMMARY_FEATURE_SETS,
  JOB_TITLE_FEATURE_SET,
  DATE_FEATURE_SETS,
  SCHOOL_FEATURE_SETS,
  DEGREE_FEATURE_SETS,
  GPA_FEATURE_SETS,
  INDIAN_DEGREE_KEYWORDS,
  ALL_SECTION_KEYWORDS,
}
