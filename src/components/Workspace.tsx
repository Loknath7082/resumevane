'use client';

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { siteConfig } from '@/config/site';
import { PDFExtractor } from './islands/PDFExtractor';
import { ATSXRay, type ATSXRayRef } from './islands/ATSXRay';
import { KeywordMatcher } from './islands/KeywordMatcher';
import { KnockoutQuiz } from './islands/KnockoutQuiz';
import { SlopDetector } from './islands/SlopDetector';
import { ConsistencyCheck } from './islands/ConsistencyCheck';
import { ExportBox } from './islands/ExportBox';
import { RazorpayCheckout } from './islands/RazorpayCheckout';
import { AITailorUI } from './islands/AITailorUI';
import { LoadingState, SectionLoadingState } from '@/components/ui/LoadingState';
import { InlineError } from '@/components/ui/ErrorState';
import type { PageData, ExportResumeData, SlopSignal } from '../types';
import type { PdfTextItem } from './islands/PDFExtractor';
import { extractKeywords } from '../lib/algorithms/tfidf';
import { findMatches } from '../lib/algorithms/ahoCorasick';
import { detectSlop } from '../lib/algorithms/slopRules';
import { validateResume } from '../lib/analysis/resumeValidator';
import { computeATSScore, type ATSScoreResult, type ATSBreakdown, getScoreColor } from '../lib/analysis/atsScore';
import { parseResume } from '../lib/analysis/resumeParser';
import { extractJDMetadata, type JDMetadata, getJDMetadataDisplay } from '../lib/analysis/jdMetadata';
import {
  normalizeResumeDates,
  getDateNormalizationPreview,
  hasDateInconsistencies,
  type DateChange,
} from '../lib/analysis/dateNormalizer';
import { getDraft, saveDraft, clearDraft, hasDraft } from '../lib/storage/draftStorage';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { HoverFillButton } from '@/components/ui/HoverFillButton';

// Strip stray leading/trailing table pipes from quoted lines so "| |" artifacts
// never render in Missing Dates / date-issue callouts.
function stripTablePipes(text: string): string {
  return text
    .replace(/^\s*(\|\s*)+/, '')
    .replace(/(\s*\|)+\s*$/, '');
}

interface SectionCheckItemProps {
  label: string;
  detected: boolean;
  detail: string;
}

