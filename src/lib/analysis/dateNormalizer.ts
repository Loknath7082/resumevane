/**
 * Uniform Date Normalization for Resumes
 * 
 * Detects inconsistent date styles across a resume and standardizes them
 * into one clean, recruiter-friendly format: MMM YYYY (e.g., "Jan 2023 - Present")
 * 
 * Strictly protects non-date numbers from corruption:
 * - Phone numbers (+91 98765 43210)
 * - PIN codes (452001)
 * - CGPA/percentages (8.4/10, 85%)
 * - Salaries/CTC (12 LPA, ₹50,000)
 * - Street addresses (123 Main St)
 */

export interface DateChange {
  before: string;
  after: string;
  index: number;
  context: string;
}

export interface NormalizeResult {
  changes: DateChange[];
  normalizedText: string;
  hasInconsistencies: boolean;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MONTH_MAP: Record<string, number> = {
  'jan': 0, 'january': 0, 'feb': 1, 'february': 1, 'mar': 2, 'march': 2,
  'apr': 3, 'april': 3, 'may': 4, 'jun': 5, 'june': 5, 'jul': 6, 'july': 6,
  'aug': 7, 'august': 7, 'sep': 8, 'sept': 8, 'september': 8,
  'oct': 9, 'october': 9, 'nov': 10, 'november': 10, 'dec': 11, 'december': 11,
};

const PRESENT_INDICATORS = ['present', 'current', 'now', 'ongoing', 'till date', 'till now', 'to date', 'continue'];

function isProtectedNumber(text: string, index: number): boolean {
  const before = text.substring(Math.max(0, index - 50), index).toLowerCase();
  const after = text.substring(index, index + 50).toLowerCase();
  const context = before + after;

  if (/(?:\+?91[\s-]?)?[6-9]\d{9}/.test(context)) return true;
  if (/(?:\+?\d{1,3}[\s-]?)?\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}/.test(context)) return true;
  if (/(?:\+?\d{1,3}[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{4}/.test(context)) return true;
  if (/\b\d{6}\b/.test(context) && /(?:pin|postal|zip|code)/.test(context)) return true;
  if (/(?:cgpa|gpa|percentage|%)\s*[:\-]?\s*\d+\.?\d*/.test(context)) return true;
  if (/\d+\.?\d*\s*\/\s*10/.test(context)) return true;
  if (/(?:ctc|salary|package|lpa|lakh|crore|k\s*(?:per|pm|month|annum)|₹|rs\.?|inr)\s*\d+/.test(context)) return true;
  if (/\d+\s*(?:lpa|lakh|crore)/.test(context)) return true;
  if (/\b\d+\s+[a-z][a-z]+\s+(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|sq|square|pkwy|parkway)\b/i.test(context)) return true;
  if (/v\d+\.\d+/.test(context)) return true;
  return false;
}

function parseSingleDate(dateStr: string): { month: number; year: number; isPresent: boolean } | null {
  const str = dateStr.trim().toLowerCase();
  const isPresent = PRESENT_INDICATORS.some(indicator => str === indicator || str.endsWith(' ' + indicator));

  // Present only
  if (isPresent && (str === 'present' || str === 'current' || str === 'now' || str === 'ongoing' || str === 'till date' || str === 'till now' || str === 'to date' || str === 'continue')) {
    const now = new Date();
    return { month: now.getMonth(), year: now.getFullYear(), isPresent: true };
  }

  // MMM YYYY (Jan 2023, January 2023, Jan. 2023)
  let match = str.match(/^\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(19|20)\d{2}\s*$/i);
  if (match) {
    const month = MONTH_MAP[(match[1] ?? '').toLowerCase()];
    const year = parseInt((match[2] ?? '') + (match[3] ?? ''), 10);
    if (month !== undefined && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // YYYY-MMM
  match = str.match(/^\s*(19|20)\d{2}\s*[-/]\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s*$/i);
  if (match) {
    const year = parseInt((match[1] ?? '') + (match[2] ?? ''), 10);
    const month = MONTH_MAP[(match[3] ?? '').toLowerCase()];
    if (month !== undefined && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // MM/YYYY, MM-YYYY, MM.YYYY
  match = str.match(/^\s*(0?[1-9]|1[0-2])[\/.-](19|20)\d{2}\s*$/);
  if (match) {
    const month = parseInt(match[1] ?? '', 10) - 1;
    const year = parseInt((match[2] ?? '') + (match[3] ?? ''), 10);
    if (month >= 0 && month <= 11 && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // YYYY/MM, YYYY-MM, YYYY.MM
  match = str.match(/^\s*(19|20)\d{2}[\/.-](0?[1-9]|1[0-2])\s*$/);
  if (match) {
    const year = parseInt((match[1] ?? '') + (match[2] ?? ''), 10);
    const month = parseInt(match[3] ?? '', 10) - 1;
    if (month >= 0 && month <= 11 && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // Bare year (2023)
  match = str.match(/^\s*(19|20)\d{2}\s*$/);
  if (match) {
    const year = parseInt(match[1] ?? '', 10);
    if (year >= 1900 && year <= 2100) return { month: 0, year, isPresent: false };
  }

  // MMM 'YY (Jan '23)
  match = str.match(/^\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*'(\d{2})\s*$/i);
  if (match) {
    const month = MONTH_MAP[(match[1] ?? '').toLowerCase()];
    const year = 2000 + parseInt(match[2] ?? '', 10);
    if (month !== undefined && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // Season YYYY (Summer 2023, Fall 2024)
  const seasonMap: Record<string, number> = { 'spring': 2, 'summer': 5, 'fall': 8, 'autumn': 8, 'winter': 11 };
  for (const [season, month] of Object.entries(seasonMap)) {
    match = str.match(new RegExp(`^\\s*${season}\\s+(19|20)\\d{2}\\s*$`, 'i'));
    if (match) {
      const year = parseInt((match[1] ?? '') + (match[2] ?? ''), 10);
      if (year >= 1900 && year <= 2100) return { month, year, isPresent: false };
    }
  }

  return null;
}

function formatDate(month: number, year: number, isPresent: boolean): string {
  const monthStr = MONTH_NAMES[month];
  if (isPresent) return `${monthStr} ${year} - Present`;
  return `${monthStr} ${year}`;
}

function findDateRanges(text: string): Array<{ start: number; end: number; text: string; beforeText: string; afterText: string }> {
  const ranges: Array<{ start: number; end: number; text: string; beforeText: string; afterText: string }> = [];

  // Match date ranges: "Jan 2023 - Mar 2024", "01/2023 - Present", "2023 - 2024", "Jan 2023", etc.
  // This regex matches the full range including the separator
  const rangeRegex = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\s*[-–—]\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\b|\b(?:0?[1-9]|1[0-2])[\/.-](?:19|20)\d{2}\s*[-–—]\s*(?:0?[1-9]|1[0-2])[\/.-](?:19|20)\d{2}\b|\b(?:19|20)\d{2}[\/.-](?:0?[1-9]|1[0-2])\s*[-–—]\s*(?:19|20)\d{2}[\/.-](?:0?[1-9]|1[0-2])\b|\b(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\s*[-–—]\s*(?:present|current|now|ongoing|till date|till now|to date|continue)\b|\b(?:0?[1-9]|1[0-2])[\/.-](?:19|20)\d{2}\s*[-–—]\s*(?:present|current|now|ongoing|till date|till now|to date|continue)\b|\b(?:19|20)\d{2}\s*[-–—]\s*(?:present|current|now|ongoing|till date|till now|to date|continue)\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(?:19|20)\d{2}\b|\b(?:0?[1-9]|1[0-2])[\/.-](?:19|20)\d{2}\b|\b(?:19|20)\d{2}[\/.-](?:0?[1-9]|1[0-2])\b|\b(?:19|20)\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*'(\d{2})\b|\b(?:spring|summer|fall|autumn|winter)\s+(?:19|20)\d{2}\b|\b(?:present|current|now|ongoing|till date|till now|to date|continue)\b/gi;

  let match;
  while ((match = rangeRegex.exec(text)) !== null) {
    const fullMatch = match[0];
    const start = match.index;
    const end = start + fullMatch.length;
    
    const beforeText = text.substring(Math.max(0, start - 30), start);
    const afterText = text.substring(end, Math.min(text.length, end + 30));

    if (isProtectedNumber(text, start)) continue;

    ranges.push({ start, end, text: fullMatch, beforeText, afterText });
  }

  return ranges;
}

function detectInconsistencies(text: string): boolean {
  const ranges = findDateRanges(text);
  if (ranges.length < 2) return false;

  const formats = new Set<string>();
  
  for (const range of ranges) {
    const parts = range.text.split(/[-–—]/).map(p => p.trim());
    for (const part of parts) {
      const parsed = parseSingleDate(part);
      if (parsed) {
        let format = '';
        if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(part)) format += 'N';
        if (/^\d{1,2}[\/.-]/.test(part)) format += 'M';
        if (/\d{4}/.test(part)) format += 'Y';
        if (/'\d{2}/.test(part)) format += 'S';
        formats.add(format);
      }
    }
  }

  return formats.size > 1;
}

export function normalizeResumeDates(text: string): NormalizeResult {
  if (!text || typeof text !== 'string') {
    return { changes: [], normalizedText: text, hasInconsistencies: false };
  }

  const ranges = findDateRanges(text);
  if (ranges.length === 0) {
    return { changes: [], normalizedText: text, hasInconsistencies: false };
  }

  const parsedDates = ranges.map(range => {
    const parts = range.text.split(/[-–—]/).map(p => p.trim());
    const startParsed = parts[0] ? parseSingleDate(parts[0]) : null;
    const endParsed = parts[1] ? parseSingleDate(parts[1]) : null;
    return { ...range, startParsed, endParsed, isRange: parts.length > 1 };
  });

  const hasInconsistencies = detectInconsistencies(text);

  const changes: DateChange[] = [];
  let resultText = text;
  let offset = 0;

  for (const dateInfo of parsedDates) {
    if (!dateInfo.startParsed) continue;

    let normalizedStart = formatDate(dateInfo.startParsed.month, dateInfo.startParsed.year, dateInfo.startParsed.isPresent);
    let normalizedEnd = '';
    if (dateInfo.isRange && dateInfo.endParsed) {
      normalizedEnd = ` - ${formatDate(dateInfo.endParsed.month, dateInfo.endParsed.year, dateInfo.endParsed.isPresent)}`;
    } else if (dateInfo.startParsed.isPresent) {
      normalizedStart = formatDate(dateInfo.startParsed.month, dateInfo.startParsed.year, true);
    }

    const normalized = normalizedStart + normalizedEnd;
    const original = dateInfo.text;

    if (normalized !== original) {
      const adjustedStart = dateInfo.start + offset;
      const adjustedEnd = dateInfo.end + offset;
      
      changes.push({
        before: original,
        after: normalized,
        index: dateInfo.start,
        context: `${dateInfo.beforeText}[${original}]${dateInfo.afterText}`,
      });

      resultText = resultText.substring(0, adjustedStart) + normalized + resultText.substring(adjustedEnd);
      offset += normalized.length - original.length;
    }
  }

  return { changes, normalizedText: resultText, hasInconsistencies: changes.length > 0 };
}

export function hasDateInconsistencies(text: string): boolean {
  return detectInconsistencies(text);
}

export function getDateNormalizationPreview(text: string): DateChange[] {
  const result = normalizeResumeDates(text);
  return result.changes;
}

// ============================================================================
// Experience Duration Helper
// ============================================================================

export interface ExperienceRange {
  startMonth: number;
  startYear: number;
  endMonth: number;
  endYear: number;
  isPresent: boolean;
  original: string;
}

export interface ExperienceDurationResult {
  totalMonths: number;
  totalYears: number;
  totalYearsRounded: number;
  ranges: ExperienceRange[];
}

/**
 * Parses a single date-range string (e.g. "Jan 2020 - Mar 2024", "2021 - Present")
 * into an ExperienceRange. Returns null if unparseable.
 */
/**
 * Parses a single date part (e.g. "Jan 2020", "2020", "Present") into month/year.
 * Independent of the legacy parseSingleDate to avoid its century-vs-full-year bug.
 */
function parseDatePart(part: string): { month: number; year: number; isPresent: boolean } | null {
  const str = part.trim().toLowerCase();
  if (!str) return null;

  // Present indicators
  if (PRESENT_INDICATORS.some(ind => str === ind || str.endsWith(' ' + ind))) {
    const now = new Date();
    return { month: now.getMonth(), year: now.getFullYear(), isPresent: true };
  }

  // MMM YYYY or Month YYYY (Jan 2023, January 2023, Jan. 2023)
  let match = str.match(/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{4})\s*$/i);
  if (match) {
    const month = MONTH_MAP[(match[1] ?? '').toLowerCase()];
    const year = parseInt(match[2] ?? '', 10);
    if (month !== undefined && year >= 1900 && year <= 2100) return { month, year, isPresent: false };
  }

  // Bare YYYY (2023)
  match = str.match(/^(\d{4})\s*$/);
  if (match) {
    const year = parseInt(match[1] ?? '', 10);
    if (year >= 1900 && year <= 2100) return { month: 0, year, isPresent: false };
  }

  return null;
}

/**
 * Parses a single date-range string (e.g. "Jan 2020 - Mar 2024", "2021 - Present")
 * into an ExperienceRange. Returns null if unparseable.
 */
function parseDateRangeString(dateStr: string): ExperienceRange | null {
  const str = dateStr.trim();
  if (!str) return null;

  const parts = str.split(/[-–—]/).map(p => p.trim());

  const startStr = parts[0];
  if (!startStr) return null;
  const startParsed = parseDatePart(startStr);
  if (!startParsed) return null;

  let endParsed: { month: number; year: number; isPresent: boolean } | null = null;
  if (parts.length >= 2) {
    const endStr = parts[1];
    if (endStr) {
      endParsed = parseDatePart(endStr);
    }
  }

  const isPresent = startParsed.isPresent || (endParsed?.isPresent ?? false);

  return {
    startMonth: startParsed.month,
    startYear: startParsed.year,
    endMonth: endParsed ? endParsed.month : startParsed.month,
    endYear: endParsed ? endParsed.year : startParsed.year,
    isPresent,
    original: str,
  };
}

/**
 * Computes total experience in months/years from an array of date-range strings.
 * Handles `Present`/`Current` end dates and merges overlapping/adjacent ranges
 * so shared time is not double-counted.
 *
 * @param dateStrings - Array of date range strings from work experience entries
 * @returns Total months, years, and the merged ranges
 */
export function computeExperienceDuration(dateStrings: string[]): ExperienceDurationResult {
  const now = new Date();

  // Parse each date string into a range
  const ranges: ExperienceRange[] = [];
  for (const dateStr of dateStrings) {
    const parsed = parseDateRangeString(dateStr);
    if (parsed) ranges.push(parsed);
  }

  if (ranges.length === 0) {
    return { totalMonths: 0, totalYears: 0, totalYearsRounded: 0, ranges: [] };
  }

  // Sort by start date (year, then month)
  ranges.sort((a, b) => {
    if (a.startYear !== b.startYear) return a.startYear - b.startYear;
    return a.startMonth - b.startMonth;
  });

  // Merge overlapping or adjacent ranges (next starts within 1 month of current end)
  const merged: ExperienceRange[] = [];
  let current = ranges[0]!;

  for (let i = 1; i < ranges.length; i++) {
    const next = ranges[i]!;

    const currentEndMonth = current.isPresent ? now.getMonth() : current.endMonth;
    const currentEndYear = current.isPresent ? now.getFullYear() : current.endYear;
    const currentEndTotal = currentEndYear * 12 + currentEndMonth;

    const nextStartTotal = next.startYear * 12 + next.startMonth;

    if (nextStartTotal <= currentEndTotal + 1) {
      // Overlapping or adjacent — extend current range if next goes further
      if (!next.isPresent) {
        const nextEndTotal = next.endYear * 12 + next.endMonth;
        if (nextEndTotal > currentEndTotal) {
          current.endMonth = next.endMonth;
          current.endYear = next.endYear;
          current.isPresent = false;
        }
      } else {
        current.isPresent = true;
        current.endMonth = now.getMonth();
        current.endYear = now.getFullYear();
      }
    } else {
      merged.push(current);
      current = next;
    }
  }
  merged.push(current);

  // Compute total months from merged ranges
  let totalMonths = 0;
  for (const range of merged) {
    const endMonth = range.isPresent ? now.getMonth() : range.endMonth;
    const endYear = range.isPresent ? now.getFullYear() : range.endYear;
    const months = (endYear - range.startYear) * 12 + (endMonth - range.startMonth);
    totalMonths += Math.max(0, months);
  }

  return {
    totalMonths,
    totalYears: totalMonths / 12,
    totalYearsRounded: Math.round((totalMonths / 12) * 10) / 10,
    ranges: merged,
  };
}
