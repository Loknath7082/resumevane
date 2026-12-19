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
import { extractKeywords } from '../lib/algorithms/tfidf';
import { findMatches } from '../lib/algorithms/ahoCorasick';
import { detectSlop } from '../lib/algorithms/slopRules';
import { validateResume } from '../lib/analysis/resumeValidator';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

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
  const [pageData, setPageData] = useState<PageData[]>([]);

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
  const [experienceLevel, setExperienceLevel] = useState<'fresher' | 'junior' | 'senior'>('junior');
  const [promptCopied, setPromptCopied] = useState(false);

  // Export state
  const [exportRole, setExportRole] = useState('Software Engineer');
  const [aiOutput, setAiOutput] = useState('');

  // UI state
  const [activeTab, setActiveTab] = useState<ResultTab>('readability');
  const [showJobFit, setShowJobFit] = useState(false);
  const [showConsistency, setShowConsistency] = useState(false);
  const [showKnockoutQuiz, setShowKnockoutQuiz] = useState(false);
  const [jobFitItems, setJobFitItems] = useState<JobFitItem[]>([]);
  const [isJobFitProcessing, setIsJobFitProcessing] = useState(false);
  const [isPaidMode, setIsPaidMode] = useState(false);

  // Refs for scrolling to highlights
  const atsXRayRef = useRef<ATSXRayRef>(null);
  const lastHighlightedKeyword = useRef<string | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  // Handle PDF text extraction - DO NOT auto-switch tabs or scroll away
  const handleTextExtracted = useCallback((text: string, pages: PageData[]) => {
    setResumeText(text);
    setPageData(pages);
    // Stay on input screen - show "Resume loaded" badge in context bar
    // User optionally pastes JD in Step 2 and clicks "Check My Resume Free"
  }, []);

  // Handle resume text changes (from ATSXRay or paste)
  const handleResumeTextChange = useCallback((text: string) => {
    setResumeText(text);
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

  // Generate smart prompt
  const handleGeneratePrompt = useCallback(() => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();
    if (!resumeText.trim() || !effectiveJdText) return;

    const prompt = `Experience Level: ${experienceLevel}\n\nResume:\n${resumeText}\n\nJob Description:\n${effectiveJdText}\n\nMatched Keywords: ${matchedKeywords.map(m => m.keyword).join(', ')}\nMissing Keywords: ${missingKeywords.join(', ')}\nBuzzword & Cliché Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}`;
    setGeneratedPrompt(prompt);
    setPromptCopied(false);
  }, [resumeText, jdText, jdInputForKeywords, matchedKeywords, missingKeywords, slopSignals, experienceLevel]);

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

  // Run effects
  useEffect(() => {
    processKeywords();
  }, [processKeywords]);

  useEffect(() => {
    runSlopDetection();
  }, [runSlopDetection]);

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

  const renderTabContent = () => {
    const effectiveJdText = jdText.trim() || jdInputForKeywords.trim();
    const resumeValidation = useMemo(() => validateResume(resumeText), [resumeText]);

    switch (activeTab) {
      case 'readability':
        return (
          <div className="space-y-6">
            {/* Resume Completeness Checklist */}
            <div className="card p-4" aria-live="polite" aria-label="Resume completeness check">
              <h3 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Resume Completeness Checklist
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className={`flex items-center gap-2 p-3 rounded-lg ${resumeValidation.hasContactInfo ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                  <svg className={`w-5 h-5 flex-shrink-0 ${resumeValidation.hasContactInfo ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={resumeValidation.hasContactInfo ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                  </svg>
                  <span>Contact Info (email/phone)</span>
                </div>
                <div className={`flex items-center gap-2 p-3 rounded-lg ${resumeValidation.hasExperience ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                  <svg className={`w-5 h-5 flex-shrink-0 ${resumeValidation.hasExperience ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={resumeValidation.hasExperience ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                  </svg>
                  <span>Experience / Work / Projects</span>
                </div>
                <div className={`flex items-center gap-2 p-3 rounded-lg ${resumeValidation.hasEducation ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                  <svg className={`w-5 h-5 flex-shrink-0 ${resumeValidation.hasEducation ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={resumeValidation.hasEducation ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                  </svg>
                  <span>Education</span>
                </div>
                <div className={`flex items-center gap-2 p-3 rounded-lg ${resumeValidation.hasSkills ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                  <svg className={`w-5 h-5 flex-shrink-0 ${resumeValidation.hasSkills ? 'text-green-600' : 'text-red-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={resumeValidation.hasSkills ? "M5 13l4 4L19 7" : "M6 18L18 6M6 6l12 12"} />
                  </svg>
                  <span>Skills</span>
                </div>
              </div>
              {!resumeValidation.isValidResume && resumeText.trim() && (
                <div className="mt-4 p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg" role="alert">
                  <p className="font-medium">⚠ {resumeValidation.warningMessage}</p>
                  <p className="text-sm mt-1">Upload a proper resume with at least 2 of these sections for accurate ATS analysis.</p>
                </div>
              )}
            </div>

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

            {!effectiveJdText && !jdText.trim() && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg" role="region" aria-label="Add Job Description for keyword matching">
                <h4 className="font-medium text-blue-900 mb-3">No Job Description provided</h4>
                <p className="text-blue-800 text-sm mb-4">Paste a job description below to see keyword matches, missing keywords, and match scores.</p>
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
                    <p id="jd-keywords-hint" className="text-xs text-blue-700 mt-1">
                      Keywords will be extracted and matched against your resume automatically.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (jdInputForKeywords.trim()) {
                        // The useEffect will pick up the change and process keywords
                      }
                    }}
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
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowJobFit(!showJobFit)}
                className="accordion-trigger w-full"
                aria-expanded={showJobFit}
                aria-controls="job-fit-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  Job Fit Check (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-gray-500 transition-transform ${showJobFit ? 'rotate-180' : ''}`}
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
                  <p className="text-gray-600 text-sm">Check how well your experience, location, and notice period match this job.</p>

                  {isJobFitProcessing ? (
                    <div className="text-center py-8" role="status">
                      <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
                      <p className="mt-2 text-gray-600">Analyzing job fit...</p>
                    </div>
                  ) : jobFitItems.length > 0 ? (
                    <div className="space-y-4">
                      {jobFitItems.map((item, index) => (
                        <div key={index} className="p-4 border rounded-lg bg-white card-hover">
                          <div className="flex items-start gap-3">
                            <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                              item.status === 'good' ? 'bg-green-100 text-green-600' :
                              item.status === 'close' ? 'bg-amber-100 text-amber-600' :
                              'bg-red-100 text-red-600'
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
                              <h4 className="font-medium text-gray-900">{item.label}</h4>
                              <div className="mt-2 space-y-1 text-sm">
                                <div className="flex items-center gap-2 text-gray-600">
                                  <span className="font-medium text-gray-900 w-28 shrink-0">Job asks for:</span>
                                  <span>{item.jobAsks || 'Not specified'}</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-600">
                                  <span className="font-medium text-gray-900 w-28 shrink-0">Your profile:</span>
                                  <span>{item.yourProfile || 'Not mentioned'}</span>
                                </div>
                              </div>
                              <p className="mt-2 text-sm text-gray-600">
                                <span className={`font-medium ${
                                  item.status === 'good' ? 'text-green-700' :
                                  item.status === 'close' ? 'text-amber-700' :
                                  'text-red-700'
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
                    <p className="text-gray-500 text-center py-4">Enter a job description and upload your resume to see job fit analysis.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Profile Consistency Check Accordion */}
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowConsistency(!showConsistency)}
                className="accordion-trigger w-full"
                aria-expanded={showConsistency}
                aria-controls="consistency-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Profile Consistency Check (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-gray-500 transition-transform ${showConsistency ? 'rotate-180' : ''}`}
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
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowKnockoutQuiz(!showKnockoutQuiz)}
                className="accordion-trigger w-full"
                aria-expanded={showKnockoutQuiz}
                aria-controls="knockout-quiz-content"
              >
                <span className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  Knockout Quiz — 5 Filter Questions (Optional)
                </span>
                <svg
                  className={`w-5 h-5 text-gray-500 transition-transform ${showKnockoutQuiz ? 'rotate-180' : ''}`}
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
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left card: Free Export & AI Prompt */}
              <section className="card p-6" aria-labelledby="free-export-heading">
                <h2 id="free-export-heading" className="text-xl font-semibold text-gray-900 mb-4">Free Export &amp; AI Prompt</h2>
                
                <p className="text-gray-600 text-sm mb-6">
                  Copy this prompt and paste it into ChatGPT, Gemini, or Claude to get tailored resume bullets for free. No payment needed.
                </p>

                {/* Experience Level - shows as pill from Step 2 with Change toggle */}
                <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-gray-900">Experience Level</h4>
                    <button
                      type="button"
                      onClick={() => {
                        // Scroll to Step 2 to change experience level
                        document.getElementById('jd-input')?.scrollIntoView({ behavior: 'smooth' });
                        document.getElementById('jd-input')?.focus();
                      }}
                      className="btn-secondary text-sm px-3 py-1.5"
                    >
                      Change
                    </button>
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 rounded-full">
                    <svg className="w-4 h-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    <span className="font-medium text-gray-900 capitalize">
                      {experienceLevel === 'fresher' ? 'Fresher (0 years)' : experienceLevel === 'junior' ? 'Junior (0–2 years)' : 'Senior (3+ years)'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    {experienceLevel === 'fresher' ? 'Focus on academic projects, internships, coursework, and learning potential' :
                      experienceLevel === 'junior' ? 'Focus on early career contributions, specific skills, and growth trajectory' :
                      'Focus on leadership, architecture, business impact, and mentorship'}
                  </p>
                </div>

                <button
                  onClick={handleGeneratePrompt}
                  disabled={!resumeText.trim() || !effectiveJdText}
                  className="btn-primary w-full"
                >
                  <span>Generate Free AI Prompt</span>
                </button>

                {generatedPrompt && (
                  <div className="space-y-3 border-t border-gray-200 pt-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-gray-900">Generated Prompt</h4>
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
                    <p className="text-xs text-gray-500">
                      Paste this into your preferred AI tool (ChatGPT, Claude, Gemini) to get tailored resume bullets.
                    </p>
                  </div>
                )}

                {!generatedPrompt && (!resumeText.trim() || !effectiveJdText) && (
                  <p className="text-gray-500 text-center py-4">Upload resume and enter job description to enable prompt generation.</p>
                )}

                <div className="border-t border-gray-200 pt-4 mt-6">
                  <h4 className="font-medium text-gray-900 mb-3">Download ATS-Optimized Resume</h4>
                  {exportResumeData ? (
                    <ExportBox resumeData={exportResumeData} role={exportRole} />
                  ) : (
                    <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg text-center">
                      <p className="text-gray-600 text-sm">Upload a resume or paste tailored text above to download.</p>
                      <p className="text-xs text-gray-500 mt-1">The export will use your actual resume content (or AI-tailored text if provided).</p>
                    </div>
                  )}
                </div>
              </section>

              {/* Right card: AI Tailor Pack — 7 Resumes for ₹49 */}
              <section className="card p-6 border-brand/20 bg-brand/5" aria-labelledby="ai-tailor-heading">
                <h2 id="ai-tailor-heading" className="text-xl font-semibold text-gray-900 mb-4">AI Tailor Pack — 7 Resumes for ₹49</h2>
                
                <p className="text-gray-600 text-sm mb-6">
                  Get 7 AI-tailored resumes with evidence-based rewrites, humanizer pass, side-by-side diffs, and a complete application pack. One-time payment, no subscription.
                </p>

                <div className="space-y-4">
                  <RazorpayCheckout onSuccess={(pass, credits) => {
                    setIsPaidMode(true);
                  }} />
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
                  <div className="mt-6 p-4 bg-white/50 rounded-lg border border-gray-200">
                    <h4 className="font-medium text-gray-900 mb-2">What you get (7 credits):</h4>
                    <ul className="space-y-1 text-sm text-gray-600">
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

  if (!resumeText) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-gray-50">
          {/* Hero Section */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24" aria-labelledby="hero-heading">
            <div className="max-w-3xl mx-auto text-center">
              <h1 id="hero-heading" className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
                Check your resume for ATS — and see what to fix
              </h1>
              <p className="mt-4 text-body-lg text-gray-600 max-w-2xl mx-auto">
                Upload your resume to find missing keywords and formatting issues in seconds — free, private, and no sign-up. Want AI to rewrite it for a job? Get 7 tailored resumes for ₹49.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <span className="hero-badge">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  100% private (stays on your device)
                </span>
                <span className="hero-badge">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  No sign-up needed
                </span>
                <span className="hero-badge">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Free ATS check (PDF &amp; DOCX)
                </span>
              </div>
            </div>
          </section>

          {/* Input Workspace */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16" aria-labelledby="workspace-heading">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upload Resume */}
              <div className="section card-hover">
                <h2 id="workspace-heading" className="text-lg font-semibold text-gray-900 mb-4">Step 1: Upload Resume</h2>
                <PDFExtractor onTextExtracted={handleTextExtracted} />
              </div>

              {/* Job Description + Actions */}
              <div className="section card-hover">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Step 2: Paste Job Description &amp; Check</h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="jd-input" className="label">Paste Job Description</label>
                    <textarea
                      id="jd-input"
                      value={jdText}
                      onChange={(e) => setJdText(e.target.value)}
                      rows={6}
                      className="textarea"
                      placeholder="Paste the job description here to analyze keyword matches, readability, and more..."
                      aria-describedby="jd-hint"
                    />
                    <p id="jd-hint" className="text-xs text-gray-500 mt-1">
                      Keywords will be extracted and matched against your resume automatically.
                    </p>
                  </div>

                  <div className="space-y-3 p-4 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-gray-900">Experience Level</h4>
                    <div className="space-y-2" role="radiogroup" aria-label="Select experience level">
                      {(['fresher', 'junior', 'senior'] as const).map(level => (
                        <label key={level} className="flex items-center space-x-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-100 transition-colors">
                          <input
                            type="radio"
                            name="experienceLevel"
                            value={level}
                            checked={experienceLevel === level}
                            onChange={() => setExperienceLevel(level)}
                            className="w-4 h-4 text-brand border-gray-300 focus:ring-2 focus:ring-brand focus:ring-offset-2"
                          />
                          <div>
                            <span className="font-medium text-gray-900">
                              {level === 'fresher' ? 'Fresher (0 years)' : level === 'junior' ? 'Junior (0–2 years)' : 'Senior (3+ years)'}
                            </span>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {level === 'fresher' ? 'Focus on academic projects, internships, coursework, and learning potential' :
                                level === 'junior' ? 'Focus on early career contributions, specific skills, and growth trajectory' :
                                'Focus on leadership, architecture, business impact, and mentorship'}
                            </p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      if (resumeText.trim() && jdText.trim()) {
                        document.getElementById('results-tabs')?.scrollIntoView({ behavior: 'smooth' });
                      }
                    }}
                    disabled={!resumeText.trim() || !jdText.trim()}
                    className="btn-primary w-full"
                  >
                    <span>Check My Resume Free</span>
                  </button>

                  {!resumeText.trim() && (
                    <p className="text-xs text-gray-500 text-center">Upload your resume first to enable the check.</p>
                  )}
                  {resumeText.trim() && !jdText.trim() && (
                    <p className="text-xs text-gray-500 text-center">Paste a job description to run the full analysis (optional — ATS Readability works without it).</p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>
      </ErrorBoundary>
    );
  }

  // Full workspace with results tabs
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        <main id="main-content">
          {/* Context Bar (shows when resume is loaded) */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4" aria-label="Resume status">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 bg-white border border-gray-200 rounded-xl">
              <div className="flex items-center gap-4">
                <div className="w-2 h-2 bg-green-500 rounded-full" aria-hidden="true" />
                <span className="font-medium text-gray-900">Resume loaded</span>
                <span className="text-sm text-gray-500">({resumeText.split(' ').length} words, {pageData.length} page{pageData.length !== 1 ? 's' : ''})</span>
                {jdText.trim() && (
                  <>
                    <span className="w-2 h-2 bg-blue-500 rounded-full" aria-hidden="true" />
                    <span className="font-medium text-gray-900">JD pasted</span>
                  </>
                )}
              </div>
              <button
                onClick={() => {
                  document.getElementById('results-tabs')?.scrollIntoView({ behavior: 'smooth' });
                  document.getElementById('jd-input')?.focus();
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

            {/* Tab Navigation */}
            <nav className="tab-list mb-6" role="tablist" aria-label="Analysis results">
              <button
                role="tab"
                aria-selected={activeTab === 'readability'}
                aria-controls="panel-readability"
                id="tab-readability"
                className={`tab ${activeTab === 'readability' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('readability')}
              >
                ATS Readability
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'keywords'}
                aria-controls="panel-keywords"
                id="tab-keywords"
                className={`tab ${activeTab === 'keywords' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('keywords')}
              >
                Keywords &amp; Match
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'phrases'}
                aria-controls="panel-phrases"
                id="tab-phrases"
                className={`tab ${activeTab === 'phrases' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('phrases')}
              >
                Weak &amp; Robotic Phrases
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'extra'}
                aria-controls="panel-extra"
                id="tab-extra"
                className={`tab ${activeTab === 'extra' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('extra')}
              >
                Extra Checks
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'ai-tailor'}
                aria-controls="panel-ai-tailor"
                id="tab-ai-tailor"
                className={`tab ${activeTab === 'ai-tailor' ? 'tab-active' : 'tab-inactive'}`}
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