function SectionCheckItem({ label, detected, detail }: SectionCheckItemProps) {
  return (
    <div className={`flex items-start gap-2 p-3 rounded-lg ${detected ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-400'}`}>
      <svg className={`w-5 h-5 flex-shrink-0 mt-0.5 ${detected ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={detected ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
      </svg>
      <div className="flex-1 min-w-0">
        <span className="font-medium text-[var(--rv-ink)]">{label}</span>
        <p className="text-xs mt-0.5 text-[var(--rv-ink-muted)] break-words">{detail}</p>
      </div>
    </div>
  );
}

interface MatchedKeyword {
  keyword: string;
  count: number;
}

type ResultTab = 'readability' | 'keywords' | 'phrases' | 'extra' | 'ai-tailor';

interface JobFitItem {
  label: string;
  jobAsks: string;
  yourProfile: string;
  status: 'good' | 'close' | 'mismatch';
  explanation: string;
}

export function Workspace() {
  // Core resume state
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState<string | null>(null);
  const [pageData, setPageData] = useState<PageData[]>([]);
  const [pdfItems, setPdfItems] = useState<PdfTextItem[]>([]);
  // Clickable hyperlink annotation URLs extracted from the PDF (LinkedIn / GitHub / Portfolio).
  const [resumeLinkUrls, setResumeLinkUrls] = useState<string[]>([]);

  // JD state
  const [jdText, setJdText] = useState('');
  const [jdInputForKeywords, setJdInputForKeywords] = useState('');

  // Keyword matching state
  const [matchedKeywords, setMatchedKeywords] = useState<MatchedKeyword[]>([]);
  const [missingKeywords, setMissingKeywords] = useState<string[]>([]);
  const [isKeywordProcessing, setIsKeywordProcessing] = useState(false);
  const [keywordError, setKeywordError] = useState<string | null>(null);

  // Slop detection state
  const [slopSignals, setSlopSignals] = useState<SlopSignal[]>([]);

  // Smart prompt state
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [experienceLevel] = useState<'fresher' | 'junior' | 'senior'>('junior');
  const [promptCopied, setPromptCopied] = useState(false);

  // Export state
  const [exportRole, setExportRole] = useState('Software Engineer');
  const [aiOutput, setAiOutput] = useState('');

  // UI state
  const [showResults, setShowResults] = useState(false);
  const [submitWarning, setSubmitWarning] = useState(false);
  const [activeTab, setActiveTab] = useState<ResultTab>('readability');
  const [showJobFit, setShowJobFit] = useState(false);
  const [showConsistency, setShowConsistency] = useState(false);
  const [showKnockoutQuiz, setShowKnockoutQuiz] = useState(false);
  const [jobFitItems, setJobFitItems] = useState<JobFitItem[]>([]);
  const [isJobFitProcessing, setIsJobFitProcessing] = useState(false);
  const [isPaidMode, setIsPaidMode] = useState(false);

  // Feature 1: Browser Autosave (localStorage) + One-Click Clear Data
  const [draftRestored, setDraftRestored] = useState(false);
  const [showDraftBar, setShowDraftBar] = useState(false);

  // Feature 2: Auto-Detect Role & Company from JD
  const [jdMetadata, setJdMetadata] = useState<JDMetadata>({ role: null, company: null, jobId: null });
  const [editedMetadata, setEditedMetadata] = useState<JDMetadata>({ role: null, company: null, jobId: null });
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);

  // Feature 3: Uniform Date Normalization
  const [dateChanges, setDateChanges] = useState<DateChange[]>([]);
  const [showDateNotice, setShowDateNotice] = useState(false);

  // Refs for scrolling to highlights
  const atsXRayRef = useRef<ATSXRayRef>(null);
  const lastHighlightedKeyword = useRef<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  // Handle PDF text extraction - DO NOT auto-switch tabs or scroll away
  const handleTextExtracted = useCallback((text: string, pages: PageData[], fileName?: string, extractedPdfItems?: PdfTextItem[], pdfLinkUrls?: string[]) => {
    setResumeText(text);
    setPageData(pages);
    setResumeFileName(fileName ?? null);
    setPdfItems(extractedPdfItems ?? []);
    setResumeLinkUrls(pdfLinkUrls ?? []);
    // Stay on input screen - show green "Resume loaded" confirmation in Step 1
    // User optionally pastes JD in Step 2 and clicks "Check My Resume Free"
  }, []);

  // Reset resume when user clicks "Change file" in Step 1
  const handleResumeReset = useCallback(() => {
    setResumeText('');
    setResumeFileName(null);
    setPageData([]);
    setPdfItems([]);
    setResumeLinkUrls([]);
    setShowResults(false);
    setSubmitWarning(false);
  }, []);

  // Resume completeness validation (must be defined before handleCheckResume
  // so the "Check My Resume Free" guard can read isValidResume).
  const resumeValidation = useMemo(() => validateResume(resumeText, pdfItems.length > 0 ? pdfItems : undefined), [resumeText, pdfItems]);

  // "Check My Resume Free" guard: refuse to advance to results when no resume
  // text is available, or when the uploaded text is not a valid resume
  // (e.g. cooking recipes, random notes, handoff docs cannot get ATS scores).
  const handleCheckResume = useCallback(() => {
    if (!resumeText.trim()) {
      setSubmitWarning(true);
      return;
    }
    if (!resumeValidation.isValidResume) {
      setSubmitWarning(true);
      return;
    }
    setSubmitWarning(false);
    setShowResults(true);
  }, [resumeText, resumeValidation]);

  // Dismiss the submit warning as soon as the user provides resume text.
  useEffect(() => {
    if (resumeText.trim()) setSubmitWarning(false);
  }, [resumeText]);

  // Handle resume text changes (from ATSXRay or paste)
  // Clear pdfItems on manual edit so parseResume() and resumeValidation
  // immediately reflect the edited text (no stale cached PDF items).
  const handleResumeTextChange = useCallback((text: string) => {
    setResumeText(text);
    setPdfItems([]);
    setResumeLinkUrls([]);
  }, []);

  // Process keywords when resume or JD changes
  const processKeywords = useCallback(async () => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();
    if (!effectiveJdText || !resumeText.trim()) {
      setMatchedKeywords([]);
      setMissingKeywords([]);
      setKeywordError(null);
      return;
    }
    setIsKeywordProcessing(true);
    setKeywordError(null);
    try {
      const keywords = await extractKeywords(effectiveJdText, 30);
      const matches = await findMatches(resumeText, keywords);

      const matched: MatchedKeyword[] = [];
      const missing: string[] = [];

      keywords.forEach((keyword) => {
        const count = matches.get(keyword);
        if (count && count > 0) {
          matched.push({ keyword, count });
        } else {
          missing.push(keyword);
        }
      });

      setMatchedKeywords(matched);
      setMissingKeywords(missing);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Keyword matching failed';
      setKeywordError(message);
      setMatchedKeywords([]);
      setMissingKeywords([]);
    } finally {
      setIsKeywordProcessing(false);
    }
  }, [resumeText, jdText, jdInputForKeywords]);

  // Run slop detection when resume text changes
  const runSlopDetection = useCallback(() => {
    const detected = detectSlop(resumeText);
    setSlopSignals(detected);
  }, [resumeText]);

  const handleCopyPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, [generatedPrompt]);

  // Build export resume data from ACTUAL resume text or pasted tailored text
  // NO hardcoded dummy data - if both empty, exports will be disabled in ExportBox
  const exportResumeData = useMemo((): ExportResumeData | null => {
    const sourceText = aiOutput.trim() || resumeText.trim();
    if (!sourceText) return null;

    const lines = sourceText.split('\n').map(l => l.trim()).filter(Boolean);
    const name = lines[0] || 'Your Name';
    const contact = lines.slice(1, 3).join(' | ') || 'email@example.com | +91-XXXXXXXXXX';

    return {
      name,
      contact,
      summary: sourceText.substring(0, 500) + (sourceText.length > 500 ? '...' : ''),
      experience: [],
      education: [],
      skills: [...matchedKeywords.map(m => m.keyword), ...missingKeywords].slice(0, 15)
    };
  }, [resumeText, aiOutput, matchedKeywords, missingKeywords]);

  // ATS Score computation (deterministic, runs client-side)
  // Single source of truth: parseResume() from resumeParser.ts — never the
  // removed/broken parseResumeForScoring().
  const effectiveJdTextForScore = useMemo(() => jdText.trim() || jdInputForKeywords.trim(), [jdText, jdInputForKeywords]);
  const atsScore = useMemo(() => {
    if (!resumeText.trim()) return null;

    const hasJd = effectiveJdTextForScore.length > 0;

    const jobKeywords: Record<string, any> = {
      role: '',
      required_skills: [],
      preferred_skills: [],
      keywords: [],
    };

    // Parse once via the single source of truth
    const parsed = parseResume(resumeText, pdfItems.length > 0 ? pdfItems : undefined);

    // Map parseResume output to the scoring input format expected by
    // computeATSScore, preserving personalInfo.location, workExperience[].description
    // bullets, education, skills, and projects.
    // Derive LinkedIn / GitHub / Portfolio from parsed profile URL first, then from
    // clickable PDF link annotations (hyperlinked text that may not appear as plain text).
    const linkUrlLinkedin = resumeLinkUrls.find(u => /linkedin\.com/i.test(u)) ?? '';
    const linkUrlGithub = resumeLinkUrls.find(u => /github\.com/i.test(u)) ?? '';
    const linkUrlPortfolio = resumeLinkUrls.find(u => !/linkedin\.com|github\.com/i.test(u)) ?? '';
    const personalInfo = {
      email: parsed.profile.email,
      phone: parsed.profile.phone,
      location: parsed.profile.location,
      linkedin:
        (parsed.profile.url && /linkedin\.com/i.test(parsed.profile.url) ? parsed.profile.url : '') ||
        linkUrlLinkedin,
      github:
        (parsed.profile.url && /github\.com/i.test(parsed.profile.url) ? parsed.profile.url : '') ||
        linkUrlGithub,
      website:
        (parsed.profile.url && !/linkedin\.com|github\.com/i.test(parsed.profile.url) ? parsed.profile.url : '') ||
        linkUrlPortfolio,
    };

    const refinedResume = {
      personalInfo,
      workExperience: parsed.workExperience,
      education: parsed.education,
      personalProjects: parsed.projects,
      additional: { technicalSkills: parsed.skills.featuredSkills },
      summary: parsed.profile.summary,
    };

    // When no JD is provided, keyword_match is null (N/A) so ATS_WEIGHTS
    // redistributes its weight across the resume-only dimensions.
    return computeATSScore(
      refinedResume,
      jobKeywords,
      hasJd
        ? matchedKeywords.length > 0
          ? Math.round((matchedKeywords.length / (matchedKeywords.length + missingKeywords.length)) * 1000) / 10
          : 0
        : null,
      missingKeywords,
      [], // injectable keywords - would come from master resume
      resumeText, // raw text: computeParseabilityStats/computeImpactStats/computeContactEssentials always evaluate full normalized text
      resumeLinkUrls // clickable PDF link-annotation URLs for LinkedIn / GitHub / Portfolio contact detection
    );
  }, [resumeText, effectiveJdTextForScore, matchedKeywords, missingKeywords, resumeLinkUrls]);

  // Generate smart prompt
  const handleGeneratePrompt = useCallback(() => {
    if (!resumeText.trim()) return;

    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();

    if (effectiveJdText) {
      // Tailored prompt with JD
      const prompt = `Experience Level: ${experienceLevel}\n\nResume:\n${resumeText}\n\nJob Description:\n${effectiveJdText}\n\nMatched Keywords: ${matchedKeywords.map(m => m.keyword).join(', ')}\nMissing Keywords: ${missingKeywords.join(', ')}\nBuzzword & Cliché Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}`;
      setGeneratedPrompt(prompt);
    } else {
      // No-JD mode: "Fix Resume Flaws" prompt using detected resume issues
      const missingSections: string[] = [];
      if (!resumeValidation.hasContactInfo) missingSections.push('contact details (email, phone, location)');
      if (!resumeValidation.hasExperience) missingSections.push('work experience');
      if (!resumeValidation.hasEducation) missingSections.push('education');
      if (!resumeValidation.hasSkills) missingSections.push('skills');

      const slopSummary = slopSignals.length > 0
        ? slopSignals.map(s => `- ${s.type}: ${s.count} occurrence${s.count > 1 ? 's' : ''}`).join('\n')
        : 'No major robotic phrases or clichés detected.';

      const bulletsWithoutMetrics = atsScore?.breakdown?.parseability_readability?.bulletsWithMetrics ?? 'unknown';

      const prompt = `Experience Level: ${experienceLevel}\n\nResume:\n${resumeText}\n\nJob Description: (none provided — general resume improvement)\n\nDetected Resume Issues:\n- Missing sections: ${missingSections.length > 0 ? missingSections.join(', ') : 'None'}\n- Bullets without metrics: ${bulletsWithoutMetrics}\n- Weak/robotic phrases:\n${slopSummary}\n\nPlease rewrite this resume to fix the issues above. Use strong action verbs, add measurable metrics (numbers, percentages, outcomes) to every bullet, fill in any missing sections, and remove generic AI clichés. Keep it ATS-safe and honest.`;
      setGeneratedPrompt(prompt);
    }
    setPromptCopied(false);
  }, [resumeText, jdText, jdInputForKeywords, matchedKeywords, missingKeywords, slopSignals, experienceLevel, resumeValidation, atsScore]);

  // Run effects
  useEffect(() => {
    processKeywords();
  }, [processKeywords]);

  useEffect(() => {
    runSlopDetection();
  }, [runSlopDetection]);

  // Feature 1: Load draft on mount (browser-only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const draft = getDraft();
    if (draft && !resumeText && !jdText) {
      setResumeText(draft.resumeText);
      setResumeFileName(draft.resumeFileName);
      setJdText(draft.jdText);
      setDraftRestored(true);
      setShowDraftBar(true);
    }
  }, []);

  // Feature 1: Auto-save draft when resume or JD changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!resumeText.trim() && !jdText.trim()) return;
    // Don't save if we just restored (avoid immediate re-save)
    if (draftRestored) return;
    
    const data = {
      resumeText,
      resumeFileName,
      jdText,
    };
    saveDraft(data);
  }, [resumeText, jdText, resumeFileName, draftRestored]);

  // Feature 2: Extract JD metadata when JD changes
  useEffect(() => {
    const effectiveJd = jdText.trim() || jdInputForKeywords.trim();
    if (effectiveJd) {
      const metadata = extractJDMetadata(effectiveJd);
      setJdMetadata(metadata);
      setEditedMetadata(metadata);
    } else {
      setJdMetadata({ role: null, company: null, jobId: null });
      setEditedMetadata({ role: null, company: null, jobId: null });
    }
  }, [jdText, jdInputForKeywords]);

  // Feature 3: Detect date inconsistencies when resume changes.
  // Only warn when 2+ distinct conflicting date formats exist — never when a
  // single format is used (Date Consistency 100/100) or when normalization
  // merely restyles dates within one format.
  useEffect(() => {
    if (resumeText.trim()) {
      const changes = getDateNormalizationPreview(resumeText);
      setDateChanges(changes);
      setShowDateNotice(hasDateInconsistencies(resumeText));
    } else {
      setDateChanges([]);
      setShowDateNotice(false);
    }
  }, [resumeText]);

  // Job Fit Analysis - runs when JD and resume are available
  useEffect(() => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();
    if (!effectiveJdText || !resumeText.trim()) {
      setJobFitItems([]);
      return;
    }

    const analyzeJobFit = async () => {
      setIsJobFitProcessing(true);
      try {
        const jdLower = effectiveJdText.toLowerCase();
        const resumeLower = resumeText.toLowerCase();
        const items: JobFitItem[] = [];

        // Experience level check
        const expPatterns = [
          { pattern: /(\d+)\s*[\+\-]?\s*years?/g, label: 'Years of Experience' },
          { pattern: /senior|lead|principal|staff/gi, label: 'Seniority Level' },
          { pattern: /fresher|entry.?level|0.?years?|new.?grad/gi, label: 'Entry Level' },
        ];

        for (const { pattern, label } of expPatterns) {
          const jdMatches = jdLower.match(pattern);
          const resumeMatches = resumeLower.match(pattern);
          if (jdMatches) {
            const jobAsks = jdMatches.join(', ');
            const yourProfile = resumeMatches ? resumeMatches.join(', ') : 'Not mentioned';
            let status: JobFitItem['status'] = 'mismatch';
            let explanation = '';

            if (label === 'Years of Experience') {
              const jdYears = jdMatches.map(m => parseInt(m.match(/\d+/)?.[0] || '0')).filter(n => n > 0);
              const resumeYears = resumeMatches ? resumeMatches.map(m => parseInt(m.match(/\d+/)?.[0] || '0')).filter(n => n > 0) : [];
              const maxJd = jdYears.length ? Math.max(...jdYears) : 0;
              const maxResume = resumeYears.length ? Math.max(...resumeYears) : 0;

              if (maxResume >= maxJd) {
                status = 'good';
                explanation = 'Your experience meets or exceeds the requirement.';
              } else if (maxResume >= maxJd - 1 && maxJd > 0) {
                status = 'close';
                explanation = `You have ${maxResume} year(s) vs ${maxJd} required. This is often negotiable — worth applying.`;
              } else {
                status = 'mismatch';
                explanation = `Role asks for ${maxJd}+ years; your resume shows ${maxResume || 'no clear match'}. Consider highlighting relevant projects or internships.`;
              }
            } else if (label === 'Seniority Level') {
              status = resumeMatches ? 'good' : 'close';
              explanation = resumeMatches
                ? 'Your resume mentions senior-level keywords.'
                : 'No explicit seniority keywords found. Emphasize leadership and ownership in your bullets.';
            } else {
              status = resumeMatches ? 'good' : 'mismatch';
              explanation = resumeMatches
                ? 'Entry-level language found — good match for junior roles.'
                : 'Role may target entry-level candidates. If you have experience, clarify your level in the resume.';
            }

            items.push({ label, jobAsks, yourProfile, status, explanation });
          }
        }

        // Notice period / availability
        const noticePatterns = [
          { pattern: /immediate|available.?now|notice.?period/gi, label: 'Notice Period' },
        ];

        for (const { pattern, label } of noticePatterns) {
          const jdMatches = jdLower.match(pattern);
          const resumeMatches = resumeLower.match(pattern);
          if (jdMatches) {
            const jobAsks = jdMatches.join(', ');
            const yourProfile = resumeMatches ? resumeMatches.join(', ') : 'Not mentioned';
            let status: JobFitItem['status'] = 'close';
            let explanation = '';

            if (resumeMatches) {
              const hasImmediate = resumeMatches.some(m => /immediate|now|0/.test(m));
              if (hasImmediate) {
                status = 'good';
                explanation = 'You\'re available immediately — matches the requirement.';
              } else {
                status = 'close';
                explanation = 'Notice period mentioned. Often negotiable — mention flexibility in your cover letter.';
              }
            } else {
              status = 'close';
              explanation = 'Not mentioned in resume. Add your notice period or availability to avoid delays.';
            }

            items.push({ label, jobAsks, yourProfile, status, explanation });
          }
        }

        // Work Authorization / Visa Status - ONLY if Preferred Location is Remote (Global) or International
        const locationPatterns = [
          { pattern: /remote.*global|international|worldwide|anywhere/gi, label: 'Remote / International' },
        ];
        let isRemoteOrInternational = false;
        for (const { pattern } of locationPatterns) {
          if (pattern.test(jdLower)) {
            isRemoteOrInternational = true;
            break;
          }
        }

        if (isRemoteOrInternational) {
          const visaPatterns = [
            { pattern: /visa|work.?authori[sz]ation|sponsor|h-?1b|green.?card|permanent.?residen/gi, label: 'Work Authorization / Visa Status' },
          ];
          for (const { pattern, label } of visaPatterns) {
            const jdMatches = jdLower.match(pattern);
            const resumeMatches = resumeLower.match(pattern);
            if (jdMatches) {
              const jobAsks = jdMatches.join(', ');
              const yourProfile = resumeMatches ? resumeMatches.join(', ') : 'Not mentioned';
              let status: JobFitItem['status'] = 'close';
              let explanation = '';
              if (resumeMatches) {
                status = 'good';
                explanation = 'Work authorization mentioned — good match.';
              } else {
                status = 'mismatch';
                explanation = 'Role may require visa sponsorship. Clarify your work authorization status.';
              }
              items.push({ label, jobAsks, yourProfile, status, explanation });
            }
          }
        }

        // Key skills match
        const skillKeywords = ['react', 'node', 'python', 'java', 'aws', 'docker', 'kubernetes', 'sql', 'typescript', 'javascript', 'go', 'rust', 'graphql', 'rest', 'microservices', 'ci/cd', 'terraform'];
        const jdSkills = skillKeywords.filter(s => jdLower.includes(s));
        const resumeSkills = skillKeywords.filter(s => resumeLower.includes(s));
        const matchedSkills = jdSkills.filter(s => resumeSkills.includes(s));
        const missingSkills = jdSkills.filter(s => !resumeSkills.includes(s));

        if (jdSkills.length > 0) {
          items.push({
            label: 'Key Skills',
            jobAsks: jdSkills.join(', ') || 'None specified',
            yourProfile: matchedSkills.join(', ') || 'None matched',
            status: missingSkills.length === 0 ? 'good' : missingSkills.length <= 2 ? 'close' : 'mismatch',
            explanation: missingSkills.length === 0
              ? 'All key skills from the job description appear in your resume.'
              : missingSkills.length <= 2
                ? `Missing: ${missingSkills.join(', ')}. Consider adding these if you have experience with them.`
                : `Several key skills missing: ${missingSkills.slice(0, 5).join(', ')}. Focus on highlighting transferable experience.`
          });
        }

        setJobFitItems(items);
      } catch (error) {
        console.error('Job fit analysis failed:', error);
        setJobFitItems([]);
      } finally {
        setIsJobFitProcessing(false);
      }
    };

    analyzeJobFit();
  }, [jdText, jdInputForKeywords, resumeText]);

  // Highlight keyword in ATS X-Ray textarea
  const handleHighlightKeyword = useCallback((keyword: string) => {
    atsXRayRef.current?.highlightKeyword(keyword);
    lastHighlightedKeyword.current = keyword;
  }, []);

  // Clear highlight when switching tabs or clearing JD
  useEffect(() => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();
    if (!effectiveJdText && lastHighlightedKeyword.current) {
      atsXRayRef.current?.clearHighlight();
      lastHighlightedKeyword.current = null;
    }
  }, [jdText, jdInputForKeywords, activeTab]);

  // Feature 1: Clear draft and reset state
  const handleClearDraft = useCallback(() => {
    clearDraft();
    setShowDraftBar(false);
    setDraftRestored(false);
    // Note: We don't clear resumeText/jdText here - user can still edit
    // The bar just goes away
  }, []);

  // Feature 1: Dismiss draft bar (keep the data)
  const handleDismissDraftBar = useCallback(() => {
    setShowDraftBar(false);
  }, []);

  // Feature 2: Start editing JD metadata
  const handleEditMetadata = useCallback(() => {
    setIsEditingMetadata(true);
  }, []);

  // Feature 2: Save edited JD metadata
  const handleSaveMetadata = useCallback(() => {
    setJdMetadata(editedMetadata);
    setIsEditingMetadata(false);
  }, [editedMetadata]);

  // Feature 2: Cancel editing JD metadata
  const handleCancelMetadataEdit = useCallback(() => {
    setEditedMetadata(jdMetadata);
    setIsEditingMetadata(false);
  }, [jdMetadata]);

  // Feature 3: Apply date normalization
  const handleApplyDateNormalization = useCallback(() => {
    const result = normalizeResumeDates(resumeText);
    setResumeText(result.normalizedText);
    setDateChanges([]);
    setShowDateNotice(false);
    // The ATSXRay will re-render with new text via handleResumeTextChange
  }, [resumeText]);

  const renderTabContent = () => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();

    switch (activeTab) {
      case 'readability':
        return (
          <div className="space-y-6">
            {/* ATS Section Check — Prominent banner if not a valid resume */}
            {!resumeValidation.isValidResume && resumeText.trim() && (
              <div className="p-4 bg-[var(--rv-warning-bg)] border-2 border-[var(--rv-warning)] rounded-xl" role="alert" aria-live="assertive">
                <div className="flex items-start gap-3">
                  <svg className="w-6 h-6 flex-shrink-0 mt-0.5 text-[var(--rv-warning)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <div>
                    <p className="font-semibold text-lg text-[var(--rv-ink)]">This file doesn't look like a resume</p>
                    <p className="mt-1 text-sm text-[var(--rv-ink-secondary)]">{resumeValidation.warningMessage}</p>
                    <p className="mt-2 text-sm text-[var(--rv-ink-secondary)]">Upload a proper resume with at least 2 of these 4 core sections for accurate ATS analysis: Contact Info, Work Experience, Education, Skills.</p>
                  </div>
                </div>
              </div>
            )}

            {/* ATS Section Check Card */}
            <div className="card p-4" aria-live="polite" aria-label="ATS section check">
              <h3 className="font-medium text-[var(--rv-ink)] mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                ATS Section Check
              </h3>
              <p className="text-sm text-[var(--rv-ink-muted)] mb-4">Core sections detected by ATS parser (OpenResume algorithm)</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <SectionCheckItem
                  label="Contact Info"
                  detected={resumeValidation.hasContactInfo}
                  detail={resumeValidation.parsedData?.profile.email ? `Email: ${resumeValidation.parsedData?.profile.email}` : resumeValidation.parsedData?.profile.phone ? `Phone: ${resumeValidation.parsedData?.profile.phone}` : 'Not found'}
                />
                <SectionCheckItem
                  label="Work Experience"
                  detected={resumeValidation.hasExperience}
                  detail={(resumeValidation.parsedData?.workExperience?.length ?? 0) > 0 ? `${resumeValidation.parsedData?.workExperience?.length ?? 0} role${(resumeValidation.parsedData?.workExperience?.length ?? 0) > 1 ? 's' : ''} found` : 'Not found'}
                />
                <SectionCheckItem
                  label="Education"
                  detected={resumeValidation.hasEducation}
                  detail={(resumeValidation.parsedData?.education?.length ?? 0) > 0 ? `${resumeValidation.parsedData?.education?.length ?? 0} degree${(resumeValidation.parsedData?.education?.length ?? 0) > 1 ? 's' : ''} found` : 'Not found'}
                />
                <SectionCheckItem
                  label="Skills"
                  detected={resumeValidation.hasSkills}
                  detail={(resumeValidation.parsedData?.skills.featuredSkills?.length ?? 0) > 0 ? `${resumeValidation.parsedData?.skills.featuredSkills?.length ?? 0} featured skill${(resumeValidation.parsedData?.skills.featuredSkills?.length ?? 0) > 1 ? 's' : ''}` : (resumeValidation.parsedData?.skills.descriptions?.length ?? 0) > 0 ? `${resumeValidation.parsedData?.skills.descriptions?.length ?? 0} skill group${(resumeValidation.parsedData?.skills.descriptions?.length ?? 0) > 1 ? 's' : ''}` : 'Not found'}
                />
                <SectionCheckItem
                  label="Projects"
                  detected={resumeValidation.hasProjects}
                  detail={(resumeValidation.parsedData?.projects?.length ?? 0) > 0 ? `${resumeValidation.parsedData?.projects?.length ?? 0} project${(resumeValidation.parsedData?.projects?.length ?? 0) > 1 ? 's' : ''} found` : 'Not found (optional)'}
                />
              </div>
              {resumeValidation.isValidResume && resumeText.trim() && (
                <div className="mt-4 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-[var(--rv-border)] text-emerald-800 dark:text-emerald-400" role="status">
                  <p className="font-medium flex items-center gap-2 text-[var(--rv-ink)]">
                    <svg className="w-5 h-5 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Resume structure looks good! {resumeValidation.foundSections.length} of 5 sections detected.
                  </p>
                </div>
              )}
            </div>

            {/* Feature 3: Date Normalization Notice */}
            {showDateNotice && dateChanges.length > 0 && (
              <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/35 border border-[var(--rv-border)]" role="region" aria-label="Date format inconsistencies detected">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="font-medium text-blue-900 dark:text-blue-400">Inconsistent date formats detected</p>
                      <p className="text-sm text-blue-800 dark:text-blue-500 mt-1">
                        Your resume uses {dateChanges.length} date format{dateChanges.length !== 1 ? 's' : ''} 
                        (e.g., {dateChanges.slice(0, 3).map(c => c.before).join(', ')}{dateChanges.length > 3 ? '...' : ''}).
                        Standardizing to <strong>MMM YYYY</strong> (e.g., <code className="bg-[var(--rv-card)] px-1 rounded">Jan 2023 - Present</code>) 
                        helps ATS parse your experience correctly.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleApplyDateNormalization}
                      className="btn-primary text-sm whitespace-nowrap"
                      aria-label="Standardize all dates to MMM YYYY format"
                    >
                      Standardize all dates
                    </button>
                    <details className="relative">
                      <summary className="btn-secondary text-sm whitespace-nowrap cursor-pointer list-none" aria-label="Preview changes">
                        Preview changes
                      </summary>
                      <div className="absolute right-0 top-full mt-2 z-10 w-96 bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-lg shadow-lg p-3 max-h-60 overflow-auto">
                        <p className="text-xs font-medium text-[var(--rv-ink-secondary)] mb-2">Before → After</p>
                        <div className="space-y-1 text-xs font-mono">
                          {dateChanges.slice(0, 20).map((change, idx) => (
                            <div key={idx} className="flex items-center gap-2 p-1.5 bg-[var(--rv-subtle)] rounded">
                              <span className="text-red-600 dark:text-red-400 truncate flex-1">{change.before}</span>
                              <svg className="w-4 h-4 text-[var(--rv-ink-muted)] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                              </svg>
                              <span className="text-emerald-600 dark:text-emerald-400 truncate flex-1">{change.after}</span>
                            </div>
                          ))}
                          {dateChanges.length > 20 && (
                            <p className="text-xs text-[var(--rv-ink-muted)] text-center py-1">+ {dateChanges.length - 20} more changes</p>
                          )}
                        </div>
                      </div>
                    </details>
                  </div>
                </div>
              </div>
            )}

            {/* Deterministic ATS Score Breakdown (0-100) */}
            {atsScore && resumeText.trim() && (
              <div className="space-y-4" aria-live="polite" aria-label="ATS Score Breakdown">
                {/* Overall Score Card */}
                <div className={`card p-4 border-2 ${getScoreColor(atsScore.overall_score) === 'green' ? 'border-emerald-500 dark:border-emerald-400' : getScoreColor(atsScore.overall_score) === 'amber' ? 'border-amber-500 dark:border-amber-400' : 'border-red-500 dark:border-red-400'}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-[var(--rv-ink)]">ATS Readability Score</h3>
                      <p className="text-sm text-[var(--rv-ink-muted)] mt-1">How well an ATS can parse and rank your resume</p>
                    </div>
                    <div className="text-right">
                      <div className={`text-4xl font-bold ${getScoreColor(atsScore.overall_score) === 'green' ? 'text-emerald-600 dark:text-emerald-400' : getScoreColor(atsScore.overall_score) === 'amber' ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                        {atsScore.overall_score}
                      </div>
                      <div className="text-sm text-[var(--rv-ink-muted)]">out of 100</div>
                    </div>
                  </div>
                </div>

                {/* Sub-score Breakdown Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Object.entries(atsScore.sub_scores).map(([key, value]) => {
                    const label = key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
                    const color = getScoreColor(value);
                    const isNa = value === null;
                    return (
                      <div
                        key={key}
                        className={`p-3 rounded-lg border border-[var(--rv-border)] ${
                          color === 'green'
                            ? 'bg-emerald-50 dark:bg-emerald-950/35'
                            : color === 'amber'
                              ? 'bg-amber-50 dark:bg-amber-950/35'
                              : color === 'red'
                                ? 'bg-red-50 dark:bg-red-950/35'
                                : 'bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]'
                        }`}
                      >
                        <p className="text-xs font-medium text-[var(--rv-ink-muted)] mb-1">{label}</p>
                        <div className="flex items-baseline gap-1">
                          <span className={`text-2xl font-bold ${
                            color === 'green' ? 'text-emerald-600 dark:text-emerald-400' :
                            color === 'amber' ? 'text-amber-600 dark:text-amber-400' :
                            color === 'red' ? 'text-red-600 dark:text-red-400' :
                            'text-[var(--rv-ink-muted)]'
                          }`}>
                            {isNa ? '—' : value}
                          </span>
                          <span className="text-sm text-[var(--rv-ink-muted)]">/100</span>
                        </div>
                        {isNa && (
                          <p className="text-[10px] text-[var(--rv-ink-muted)] mt-0.5">
                            {key === 'date_consistency'
                              ? 'Needs 2+ dates to score'
                              : 'Paste a JD to score'}
                          </p>
                        )}
                        <div className="mt-1 h-1.5 rounded-full overflow-hidden bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                          <div
                            className={`h-full rounded-full transition-all ${
                              color === 'green' ? 'bg-emerald-500 dark:bg-emerald-400' :
                              color === 'amber' ? 'bg-amber-500 dark:bg-amber-400' :
                              color === 'red' ? 'bg-red-500 dark:bg-red-400' :
                              'bg-[var(--rv-border-strong)]'
                            }`}
                            style={{ width: isNa ? '0%' : `${value}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Detailed Breakdown Cards */}
                {atsScore.breakdown && (
                  <>
                    {/* Contact & Essentials */}
                    <details className="card p-4 group">
                      <summary className="flex items-center justify-between cursor-pointer list-none">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          <span className="font-medium text-[var(--rv-ink)]">Contact & Essentials</span>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${getScoreColor(atsScore.breakdown.contact_essentials.score) === 'green' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : getScoreColor(atsScore.breakdown.contact_essentials.score) === 'amber' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                            {atsScore.breakdown.contact_essentials.score}/100
                          </span>
                        </div>
                        <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="mt-3 space-y-2 text-sm">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {[
                            { key: 'hasEmail', label: 'Email' },
                            { key: 'hasPhone', label: 'Phone' },
                            { key: 'hasLocation', label: 'Location' },
                            { key: 'hasLinkedIn', label: 'LinkedIn' },
                            { key: 'hasGitHub', label: 'GitHub' },
                            { key: 'hasPortfolio', label: 'Portfolio' },
                          ].map(({ key, label }) => {
                            const ok = atsScore.breakdown!.contact_essentials[key as keyof typeof atsScore.breakdown.contact_essentials];
                            return (
                              <div key={key} className={`flex items-center gap-1.5 p-2 rounded ${ok ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-400'}`}>
                                <svg className={`w-4 h-4 ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ok ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                                </svg>
                                <span className="font-medium text-[var(--rv-ink)]">{label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </details>

                    {/* Section Structure */}
                    <details className="card p-4 group">
                      <summary className="flex items-center justify-between cursor-pointer list-none">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2v10" />
                          </svg>
                          <span className="font-medium text-[var(--rv-ink)]">Section Structure</span>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${getScoreColor(atsScore.breakdown.section_structure.score) === 'green' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : getScoreColor(atsScore.breakdown.section_structure.score) === 'amber' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                            {atsScore.breakdown.section_structure.score}/100
                          </span>
                        </div>
                        <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="mt-3 space-y-2 text-sm">
                        <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
                          {[
                            { key: 'hasSummary', label: 'Summary' },
                            { key: 'hasExperience', label: 'Experience' },
                            { key: 'hasEducation', label: 'Education' },
                            { key: 'hasSkills', label: 'Skills' },
                            { key: 'hasProjects', label: 'Projects' },
                          ].map(({ key, label }) => {
                            const ok = atsScore.breakdown!.section_structure[key as keyof typeof atsScore.breakdown.section_structure];
                            return (
                              <div key={key} className={`flex items-center gap-1.5 p-2 rounded ${ok ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-400'}`}>
                                <svg className={`w-4 h-4 ${ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ok ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                                </svg>
                                <span className="font-medium text-[var(--rv-ink)]">{label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </details>

                    {/* Parseability & Readability */}
                    <details className="card p-4 group">
                      <summary className="flex items-center justify-between cursor-pointer list-none">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          <span className="font-medium text-[var(--rv-ink)]">Parseability & Readability</span>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${getScoreColor(atsScore.breakdown.parseability_readability.score) === 'green' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : getScoreColor(atsScore.breakdown.parseability_readability.score) === 'amber' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                            {atsScore.breakdown.parseability_readability.score}/100
                          </span>
                        </div>
                        <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="mt-3 space-y-2 text-sm">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Word Count <span className="text-[10px] text-[var(--rv-ink-muted)] font-normal ml-1">(Ideal: 400–800)</span></p>
                            <p className="font-medium text-[var(--rv-ink)]">{atsScore.breakdown.parseability_readability.wordCount}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Bullet Points</p>
                            <p className="font-medium text-[var(--rv-ink)]">{atsScore.breakdown.parseability_readability.bulletCount}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Bullets w/ Metrics</p>
                            <p className="font-medium text-[var(--rv-ink)]">{atsScore.breakdown.parseability_readability.bulletsWithMetrics}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Avg Bullet Length</p>
                            <p className="font-medium text-[var(--rv-ink)]">{Math.round(atsScore.breakdown.parseability_readability.avgBulletLength)} words</p>
                          </div>
                        </div>
                        <p className="text-xs text-[var(--rv-ink-muted)]">
                          {atsScore.breakdown.parseability_readability.hasGarbledText 
                            ? '⚠ Possible text extraction issues detected' 
                            : '✓ Text extracts cleanly from PDF'}
                        </p>
                      </div>
                    </details>

                    {/* Impact & Language Quality */}
                    <details className="card p-4 group">
                      <summary className="flex items-center justify-between cursor-pointer list-none">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                          <span className="font-medium text-[var(--rv-ink)]">Impact & Language Quality</span>
                          <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${getScoreColor(atsScore.breakdown.impact_language_quality.score) === 'green' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : getScoreColor(atsScore.breakdown.impact_language_quality.score) === 'amber' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                            {atsScore.breakdown.impact_language_quality.score}/100
                          </span>
                        </div>
                        <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </summary>
                      <div className="mt-3 space-y-2 text-sm">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Quantified Bullets</p>
                            <p className="font-medium text-[var(--rv-ink)]">{atsScore.breakdown.impact_language_quality.quantifiedBullets} / {atsScore.breakdown.impact_language_quality.totalBullets}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Strong Action Verbs</p>
                            <p className="font-medium text-[var(--rv-ink)]">{atsScore.breakdown.impact_language_quality.strongActionVerbs}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Clichés Found</p>
                            <p className="font-medium text-red-600 dark:text-red-400">{atsScore.breakdown.impact_language_quality.clicheCount}</p>
                          </div>
                          <div className="p-2 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                            <p className="text-xs text-[var(--rv-ink-muted)]">Passive Phrases</p>
                            <p className="font-medium text-red-600 dark:text-red-400">{atsScore.breakdown.impact_language_quality.passivePhraseCount}</p>
                          </div>
                        </div>
                        {atsScore.breakdown.impact_language_quality.repeatedVerbCount > 0 && (
                          <p className="text-xs text-amber-600 dark:text-amber-400">
                            ⚠ {atsScore.breakdown.impact_language_quality.repeatedVerbCount} repeated opening verb(s) — vary your action verbs
                          </p>
                        )}
                      </div>
                    </details>

                    {/* Date Chronology Issues */}
                    {((atsScore.breakdown.date_issues?.invertedRanges?.length ?? 0) +
                      (atsScore.breakdown.date_issues?.implausibleFutureDates?.length ?? 0) +
                      (atsScore.breakdown.date_issues?.missingDates?.length ?? 0)) > 0 && (
                      <details className="card p-4 group border-[var(--rv-border)] dark:border-red-500/30">
                        <summary className="flex items-center justify-between cursor-pointer list-none">
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <span className="font-medium text-red-600 dark:text-red-400">Date Issues Detected</span>
                          </div>
                          <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </summary>
                        <div className="mt-3 space-y-3 text-sm">
                          {atsScore.breakdown.date_issues!.invertedRanges.length > 0 && (
                            <div className="p-3 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)] border border-[var(--rv-border)] dark:border-red-500/20">
                              <p className="font-medium text-red-600 dark:text-red-400 mb-2">Inverted Date Ranges (start after end):</p>
                              <ul className="space-y-1">
                                {atsScore.breakdown.date_issues!.invertedRanges.slice(0, 5).map((issue, i) => (
                                  <li key={i} className="text-[var(--rv-ink-muted)] font-mono text-xs bg-white/10 dark:bg-[var(--rv-card-elevated)]/50 p-1.5 rounded border border-current/20">
                                    {stripTablePipes(issue.contextLine)}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {atsScore.breakdown.date_issues!.implausibleFutureDates.length > 0 && (
                            <div className="p-3 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)] border border-[var(--rv-border)] dark:border-amber-500/20">
                              <p className="font-medium text-amber-600 dark:text-amber-400 mb-2">Implausible Future Dates:</p>
                              <ul className="space-y-1">
                                {atsScore.breakdown.date_issues!.implausibleFutureDates.slice(0, 5).map((issue, i) => (
                                  <li key={i} className="text-[var(--rv-ink-muted)] font-mono text-xs bg-white/10 dark:bg-[var(--rv-card-elevated)]/50 p-1.5 rounded border border-current/20">
                                    {stripTablePipes(issue.contextLine)}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {atsScore.breakdown.date_issues!.missingDates.length > 0 && (
                            <div className="p-3 rounded bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)] border border-[var(--rv-border)]">
                              <p className="font-medium text-[var(--rv-ink-muted)] mb-2">Missing Dates:</p>
                              <p className="text-xs text-[var(--rv-ink-muted)] mb-2">ATS parsers need start & end dates (e.g., Jan 2025 – Jan 2026) instead of durations like "1 YEAR".</p>
                              <ul className="space-y-1">
                                {atsScore.breakdown.date_issues!.missingDates.slice(0, 5).map((issue, i) => (
                                  <li key={i} className="text-[var(--rv-ink-muted)] font-mono text-xs bg-white/10 dark:bg-[var(--rv-card-elevated)]/50 p-1.5 rounded border border-current/20">
                                    {stripTablePipes(issue.contextLine)}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      </details>
                    )}

                    {/* Recommendations */}
                    {atsScore.recommendations.length > 0 && (
                      <details className="card p-4 group">
                        <summary className="flex items-center justify-between cursor-pointer list-none">
                          <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.734-.988-2.386l-.548-.547z" />
                            </svg>
                            <span className="font-medium text-[var(--rv-ink)]">Recommendations</span>
                          </div>
                          <svg className="w-5 h-5 text-[var(--rv-ink-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                          </svg>
                        </summary>
                        <div className="mt-3 space-y-2">
                          {atsScore.recommendations.map((rec, i) => (
                            <p key={i} className="text-sm text-[var(--rv-ink-secondary)] p-3 rounded border border-[var(--rv-border)] bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
                              {rec}
                            </p>
                          ))}
                        </div>
                      </details>
                    )}
                  </>
                )}
              </div>
            )}

            <ATSXRay
              ref={atsXRayRef}
              text={resumeText}
              pageData={pageData}
              onTextChange={handleResumeTextChange}
            />
          </div>
        );
      case 'keywords':
        return (
          <div className="space-y-6">
            <KeywordMatcher
              resumeText={resumeText}
              jdText={effectiveJdText}
              matchedKeywords={matchedKeywords}
              missingKeywords={missingKeywords}
              isProcessing={isKeywordProcessing}
              onHighlightKeyword={handleHighlightKeyword}
            />

            {/* Feature 2: JD Metadata Badge */}
            {effectiveJdText && (jdMetadata.role || jdMetadata.company || jdMetadata.jobId) && (
              <div className="p-3 bg-brand/5 border border-brand/20 rounded-lg" role="region" aria-label="Detected job target">
                {isEditingMetadata ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <label htmlFor="metadata-role" className="label text-sm">Role</label>
                      <input
                        id="metadata-role"
                        type="text"
                        value={editedMetadata.role || ''}
                        onChange={(e) => setEditedMetadata(prev => ({ ...prev, role: e.target.value || null }))}
                        className="input text-sm"
                        placeholder="e.g., Software Engineer"
                        aria-label="Edit detected role"
                      />
                      <label htmlFor="metadata-company" className="label text-sm">Company</label>
                      <input
                        id="metadata-company"
                        type="text"
                        value={editedMetadata.company || ''}
                        onChange={(e) => setEditedMetadata(prev => ({ ...prev, company: e.target.value || null }))}
                        className="input text-sm"
                        placeholder="e.g., Razorpay"
                        aria-label="Edit detected company"
                      />
                      <label htmlFor="metadata-jobId" className="label text-sm">Job ID</label>
                      <input
                        id="metadata-jobId"
                        type="text"
                        value={editedMetadata.jobId || ''}
                        onChange={(e) => setEditedMetadata(prev => ({ ...prev, jobId: e.target.value || null }))}
                        className="input text-sm"
                        placeholder="e.g., REQ-12345"
                        aria-label="Edit detected job ID"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleSaveMetadata} className="btn-primary text-sm">
                        Save
                      </button>
                      <button onClick={handleCancelMetadataEdit} className="btn-secondary text-sm">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <svg className="w-5 h-5 text-brand flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      <span className="font-medium text-[var(--rv-ink)]">
                        {getJDMetadataDisplay(jdMetadata)}
                      </span>
                    </div>
                    <button
                      onClick={handleEditMetadata}
                      className="btn-secondary text-sm whitespace-nowrap"
                      aria-label="Edit detected role and company"
                    >
                      Edit
                    </button>
                  </div>
                )}
              </div>
            )}

            {!effectiveJdText && !jdText.trim() && (
              <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/35 border border-[var(--rv-border)]" role="region" aria-label="Add Job Description for keyword matching">
                <h4 className="font-medium text-blue-900 dark:text-blue-400 mb-3">No Job Description provided</h4>
                <p className="text-blue-800 dark:text-blue-500 text-sm mb-4">Paste a job description below to see keyword matches, missing keywords, and match scores.</p>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="jd-input-keywords" className="label">Paste Job Description</label>
                    <textarea
                      id="jd-input-keywords"
                      value={jdInputForKeywords}
                      onChange={(e) => setJdInputForKeywords(e.target.value)}
                      rows={6}
                      className="textarea"
                      placeholder="Paste the job description here to analyze keyword matches..."
                      aria-describedby="jd-keywords-hint"
                    />
                    <p id="jd-keywords-hint" className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                      Keywords will be extracted and matched against your resume automatically.
                    </p>
                  </div>
                  <button
                    onClick={processKeywords}
                    disabled={!jdInputForKeywords.trim()}
                    className="btn-primary"
                  >
                    <span>Match Keywords</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      case 'phrases':
        return (
          <SlopDetector text={resumeText} />
        );
      case 'extra':
        return (
          <div className="space-y-6">
            {/* Job Fit Check Accordion */}
            <div className="border border-[var(--rv-border)] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowJobFit(!showJobFit)}
                className="accordion-trigger w-full"
                aria-expanded={showJobFit}
                aria-controls="job-fit-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--rv-ink-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  Job Fit Check (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-[var(--rv-ink-muted)] transition-transform ${showJobFit ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div
                id="job-fit-content"
                className={`accordion-content ${showJobFit ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`}
                role="region"
                aria-label="Job fit analysis"
              >
                <div className="p-6 space-y-4">
                  <p className="text-[var(--rv-ink-muted)] text-sm">Check how well your experience, location, and notice period match this job.</p>

                  {isJobFitProcessing ? (
                    <div className="text-center py-8" role="status">
                      <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
                      <p className="mt-2 text-[var(--rv-ink-muted)]">Analyzing job fit...</p>
                    </div>
                  ) : jobFitItems.length > 0 ? (
                    <div className="space-y-4">
                      {jobFitItems.map((item, index) => (
                        <div key={index} className="p-4 border rounded-lg card-hover" style={{ backgroundColor: 'var(--rv-card)' }}>
                          <div className="flex items-start gap-3">
                            <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                              item.status === 'good' ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' :
                              item.status === 'close' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' :
                              'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                            }`}>
                              {item.status === 'good' && (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                              {item.status === 'close' && (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                              )}
                              {item.status === 'mismatch' && (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-[var(--rv-ink)]">{item.label}</h4>
                              <div className="mt-2 space-y-1 text-sm">
                                <div className="flex items-center gap-2 text-[var(--rv-ink-muted)]">
                                  <span className="font-medium text-[var(--rv-ink)] w-28 shrink-0">Job asks for:</span>
                                  <span>{item.jobAsks || 'Not specified'}</span>
                                </div>
                                <div className="flex items-center gap-2 text-[var(--rv-ink-muted)]">
                                  <span className="font-medium text-[var(--rv-ink)] w-28 shrink-0">Your profile:</span>
                                  <span>{item.yourProfile || 'Not mentioned'}</span>
                                </div>
                              </div>
                              <p className="mt-2 text-sm text-[var(--rv-ink-muted)]">
                                <span className={`font-medium ${
                                  item.status === 'good' ? 'text-emerald-700 dark:text-emerald-400' :
                                  item.status === 'close' ? 'text-amber-700 dark:text-amber-400' :
                                  'text-red-700 dark:text-red-400'
                                }`}>
                                  {item.status === 'good' ? 'Good Fit' : item.status === 'close' ? 'Close / Negotiable' : 'High Mismatch'}
                                </span>
                                <span className="ml-2">{item.explanation}</span>
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[var(--rv-ink-muted)] text-center py-4">Enter a job description and upload your resume to see job fit analysis.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Profile Consistency Check Accordion */}
            <div className="border border-[var(--rv-border)] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowConsistency(!showConsistency)}
                className="accordion-trigger w-full"
                aria-expanded={showConsistency}
                aria-controls="consistency-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--rv-ink-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Profile Consistency Check (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-[var(--rv-ink-muted)] transition-transform ${showConsistency ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div
                id="consistency-content"
                className={`accordion-content ${showConsistency ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`}
                role="region"
                aria-label="Profile consistency check"
              >
                <div className="p-6">
                  <ConsistencyCheck resumeText={resumeText} />
                </div>
              </div>
            </div>

            {/* Knockout Quiz Accordion - renders ONLY here in Tab 4 */}
            <div className="border border-[var(--rv-border)] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowKnockoutQuiz(!showKnockoutQuiz)}
                className="accordion-trigger w-full"
                aria-expanded={showKnockoutQuiz}
                aria-controls="knockout-quiz-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-[var(--rv-ink-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  Knockout Quiz — 5 Filter Questions (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-[var(--rv-ink-muted)] transition-transform ${showKnockoutQuiz ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              <div
                id="knockout-quiz-content"
                className={`accordion-content ${showKnockoutQuiz ? 'max-h-[1000px] opacity-100' : 'max-h-0 opacity-0'}`}
                role="region"
                aria-label="Knockout quiz filter questions"
              >
                <div className="p-6">
                  <KnockoutQuiz />
                </div>
              </div>
            </div>
          </div>
        );
      case 'ai-tailor':
        return (
          <div id="checkout" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left card: Free Export & AI Prompt */}
              <section className="card p-6" aria-labelledby="free-export-heading">
                <h2 id="free-export-heading" className="text-xl font-semibold text-[var(--rv-ink)] mb-4">Free Export &amp; AI Prompt</h2>
                
                <p className="text-[var(--rv-ink-muted)] text-sm mb-6">
                  Copy this prompt and paste it into ChatGPT, Gemini, or Claude to get tailored resume bullets for free. No payment needed.
                </p>

                {/* Experience Level - shows as pill from Step 2 with Change toggle */}
                <div className="space-y-3 p-4 bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)] rounded-lg">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-[var(--rv-ink)]">Experience Level</h4>
                    <button
                      type="button"
                      onClick={() => {
                        // Scroll to Step 2 to change experience level
                        document.getElementById('jd-input')?.scrollIntoView({ behavior: 'smooth' });
                        document.getElementById('jd-input')?.focus();
                      }}
                      className="btn-secondary text-sm px-3 py-1.5 min-h-[36px]"
                    >
                      Change
                    </button>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[var(--rv-card)] dark:bg-[var(--rv-card-elevated)] border border-[var(--rv-border)] rounded-full">
                    <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span className="font-medium text-[var(--rv-ink)] capitalize">
                      {experienceLevel === 'fresher' ? 'Fresher (0 years)' : experienceLevel === 'junior' ? 'Junior (0–2 years)' : 'Senior (3+ years)'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--rv-ink-muted)]">
                    {experienceLevel === 'fresher' ? 'Focus on academic projects, internships, coursework, and learning potential' :
                      experienceLevel === 'junior' ? 'Focus on early career contributions, specific skills, and growth trajectory' :
                      'Focus on leadership, architecture, business impact, and mentorship'}
                  </p>
                </div>

                <button
                  onClick={handleGeneratePrompt}
                  disabled={!resumeText.trim()}
                  className="btn-primary w-full"
                >
                  <span>Generate Free AI Prompt</span>
                </button>

                {/* Inline optional JD textarea — tailor prompt without leaving the card */}
                <div className="mt-4 border-t border-[var(--rv-border)] pt-4">
                  <label htmlFor="inline-jd" className="label block mb-2 text-sm">
                    Optional: Paste a Job Description here to tailor your prompt for a specific role
                  </label>
                  <textarea
                    id="inline-jd"
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    placeholder="Paste job description here..."
                    rows={3}
                    className="textarea text-sm"
                  />
                  <p className="mt-1 text-xs text-[var(--rv-ink-muted)]">
                    Leave blank to generate a general "fix resume flaws" prompt instead.
                  </p>
                </div>

                {generatedPrompt && (
                  <div className="space-y-3 border-t border-[var(--rv-border)] pt-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-[var(--rv-ink)]">Generated Prompt</h4>
                      <button
                        onClick={handleCopyPrompt}
                        disabled={promptCopied}
                        className="btn-secondary text-sm px-3 py-1.5"
                      >
                        {promptCopied ? '✓ Copied!' : 'Copy to Clipboard'}
                      </button>
                    </div>
                    <textarea
                      value={generatedPrompt}
                      readOnly
                      className="textarea font-mono text-sm min-h-[200px]"
                      aria-label="Generated prompt — copy to use with your AI tool"
                    />
                    <p className="text-xs text-[var(--rv-ink-muted)]">
                      Paste this into your preferred AI tool (ChatGPT, Claude, Gemini) to get tailored resume bullets.
                    </p>
                  </div>
                )}

                {!generatedPrompt && !resumeText.trim() && (
                  <p className="text-[var(--rv-ink-muted)] text-center py-4">Upload a resume to enable prompt generation.</p>
                )}

                <div className="border-t border-[var(--rv-border)] pt-4 mt-6">
                  <h4 className="font-medium text-[var(--rv-ink)] mb-3">Download ATS-Optimized Resume</h4>
                  {exportResumeData ? (
                    <ExportBox resumeData={exportResumeData} role={exportRole} />
                  ) : (
                    <div className="p-4 bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)] border border-[var(--rv-border)] rounded-lg text-center">
                      <p className="text-[var(--rv-ink-muted)] text-sm">Upload a resume or paste tailored text above to download.</p>
                      <p className="text-xs text-[var(--rv-ink-muted)] mt-1">The export will use your actual resume content (or AI-tailored text if provided).</p>
                    </div>
                  )}
                </div>
              </section>

              {/* Right card: AI Tailor Pack — 7 Resumes for ₹49 */}
              <section className="card p-6 border-brand/20 bg-brand/5 lg:sticky lg:top-24" aria-labelledby="ai-tailor-heading">
                <h2 id="ai-tailor-heading" className="text-xl font-semibold text-[var(--rv-ink)] mb-4">AI Tailor Pack — 7 Resumes for ₹49</h2>
                
                <p className="text-[var(--rv-ink-muted)] text-sm mb-6">
                  Get 7 AI-tailored resumes with evidence-based rewrites, humanizer pass, side-by-side diffs, and a complete application pack. One-time payment, no subscription.
                </p>

                <div className="space-y-4">
                  <RazorpayCheckout
                    onSuccess={(pass, credits) => {
                      setIsPaidMode(true);
                    }}
                  />
                </div>

                {/* AITailorUI renders when paid mode is unlocked */}
                {isPaidMode && (
                  <div className="mt-6">
                    <AITailorUI
                      isPaidMode={isPaidMode}
                      resumeText={resumeText}
                      jdText={jdText.trim() || jdInputForKeywords.trim()}
                    />
                  </div>
                )}

                {!isPaidMode && (
                  <div className="mt-6 p-4 bg-[var(--rv-card)] dark:bg-white/10 rounded-lg border border-[var(--rv-border)]">
                    <h4 className="font-medium text-[var(--rv-ink)] mb-2">What you get (7 credits):</h4>
                    <ul className="space-y-1 text-sm text-[var(--rv-ink-muted)]">
                      <li className="flex items-center gap-2"><svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg> Evidence-based rewrite using your actual achievements</li>
                      <li className="flex items-center gap-2"><svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg> Humanizer pass — removes AI tells & clichés</li>
                      <li className="flex items-center gap-2"><svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg> Side-by-side diff to review every change</li>
                      <li className="flex items-center gap-2"><svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg> Complete application pack (resume + cover letter + interview prep)</li>
                      <li className="flex items-center gap-2"><svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7"/></svg> No expiry on credits — use anytime</li>
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();

  // Show the input screen until the user explicitly clicks "Check My Resume Free"
  if (!showResults || !resumeText.trim()) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen">
          {/* Hero Section */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20" aria-labelledby="hero-heading">
            <div className="max-w-3xl mx-auto text-center">
              <span className="hero-badge mb-6">FREE CHECKS RUN 100% IN YOUR BROWSER</span>
              <h1 id="hero-heading" className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                Check your resume for ATS <span className="text-[var(--rv-brand-solid)]">— and see what to fix</span>
              </h1>
              <p className="mt-5 text-body-lg text-[var(--rv-ink-secondary)] max-w-2xl mx-auto leading-relaxed">
                Upload your resume to find missing keywords and formatting issues in seconds — free, private, and no sign-up.
              </p>
            </div>
          </section>

          {/* Input Workspace */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16" aria-labelledby="workspace-heading">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Step 1: Upload Resume */}
              <div className="card-3d p-6 flex flex-col lg:self-stretch">
                <h2 id="workspace-heading" className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Step 1: Upload Resume</h2>
                <PDFExtractor
                  onTextExtracted={handleTextExtracted}
                  onReset={handleResumeReset}
                  initialText={resumeText}
                  initialFileName={resumeFileName}
                  isValidResume={resumeValidation.isValidResume}
                />
              </div>

              {/* Step 2: Job Description (Optional) */}
              <div className="card-3d p-6 flex flex-col lg:self-stretch">
                <h2 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Step 2: Paste Job Description (Optional)</h2>

                <div className="flex flex-1 flex-col">
                  <label htmlFor="jd-input" className="label">Job Description</label>
                  <textarea
                    id="jd-input"
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    rows={6}
                    className="textarea flex-1"
                    placeholder="Paste the job description here to match keywords, readability, and more..."
                    aria-describedby="jd-hint"
                  />
                  <p id="jd-hint" className="mt-1.5 text-xs text-[var(--rv-ink-muted)]">
                    Optional — adds keyword matching and job-fit insights alongside your ATS check.
                  </p>
                </div>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="mt-8 flex flex-col items-center gap-2">
              {submitWarning && (!resumeText.trim() || !resumeValidation.isValidResume) && (
                <div className="w-full max-w-md p-3 bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)] rounded-lg text-[var(--rv-warning)] text-sm" role="alert">
                  {!resumeText.trim()
                    ? 'Please upload your resume (PDF or DOCX) or paste your resume text before checking.'
                    : resumeValidation.warningMessage || 'This document doesn\'t appear to be a valid resume. Please upload a proper resume with Contact Info, Work Experience, Education, and Skills sections.'}
                </div>
              )}
              <HoverFillButton
                type="button"
                onClick={handleCheckResume}
                aria-disabled={!resumeText.trim()}
                className={`px-7 py-3 text-base ${!resumeText.trim() ? 'opacity-60' : ''}`}
              >
                <span>Check My Resume Free</span>
              </HoverFillButton>
              <p className="text-center text-xs text-[var(--rv-ink-muted)]">
                {!resumeText.trim()
                  ? 'Upload or paste your resume to enable the check.'
                  : 'Free · No sign-up · Runs entirely in your browser.'}
              </p>
            </div>
          </section>
        </div>
      </ErrorBoundary>
    );
  }

  // Full workspace with results tabs
  return (
    <ErrorBoundary>
      <div className="min-h-screen">
        <main id="main-content">
          {/* Context Bar (shows when resume is loaded) */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4" aria-label="Resume status">
            {/* Feature 1: Draft Restore Bar */}
            {showDraftBar && (
              <div className="mb-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-[var(--rv-border)] dark:border-amber-500/20" role="status" aria-live="polite">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="font-medium text-amber-900 dark:text-amber-300">Your previous draft was restored from this device</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleDismissDraftBar}
                      className="btn-secondary text-sm"
                      aria-label="Dismiss this notice"
                    >
                      Dismiss
                    </button>
                    <button
                      onClick={handleClearDraft}
                      className="btn-outline text-sm text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/30"
                      aria-label="Clear all saved draft data from this device"
                    >
                      Clear saved data
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl">
              <div className="flex items-center gap-4">
                {resumeValidation.isValidResume ? (
                  <div className="w-2 h-2 bg-green-500 rounded-full" aria-hidden="true" />
                ) : (
                  <div className="w-2 h-2 bg-[#D97706] rounded-full" aria-hidden="true" />
                )}
                <span className="font-medium text-[var(--rv-ink)]">
                  {resumeValidation.isValidResume ? 'Resume loaded' : 'Document loaded — not a valid resume'}
                </span>
                <span className="text-sm text-[var(--rv-ink-muted)]">
                  ({resumeText.trim().split(/\s+/).filter(Boolean).length} words, {pageData.length} page{pageData.length !== 1 ? 's' : ''})
                </span>
                {jdText.trim() && (
                  <>
                    <span className="w-2 h-2 bg-blue-500 rounded-full" aria-hidden="true" />
                    <span className="font-medium text-[var(--rv-ink)]">JD pasted</span>
                  </>
                )}
              </div>
              <button
                onClick={() => {
                  setShowResults(false);
                  setTimeout(() => {
                    document.getElementById('workspace-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 0);
                }}
                className="btn-secondary text-sm whitespace-nowrap"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                Edit Resume or Job Description
              </button>
            </div>
          </section>

          {/* Results Tabs */}
          <section id="results-tabs" ref={tabsRef} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8" aria-labelledby="results-heading">
            <h2 id="results-heading" className="sr-only">Analysis Results</h2>

            {/* Tab Navigation — wraps on mobile, single row on desktop */}
            <nav className="tab-list mb-6 flex flex-wrap gap-1.5 sm:gap-1 lg:flex-nowrap overflow-x-auto no-scrollbar" role="tablist" aria-label="Analysis results">
              <button
                role="tab"
                aria-selected={activeTab === 'readability'}
                aria-controls="panel-readability"
                id="tab-readability"
                className={`tab ${activeTab === 'readability' ? 'tab-active' : 'tab-inactive'} flex-none whitespace-nowrap px-3 sm:px-4 lg:flex-1`}
                onClick={() => setActiveTab('readability')}
              >
                ATS Readability
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'keywords'}
                aria-controls="panel-keywords"
                id="tab-keywords"
                className={`tab ${activeTab === 'keywords' ? 'tab-active' : 'tab-inactive'} flex-none whitespace-nowrap px-3 sm:px-4 lg:flex-1`}
                onClick={() => setActiveTab('keywords')}
              >
                Keywords &amp; Match
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'phrases'}
                aria-controls="panel-phrases"
                id="tab-phrases"
                className={`tab ${activeTab === 'phrases' ? 'tab-active' : 'tab-inactive'} flex-none whitespace-nowrap px-3 sm:px-4 lg:flex-1`}
                onClick={() => setActiveTab('phrases')}
              >
                Weak &amp; Robotic Phrases
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'extra'}
                aria-controls="panel-extra"
                id="tab-extra"
                className={`tab ${activeTab === 'extra' ? 'tab-active' : 'tab-inactive'} flex-none whitespace-nowrap px-3 sm:px-4 lg:flex-1`}
                onClick={() => setActiveTab('extra')}
              >
                Extra Checks
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'ai-tailor'}
                aria-controls="panel-ai-tailor"
                id="tab-ai-tailor"
                className={`tab ${activeTab === 'ai-tailor' ? 'tab-active' : 'tab-inactive'} flex-none whitespace-nowrap px-3 sm:px-4 lg:flex-1`}
                onClick={() => setActiveTab('ai-tailor')}
              >
                Export &amp; AI Tailor (₹49)
              </button>
            </nav>

            {/* Tab Panters */}
            <div role="tabpanel" id="panel-readability" aria-labelledby="tab-readability" hidden={activeTab !== 'readability'}>
              {activeTab === 'readability' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-keywords" aria-labelledby="tab-keywords" hidden={activeTab !== 'keywords'}>
              {activeTab === 'keywords' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-phrases" aria-labelledby="tab-phrases" hidden={activeTab !== 'phrases'}>
              {activeTab === 'phrases' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-extra" aria-labelledby="tab-extra" hidden={activeTab !== 'extra'}>
              {activeTab === 'extra' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-ai-tailor" aria-labelledby="tab-ai-tailor" hidden={activeTab !== 'ai-tailor'}>
              {activeTab === 'ai-tailor' && renderTabContent()}
            </div>
          </section>
        </main>

        {/* Smooth scroll for navbar CTA and checkout links */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Handle all checkout links (navbar CTA uses /#checkout, internal links use #checkout)
              document.querySelectorAll('a[href="/#checkout"], a[href="#checkout"]').forEach(link => {
                link.addEventListener('click', (e) => {
                  e.preventDefault();
                  const target = document.getElementById('checkout');
                  if (target) {
                    // Activate the AI Tailor tab
                    const tab = document.getElementById('tab-ai-tailor');
                    if (tab && tab.getAttribute('aria-selected') !== 'true') {
                      tab.click();
                    }
                    target.scrollIntoView({ behavior: 'smooth' });
                  }
                });
              });
              
              // On mount, if URL hash is #checkout, activate the AI Tailor tab
              if (window.location.hash === '#checkout') {
                const tab = document.getElementById('tab-ai-tailor');
                const target = document.getElementById('checkout');
                if (tab && tab.getAttribute('aria-selected') !== 'true') {
                  tab.click();
                }
                target?.scrollIntoView({ behavior: 'smooth' });
              }
            `
          }}
        />
      </div>
    </ErrorBoundary>
  );
}
