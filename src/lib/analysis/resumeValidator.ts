import { validateResumeWithParser } from './resumeParser';
import type { ParsedResume, PdfTextItem } from './resumeParser';

export interface ResumeValidationResult {
  hasContactInfo: boolean;
  hasExperience: boolean;
  hasEducation: boolean;
  hasSkills: boolean;
  hasProjects: boolean;
  foundSections: string[];
  missingSections: string[];
  isValidResume: boolean;
  warningMessage: string;
  // New: detailed parsed data for rendering section check cards
  parsedData?: ParsedResume;
}

// Strong signals that the uploaded text is NOT a resume
// (handoff docs, spec/API docs, meeting notes, READMEs, invoices, agent instructions, ...)
// A document matching these is rejected UNLESS strong real-resume structure overrides it.
const NON_RESUME_SIGNALS: Array<{ re: RegExp; label: string }> = [
  { re: /^\s*##\s*Prompt\b/im, label: 'a prompt/agenda section ("## Prompt")' },
  { re: /^\s*##\s*Summary\b/im, label: 'a handoff summary section ("## Summary")' },
  { re: /git\s+commit\b/i, label: 'a git commit reference' },
  { re: /npm\s+run\b/i, label: 'an npm run command' },
  { re: /\bAGENTS\.md\b/i, label: 'an AGENTS.md reference' },
  { re: /\bMilestone\b/i, label: 'a Milestone reference' },
  { re: /```/g, label: 'a code fence' },
  { re: /^\s*#\s*(API|Design|Spec|Architecture)\b/im, label: 'an API/design/spec heading' },
];

// Date + role/education keywords that indicate a real resume (not just an email + the word "skills")
const DATE_RE = /\b(19|20)\d{2}\b/;
const ROLE_RE = /(engineer|developer|manager|analyst|intern|architect|lead|director|university|college|institute|school|degree|b\.tech|m\.tech|bachelor|master|phd|experience|employment)/i;

export function hasStrongNonResumeSignal(text: string): boolean {
  return NON_RESUME_SIGNALS.some(s => s.re.test(text));
}

export function nonResumeSignalLabel(text: string): string | undefined {
  const match = NON_RESUME_SIGNALS.find(s => s.re.test(text));
  return match?.label;
}

/**
 * Validates whether uploaded text contains standard resume signals.
 *
 * A document is treated as a resume ONLY when BOTH are true:
 *   (a) at least one strong identity / contact / resume-header signal (name, email, phone, location), AND
 *   (b) real resume section structure:
 *       - (Work Experience OR Projects) AND (Education OR Skills), OR
 *       - at least 3 of the 4 core sections (Contact Info, Work Experience, Education, Skills)
 *         together with date/role signals.
 *
 * Documents with strong non-resume signals (handoff/spec/API docs, meeting notes, code fences, ...)
 * are rejected unless strong real-resume structure overrides them.
 */
export function validateResume(text: string, pdfItems?: PdfTextItem[]): ResumeValidationResult {
  const emptyResult = (warningMessage: string): ResumeValidationResult => ({
    hasContactInfo: false,
    hasExperience: false,
    hasEducation: false,
    hasSkills: false,
    hasProjects: false,
    foundSections: [],
    missingSections: ['Contact Info', 'Work Experience', 'Education', 'Skills', 'Projects'],
    isValidResume: false,
    warningMessage,
    parsedData: undefined,
  });

  if (!text || text.trim().length < 50) {
    return emptyResult(
      "This file doesn't look like a resume — it's too short or empty. Please upload your resume (PDF, DOCX, or plain text) with Contact Info, Work Experience, Education, and Skills sections.",
    );
  }

  const parser = validateResumeWithParser(text, pdfItems);
  const {
    hasContactInfo,
    hasExperience,
    hasEducation,
    hasSkills,
    hasProjects,
    foundSections,
    missingSections,
    parsedData,
  } = parser;

  const profile = parsedData.profile;

  // Fallback: when PDF text extraction merges section headings with content
  // or uses unusual formatting, the parser may miss sections. Check the raw
  // text for section keywords at the start of a line (end-of-line anchored)
  // as a fallback so genuine resumes aren't rejected. Inline mentions like
  // "Skills: communication, teamwork" are intentionally NOT matched.
  const textLower = text.toLowerCase();
  const fallbackHasExperience =
    !hasExperience &&
    /(?:^|\n)\s*work\s*experience\s*:?\s*$/im.test(textLower);
  const fallbackHasEducation =
    !hasEducation &&
    /(?:^|\n)\s*education\b\s*:?\s*$/im.test(textLower);
  const fallbackHasSkills =
    !hasSkills &&
    /(?:^|\n)\s*skills\s*:?\s*$/im.test(textLower);
  const fallbackHasProjects =
    !hasProjects &&
    /(?:^|\n)\s*projects\s*:?\s*$/im.test(textLower);

  // Effective section detection: parser result OR fallback from raw text
  const effectiveHasExperience = hasExperience || fallbackHasExperience;
  const effectiveHasEducation = hasEducation || fallbackHasEducation;
  const effectiveHasSkills = hasSkills || fallbackHasSkills;
  const effectiveHasProjects = hasProjects || fallbackHasProjects;

  // (a) Strong identity / contact / resume-header signal
  const hasIdentitySignal = Boolean(
    profile.name?.trim() ||
      profile.email?.trim() ||
      profile.phone?.trim() ||
      profile.location?.trim(),
  );

  // (b) Real resume section structure
  const coreCount = [
    hasContactInfo,
    effectiveHasExperience,
    effectiveHasEducation,
    effectiveHasSkills,
  ].filter(Boolean).length;
  const hasDateRoleSignals = DATE_RE.test(text) && ROLE_RE.test(text);

  const structureViaPairs =
    (effectiveHasExperience || effectiveHasProjects) &&
    (effectiveHasEducation || effectiveHasSkills);
  const structureViaCore = coreCount >= 3 && hasDateRoleSignals;
  const hasRealResumeStructure = structureViaPairs || structureViaCore;

  // Rebuild found/missing sections using effective detection (parser OR fallback)
  // so the UI and warning messages reflect the accurate section detection.
  const effectiveFoundSections: string[] = [];
  const effectiveMissingSections: string[] = [];
  if (hasContactInfo) effectiveFoundSections.push('Contact Info');
  else effectiveMissingSections.push('Contact Info');
  if (effectiveHasExperience) effectiveFoundSections.push('Work Experience');
  else effectiveMissingSections.push('Work Experience');
  if (effectiveHasEducation) effectiveFoundSections.push('Education');
  else effectiveMissingSections.push('Education');
  if (effectiveHasSkills) effectiveFoundSections.push('Skills');
  else effectiveMissingSections.push('Skills');
  if (effectiveHasProjects) effectiveFoundSections.push('Projects');
  else effectiveMissingSections.push('Projects');

  // Non-resume signals rejected unless strong real-resume structure overrides them
  const hasNonResumeSignal = hasStrongNonResumeSignal(text);
  const resumeStructureOverrides = hasRealResumeStructure && coreCount >= 3;

  let isValidResume = false;
  let warningMessage = '';

  if (!hasIdentitySignal) {
    isValidResume = false;
    warningMessage =
      "This file doesn't look like a resume — no contact or identity information (name, email, phone, or location) was found. Please upload a proper resume with Contact Info, Work Experience, Education, and Skills sections.";
  } else if (hasNonResumeSignal && !resumeStructureOverrides) {
    const label = nonResumeSignalLabel(text);
    isValidResume = false;
    warningMessage =
      `This file doesn't look like a resume — it contains ${label ?? 'non-resume content'}, which is typical of handoff, spec, or documentation files. ` +
      'Please upload a real resume with Work Experience, Education, and Skills sections.';
  } else if (!hasRealResumeStructure) {
    isValidResume = false;
    warningMessage =
      `This file doesn't look like a resume — it's missing core resume structure. A real resume combines contact details with sections such as Work Experience/Education and Skills. ` +
      `Missing: ${missingSections.slice(0, 4).join(', ')}.`;
  } else {
    isValidResume = true;
    warningMessage = '';
  }

  return {
    hasContactInfo,
    hasExperience: effectiveHasExperience,
    hasEducation: effectiveHasEducation,
    hasSkills: effectiveHasSkills,
    hasProjects: effectiveHasProjects,
    foundSections: effectiveFoundSections,
    missingSections: effectiveMissingSections,
    isValidResume,
    warningMessage,
    parsedData,
  };
}
