/**
 * Candidate-name driven export filenames.
 *
 * Single helper used by PDF, DOCX, Markdown and JSON exports. The filename is
 * derived from the parsed candidate name (e.g. `Loknath_Patel_Resume.pdf`,
 * `Rishabh_Farkade_Resume.docx`), sanitized safely. Falls back to
 * `Resume.<ext>` only when candidate identity is missing or a placeholder.
 * Never hardcodes `ResumeVane_Software_Engineer` and never appends a date.
 */

// Generic tokens / section headings that must never be treated as a person's name.
const NON_NAME_WORDS = new Set([
  'objective', 'summary', 'profile', 'resume', 'curriculum', 'vitae', 'cv',
  'candidate', 'name', 'your name', 'unknown',
]);

export function isPlaceholderIdentity(name: string): boolean {
  const n = name.trim().toLowerCase().replace(/[.,;:]+$/, '');
  if (!n) return true;
  if (NON_NAME_WORDS.has(n)) return true;
  // Reject single heading words masquerading as a name ("Objective", "Summary").
  const words = n.split(/\s+/).filter(Boolean);
  if (words.length === 1 && NON_NAME_WORDS.has(words[0]!)) return true;
  return false;
}

export function sanitizeCandidateName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Generate a candidate-name export filename.
 * Format: `<SanitizedName>_Resume.<ext>` or `Resume.<ext>` as fallback.
 */
export function generateCandidateFilename(name: string | undefined, ext: 'pdf' | 'docx' | 'md' | 'json'): string {
  const clean = sanitizeCandidateName(name ?? '');
  if (!clean || isPlaceholderIdentity(name ?? '')) return `Resume.${ext}`;
  return `${clean}_Resume.${ext}`;
}

/**
 * Backwards-compatible wrapper used by PDF/DOCX export paths.
 */
export function generateFilename(name: string, ext: 'pdf' | 'docx'): string {
  return generateCandidateFilename(name, ext);
}

/**
 * Backwards-compatible wrapper used by Markdown/JSON export paths.
 */
export function generateExportFilename(name: string, ext: 'md' | 'json'): string {
  return generateCandidateFilename(name, ext);
}

/**
 * Strip raw link-text debris from plain project titles (e.g. "Live App |
 * [GitHub]", trailing "Live App", trailing "GitHub", bare "[GitHub]") so
 * exported project titles never carry anchor debris. Shared by DOCX, PDF and
 * Markdown/JSON exporters.
 */
export function cleanProjectTitle(title: string): string {
  return title
    .replace(/\s*Live\s*App\s*\|\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*\|?\s*\[GitHub\]\s*$/i, '')
    .replace(/\s*Live\s*App\s*$/i, '')
    .replace(/\s*GitHub\s*$/i, '')
    .replace(/\s*\|\s*$/, '')
    .trim();
}
