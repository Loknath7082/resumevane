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
  date: string;
  descriptions: string[];
}

export interface SkillData {
  featuredSkills: string[];
  descriptions: string[];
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
const TABLE_HEADER_RE = /\b(sr\.?\s*no|s\.?\s*no|yearofpassing|university\s*\/?\s*board|percentages?|roll\s*no|division|grade|subject|paper|max\s*marks|obtained\s*marks)\b/i;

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
  const sorted = [...dedupePdfGhostItems(pdfItems)].sort((a, b) => {
    const pa = a.page ?? 1;
    const pb = b.page ?? 1;
    if (pa !== pb) return pa - pb;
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
    if (currentY === null || Math.abs(y - currentY) <= PDF_PARSER_LINE_Y_TOLERANCE) {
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
      // Drop consecutive duplicate text items (PDF link-layer text repeated,
      // e.g. "Live App Live App" / "GitHub Repo GitHub Repo") before kerning
      // merge can glue them together with no separator ("LiveAppLiveApp").
      if (currentItem.text === leftItem.text) {
        line.items.splice(i, 1);
        continue;
      }
      const leftItemXEnd = leftItem.x + leftItem.width;
      const distance = currentItem.x - leftItemXEnd;
      if (distance <= typicalCharWidth) {
        const separator = shouldAddSpaceBetweenText(leftItem.text, currentItem.text)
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
function shouldAddSpaceBetweenText(leftText: string, rightText: string): boolean {
  const leftTextEnd = leftText[leftText.length - 1] ?? '';
  const rightTextStart = rightText[0] ?? '';
  const conditions = [
    [':', ',', '|', '.'].includes(leftTextEnd) && rightTextStart !== ' ',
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

    if (isSectionTitle(line, i)) {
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
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function hasYear(item: TextItem): boolean {
  return /(?:19|20)\d{2}/.test(item.text);
}

function hasMonth(item: TextItem): boolean {
  return MONTHS.some(month => 
    item.text.includes(month) || item.text.includes(month.slice(0, 3))
  );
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

// Phone: Enhanced for Indian +91 and 10-digit numbers
// Matches: +91-XXXXXXXXXX, +91 XXXXXXXXXX, 91XXXXXXXXXX, XXXXXXXXXX, (XXX) XXX-XXXX, etc.
const PHONE_REGEX = /(?:\+?91[\s-]?)?(?:\d{3}[\s-]?\d{3}[\s-]?\d{4}|\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}|\d{10})/;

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

const NAME_FEATURE_SETS: FeatureSet[] = [
  [(item) => item.text.match(/^[a-zA-Z\s\.]+$/), 3, true],
  [(item) => item.isBold, 2],
  [(item) => item.isUpperCase, 2],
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
  'Electrician', 'Engineer', 'Extern', 'Founder', 'Freelancer', 'Head', 'Intern',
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
  [hasYear, 1],
  [hasMonth, 1],
  [hasSeason, 1],
  [hasPresent, 1],
];

// Matches date ranges such as "Mar 2026 – Present", "Jun 2023 – Mar 2026",
// "2023 - 2026", "Jan 2025 – Jan 2026" (en-dash, hyphen, or em-dash separators).
// Used to pull right-aligned dates off role/company lines in both positional
// (pdfItems x-coordinate) and plain-text (line-end) modes.
const DATE_RANGE_RE = /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\s*[-–—]\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}|(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\s*[-–—]\s*(?:present|current|now|ongoing)/i;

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
  [hasSchool, -4],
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

    if (isBlank || (firstItem && (hasYear(firstItem) || hasMonth(firstItem)))) {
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

function getDescriptionsLineIdx(subsectionLines: Line[]): number | undefined {
  for (let i = 0; i < subsectionLines.length; i++) {
    const line = subsectionLines[i];
    if (!line) continue;
    const text = line.items[0]?.text.trim() || '';
    // Look for bullet points or lines starting with action verbs
    if (/^[\-\*\•\d+\.]/.test(text) || 
        /^(Developed|Built|Designed|Led|Managed|Created|Implemented|Improved|Optimized|Automated|Reduced|Increased|Decreased|Collaborated|Mentored|Spearheaded|Delivered|Achieved|Launched|Maintained|Configured|Deployed|Architected)/i.test(text)) {
      return i;
    }
  }
  return undefined;
}

function getBulletPointsFromLines(lines: Line[]): string[] {
  const bullets: string[] = [];
  
  for (const line of lines) {
    const text = line.items[0]?.text.trim() || '';
    if (!text) continue;
    
    // Remove bullet markers
    const cleaned = text.replace(/^[\-\*\•\d+\.]\s*/, '').trim();
    if (cleaned.length > 5) {
      bullets.push(cleaned);
    }
  }
  
  return bullets;
}

// ============================================================================
// Section Line Retrieval (from OpenResume's get-section-lines)
// ============================================================================

function getSectionLinesByKeywords(sections: Section[], keywords: string[]): Line[] {
  const result: Line[] = [];
  
  for (const section of sections) {
    const sectionNameLower = section.name.toLowerCase();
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
  const lineItems = reconstructProfileLineItems(textItems);

  const [name] = getTextWithHighestFeatureScore(textItems, NAME_FEATURE_SETS);
  const [email] = getTextWithHighestFeatureScore(lineItems, EMAIL_FEATURE_SETS);
  const [phone] = getTextWithHighestFeatureScore(lineItems, PHONE_FEATURE_SETS);
  const [location] = getTextWithHighestFeatureScore(lineItems, LOCATION_FEATURE_SETS);
  const [url] = getTextWithHighestFeatureScore(lineItems, URL_FEATURE_SETS);
  const [summary] = getTextWithHighestFeatureScore(textItems, SUMMARY_FEATURE_SETS, undefined, true);
  
  // Also check for dedicated summary/objective sections
  const summaryLines = getSectionLinesByKeywords(sections, ['summary', 'objective']);
  const summarySection = summaryLines
    .flatMap(l => l.items)
    .map(item => item.text)
    .join(' ');
  
  return {
    name,
    email,
    phone,
    location,
    url,
    summary: summarySection || summary,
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
  const subsections = divideSectionIntoSubsections(lines);
  
  for (const subsectionLines of subsections) {
    const descriptionsLineIdx = getDescriptionsLineIdx(subsectionLines) ?? 2;
    
    const subsectionInfoTextItems = subsectionLines
      .slice(0, descriptionsLineIdx)
      .flatMap(l => l.items);
    
    // --- Right-aligned date extraction (Bug 2 fix) ---
    // In positional (pdfItems) mode, a right-aligned date sits at the largest x on
    // the same visual line as role/company. In plain-text mode, items carry no x,
    // so we fall back to line position. Extract the matched date substring only
    // (never the whole role/company line) so .date holds just the date range.
    const dateCandidates: Array<{ text: string; x: number; lineIndex: number }> = [];
    for (const item of subsectionInfoTextItems) {
      const match = item.text.match(DATE_RANGE_RE);
      if (match) {
        dateCandidates.push({ text: match[0]!, x: item.x ?? 0, lineIndex: item.lineIndex ?? 0 });
      }
    }
    let date = '';
    if (dateCandidates.length > 0) {
      // Right-most date-range match wins (dates are right-aligned). Break ties by
      // later line index so a date at the end of a multi-line info block is kept.
      dateCandidates.sort((a, b) => b.x - a.x || b.lineIndex - a.lineIndex);
      date = dateCandidates[0]!.text;
    }
    // Fallback to feature-scored date when no regex match exists.
    if (!date) {
      const [featureDate] = getTextWithHighestFeatureScore(subsectionInfoTextItems, DATE_FEATURE_SETS);
      date = featureDate;
    }
    
    const [jobTitle] = getTextWithHighestFeatureScore(subsectionInfoTextItems, JOB_TITLE_FEATURE_SET);
    
    const COMPANY_FEATURE_SET: FeatureSet[] = [[(item) => item.isBold, 2]];
    // Penalize items that hold the detected date so it is not double-counted
    // as company text. Skip the penalty when date is empty (includes('') is
    // always true and would penalize every item).
    if (date) COMPANY_FEATURE_SET.push([getHasText(date), -4]);
    if (jobTitle) COMPANY_FEATURE_SET.push([getHasText(jobTitle), -4]);
    const [company] = getTextWithHighestFeatureScore(subsectionInfoTextItems, COMPANY_FEATURE_SET, false);
    
    const descriptionsLines = subsectionLines.slice(descriptionsLineIdx);
    const descriptions = getBulletPointsFromLines(descriptionsLines);
    
    if (company || jobTitle || date) {
      experiences.push({ company, jobTitle, date, descriptions });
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
  const subsections = divideSectionIntoSubsections(lines);
  
  for (const subsectionLines of subsections) {
    // Skip subsections whose first line is a table header row so mark-sheet
    // column headers (Sr.No, University/Board, YearofPassing, Percentages)
    // are never parsed as education entries.
    if (subsectionLines.length > 0 && isTableHeaderRow(subsectionLines[0]?.items[0]?.text.trim() || '')) {
      continue;
    }
    
    const textItems = subsectionLines.flatMap(l => l.items);
    
    const [school] = getTextWithHighestFeatureScore(textItems, SCHOOL_FEATURE_SETS);
    const [degree] = getTextWithHighestFeatureScore(textItems, DEGREE_FEATURE_SETS);
    const [gpa] = getTextWithHighestFeatureScore(textItems, GPA_FEATURE_SETS);
    
    // Right-aligned date extraction for education (Bug 2 fix): same right-side
    // date-range matching as work experience.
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
    
    let descriptions: string[] = [];
    const descriptionsLineIdx = getDescriptionsLineIdx(subsectionLines);
    if (descriptionsLineIdx !== undefined) {
      const descriptionsLines = subsectionLines.slice(descriptionsLineIdx);
      descriptions = getBulletPointsFromLines(descriptionsLines);
    }
    
    if (school || degree || date) {
      educations.push({ school, degree, gpa, date, descriptions });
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
  const subsections = divideSectionIntoSubsections(lines);
  
  for (const subsectionLines of subsections) {
    const descriptionsLineIdx = getDescriptionsLineIdx(subsectionLines) ?? 1;
    
    const subsectionInfoTextItems = subsectionLines
      .slice(0, descriptionsLineIdx)
      .flatMap(l => l.items);
    
    const [date] = getTextWithHighestFeatureScore(subsectionInfoTextItems, DATE_FEATURE_SETS);
    
    const PROJECT_FEATURE_SET: FeatureSet[] = [
      [(item) => item.isBold, 2],
      [getHasText(date), -4],
    ];
    const [project] = getTextWithHighestFeatureScore(subsectionInfoTextItems, PROJECT_FEATURE_SET, false);
    
    const descriptionsLines = subsectionLines.slice(descriptionsLineIdx);
    const descriptions = getBulletPointsFromLines(descriptionsLines);
    
    if (project || date) {
      projects.push({ name: project, date, descriptions });
    }
  }
  
  return projects;
}

/**
 * Extracts skills from skills sections
 */
function extractSkills(sections: Section[]): SkillData {
  const lines = getSectionLinesByKeywords(sections, ['skill', 'technology', 'tool', 'language', 'framework', 'platform', 'database', 'competenc', 'proficienc', 'tech stack']);
  const descriptionsLineIdx = getDescriptionsLineIdx(lines) ?? 0;
  const descriptionsLines = lines.slice(descriptionsLineIdx);
  const descriptions = getBulletPointsFromLines(descriptionsLines);
  
  let featuredSkills: string[] = [];
  if (descriptionsLineIdx !== 0) {
    const featuredSkillsLines = lines.slice(0, descriptionsLineIdx);
    featuredSkills = featuredSkillsLines
      .flatMap(l => l.items)
      .filter(item => item.text.trim())
      .slice(0, 6)
      .map(item => item.text);
  }
  
  // Comma/pipe-separated skill lists: extract even when no bullet symbols present.
  // e.g. "React, TypeScript, Node.js, AWS" or "React | TypeScript | Node.js"
  // Inspect lines before the descriptions index (or all lines when idx is 0),
  // skipping lines that look like actual bullet descriptions.
  const skillListLines = descriptionsLineIdx === 0 ? lines : lines.slice(0, descriptionsLineIdx);
  const commaPipeSkills: string[] = [];
  for (const line of skillListLines) {
    for (const item of line.items) {
      const text = item.text.trim();
      if (!text) continue;
      if (/^[\-\*\•\d+\.]\s/.test(text)) continue; // skip actual bullet lines
      // Skip table header rows (e.g. "Category | Skills | Level") so column
      // headers are not harvested as skills. Mirrors the education table-header
      // guard in extractEducation.
      if (/\b(?:category|level|proficiency|rating|type|name)\b/i.test(text)) continue;
      if (text.includes(',') || text.includes('|')) {
        const parts = text.split(/[,\|]/).map(s => s.trim()).filter(s => s.length > 0);
        commaPipeSkills.push(...parts);
      }
    }
  }
  if (commaPipeSkills.length > 0) {
    featuredSkills = [...new Set([...featuredSkills, ...commaPipeSkills])];
  }
  
  return { featuredSkills, descriptions };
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
    warningMessage = `This file doesn't look like a resume — missing: ${missingSections.slice(0, 4).join(', ')}. Upload a resume for accurate ATS scoring.`;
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