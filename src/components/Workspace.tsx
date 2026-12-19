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
import { LoadingState, SectionLoadingState } from '@/components/ui/LoadingState';
import { InlineError } from '@/components/ui/ErrorState';
import type { PageData, ExportResumeData, SlopSignal } from '../types';
import { extractKeywords } from '../lib/algorithms/tfidf';
import { findMatches } from '../lib/algorithms/ahoCorasick';
import { detectSlop } from '../lib/algorithms/slopRules';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

interface MatchedKeyword {
  keyword: string;
  count: number;
}

type ResultTab = 'keywords' | 'readability' | 'phrases' | 'prompt' | 'ai-tailor';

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

  // UI state
  const [activeTab, setActiveTab] = useState<ResultTab>('keywords');
  const [showJobFit, setShowJobFit] = useState(false);
  const [showConsistency, setShowConsistency] = useState(false);
  const [jobFitItems, setJobFitItems] = useState<JobFitItem[]>([]);
  const [isJobFitProcessing, setIsJobFitProcessing] = useState(false);

  // Refs for scrolling to highlights
  const atsXRayRef = useRef<ATSXRayRef>(null);
  const lastHighlightedKeyword = useRef<string | null>(null);

  // Handle PDF text extraction
  const handleTextExtracted = useCallback((text: string, pages: PageData[]) => {
    setResumeText(text);
    setPageData(pages);
  }, []);

  // Handle resume text changes (from ATSXRay or paste)
  const handleResumeTextChange = useCallback((text: string) => {
    setResumeText(text);
  }, []);

  // Process keywords when resume or JD changes
  const processKeywords = useCallback(async () => {
    if (!jdText.trim() || !resumeText.trim()) {
      setMatchedKeywords([]);
      setMissingKeywords([]);
      setKeywordError(null);
      return;
    }
    setIsKeywordProcessing(true);
    setKeywordError(null);
    try {
      const keywords = await extractKeywords(jdText, 30);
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
  }, [resumeText, jdText]);

  // Run slop detection when resume text changes
  const runSlopDetection = useCallback(() => {
    const detected = detectSlop(resumeText);
    setSlopSignals(detected);
  }, [resumeText]);

  // Generate smart prompt
  const handleGeneratePrompt = useCallback(() => {
    if (!resumeText.trim() || !jdText.trim()) return;

    const prompt = `Experience Level: ${experienceLevel}\n\nResume:\n${resumeText}\n\nJob Description:\n${jdText}\n\nMatched Keywords: ${matchedKeywords.map(m => m.keyword).join(', ')}\nMissing Keywords: ${missingKeywords.join(', ')}\nSlop Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}`;
    setGeneratedPrompt(prompt);
    setPromptCopied(false);
  }, [resumeText, jdText, matchedKeywords, missingKeywords, slopSignals, experienceLevel]);

  const handleCopyPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  }, [generatedPrompt]);

  // Build export resume data from resume text (simplified parsing)
  const exportResumeData = useMemo((): ExportResumeData => {
    const lines = resumeText.split('\n').map(l => l.trim()).filter(Boolean);
    const name = lines[0] || 'Your Name';
    const contact = lines.slice(1, 3).join(' | ') || 'email@example.com | +91-XXXXXXXXXX';

    return {
      name,
      contact,
      summary: resumeText.substring(0, 500) + (resumeText.length > 500 ? '...' : ''),
      experience: [
        {
          title: 'Software Engineer',
          company: 'Current Company',
          start: '2022',
          end: 'Present',
          bullets: [
            'Developed scalable web applications using React and Node.js',
            'Optimized database queries reducing latency by 40%',
            'Led migration to cloud infrastructure'
          ]
        }
      ],
      education: [
        { degree: 'B.Tech Computer Science', school: 'University', year: '2021' }
      ],
      skills: [...matchedKeywords.map(m => m.keyword), ...missingKeywords].slice(0, 15)
    };
  }, [resumeText, matchedKeywords, missingKeywords]);

  // Run effects
  useEffect(() => {
    processKeywords();
  }, [processKeywords]);

  useEffect(() => {
    runSlopDetection();
  }, [runSlopDetection]);

  // Job Fit Analysis - runs when JD and resume are available
  useEffect(() => {
    if (!jdText.trim() || !resumeText.trim()) {
      setJobFitItems([]);
      return;
    }

    const analyzeJobFit = async () => {
      setIsJobFitProcessing(true);
      try {
        // Simple heuristic analysis based on JD and resume text
        const jdLower = jdText.toLowerCase();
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
  }, [jdText, resumeText]);

  // Highlight keyword in ATS X-Ray textarea
  const handleHighlightKeyword = useCallback((keyword: string) => {
    atsXRayRef.current?.highlightKeyword(keyword);
    lastHighlightedKeyword.current = keyword;
  }, []);

  // Clear highlight when switching tabs or clearing JD
  useEffect(() => {
    if (!jdText.trim() && lastHighlightedKeyword.current) {
      atsXRayRef.current?.clearHighlight();
      lastHighlightedKeyword.current = null;
    }
  }, [jdText, activeTab]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'keywords':
        return (
          <KeywordMatcher
            resumeText={resumeText}
            jdText={jdText}
            matchedKeywords={matchedKeywords}
            missingKeywords={missingKeywords}
            isProcessing={isKeywordProcessing}
            onHighlightKeyword={handleHighlightKeyword}
          />
        );
      case 'readability':
        return (
          <ATSXRay
            ref={atsXRayRef}
            text={resumeText}
            pageData={pageData}
            onTextChange={handleResumeTextChange}
          />
        );
      case 'phrases':
        return (
          <SlopDetector text={resumeText} />
        );
      case 'prompt':
        return (
          <div className="space-y-6">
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
              onClick={handleGeneratePrompt}
              disabled={!resumeText.trim() || !jdText.trim()}
              className="btn-primary w-full"
            >
              <span>Generate AI Prompt</span>
            </button>

            {generatedPrompt && (
              <div className="space-y-3">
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
                  Copy this prompt and paste it into your preferred AI tool (ChatGPT, Claude, etc.) to get tailored resume bullets.
                </p>
              </div>
            )}

            {!generatedPrompt && (!resumeText.trim() || !jdText.trim()) && (
              <p className="text-gray-500 text-center py-4">Upload resume and enter job description to enable prompt generation.</p>
            )}
          </div>
        );
      case 'ai-tailor':
        return (
          <div id="paid-mode" className="space-y-6">
            <div className="text-center py-8">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg mb-4">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span className="font-medium">AI Tailor (Paid Feature)</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Get 7 AI Credits for ₹49</h3>
              <p className="text-gray-600 max-w-md mx-auto mb-6">
                Unlock AI-powered resume tailoring: evidence-based rewrite, humanizer, side-by-side diff, and a complete application pack.
              </p>
              <a
                href="#checkout"
                className="btn-primary inline-block"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('checkout')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <span>Get AI Pack (₹49)</span>
              </a>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (!resumeText) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-gray-50">
          {/* Hero Section */}
          <header className="sticky-header">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
              <div className="flex items-center justify-between h-full">
                <div className="flex items-center gap-3">
                  <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span className="text-xl font-bold text-gray-900">ResumeVane</span>
                </div>
                <nav className="hidden md:flex items-center gap-6">
                  <a href="/pricing" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">Pricing</a>
                  <a href="/about" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">About</a>
                </nav>
                <a href="#paid-mode" className="btn-primary">
                  <span>Get AI Pack (₹49)</span>
                </a>
              </div>
            </div>
          </header>

          <main id="main-content">
            {/* Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24" aria-labelledby="hero-heading">
              <div className="max-w-3xl mx-auto text-center">
                <h1 id="hero-heading" className="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight leading-tight">
                  Check if your resume passes ATS filters
                </h1>
                <p className="mt-4 text-body-lg text-gray-600 max-w-2xl mx-auto">
                  Upload your resume for a free ATS check right in your browser — no sign-up required. Need AI to tailor it for a job? Unlock 7 AI credits for ₹49.
                </p>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                  <span className="hero-badge">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Runs in your browser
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
                    PDF &amp; DOCX supported
                  </span>
                </div>
              </div>
            </section>

            {/* Input Workspace */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16" aria-labelledby="workspace-heading">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Upload Resume */}
                <div className="section">
                  <h2 id="workspace-heading" className="text-lg font-semibold text-gray-900 mb-4">Upload Resume</h2>
                  <PDFExtractor onTextExtracted={handleTextExtracted} />
                </div>

                {/* Job Description + Actions */}
                <div className="section">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">Job Description &amp; Check</h2>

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
                          // Scroll to results tabs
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
                      <p className="text-xs text-gray-500 text-center">Paste a job description to run the full analysis.</p>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Knockout Quiz Sidebar on Mobile */}
            <section className="lg:hidden max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
              <KnockoutQuiz />
            </section>
          </main>
        </div>
      </ErrorBoundary>
    );
  }

  // Full workspace with results tabs
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        {/* Sticky Header */}
        <header className="sticky-header">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full">
            <div className="flex items-center justify-between h-full">
              <div className="flex items-center gap-3">
                <svg className="w-8 h-8 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="text-xl font-bold text-gray-900">ResumeVane</span>
              </div>
              <nav className="hidden md:flex items-center gap-6">
                <a href="/pricing" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">Pricing</a>
                <a href="/about" className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">About</a>
              </nav>
              <a href="#paid-mode" className="btn-primary">
                <span>Get AI Pack (₹49)</span>
              </a>
            </div>
          </div>
        </header>

        <main id="main-content">
          {/* Results Tabs */}
          <section id="results-tabs" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" aria-labelledby="results-heading">
            <h2 id="results-heading" className="sr-only">Analysis Results</h2>

            {/* Tab Navigation */}
            <nav className="tab-list mb-6" role="tablist" aria-label="Analysis results">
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
                aria-selected={activeTab === 'phrases'}
                aria-controls="panel-phrases"
                id="tab-phrases"
                className={`tab ${activeTab === 'phrases' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('phrases')}
              >
                Robotic Phrases
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'prompt'}
                aria-controls="panel-prompt"
                id="tab-prompt"
                className={`tab ${activeTab === 'prompt' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('prompt')}
              >
                Free Prompt &amp; Export
              </button>
              <button
                role="tab"
                aria-selected={activeTab === 'ai-tailor'}
                aria-controls="panel-ai-tailor"
                id="tab-ai-tailor"
                className={`tab ${activeTab === 'ai-tailor' ? 'tab-active' : 'tab-inactive'}`}
                onClick={() => setActiveTab('ai-tailor')}
              >
                AI Tailor (₹49)
              </button>
            </nav>

            {/* Tab Panels */}
            <div role="tabpanel" id="panel-keywords" aria-labelledby="tab-keywords" hidden={activeTab !== 'keywords'}>
              {activeTab === 'keywords' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-readability" aria-labelledby="tab-readability" hidden={activeTab !== 'readability'}>
              {activeTab === 'readability' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-phrases" aria-labelledby="tab-phrases" hidden={activeTab !== 'phrases'}>
              {activeTab === 'phrases' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-prompt" aria-labelledby="tab-prompt" hidden={activeTab !== 'prompt'}>
              {activeTab === 'prompt' && renderTabContent()}
            </div>
            <div role="tabpanel" id="panel-ai-tailor" aria-labelledby="tab-ai-tailor" hidden={activeTab !== 'ai-tailor'}>
              {activeTab === 'ai-tailor' && renderTabContent()}
            </div>

            {/* Optional: Job Fit Check Accordion */}
            {(jdText.trim() || resumeText.trim()) && (
              <div className="mt-8 border-t border-gray-200 pt-8">
                <button
                  type="button"
                  onClick={() => setShowJobFit(!showJobFit)}
                  className="accordion-trigger"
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
                  className={`accordion-content ${showJobFit ? 'max-h-[1000px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}
                  role="region"
                  aria-label="Job fit analysis"
                >
                  <div className="space-y-4">
                    {isJobFitProcessing ? (
                      <div className="text-center py-8" role="status">
                        <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
                        <p className="mt-2 text-gray-600">Analyzing job fit...</p>
                      </div>
                    ) : jobFitItems.length > 0 ? (
                      jobFitItems.map((item, index) => (
                        <div key={index} className="p-4 border rounded-lg bg-white">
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
                                  <span className="font-medium text-gray-900 w-24 shrink-0">Job asks for:</span>
                                  <span>{item.jobAsks || 'Not specified'}</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-600">
                                  <span className="font-medium text-gray-900 w-24 shrink-0">Your profile:</span>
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
                      ))
                    ) : (
                      <p className="text-gray-500 text-center py-4">Enter a job description and upload your resume to see job fit analysis.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Optional: Profile Consistency Check Accordion */}
            <div className="mt-8 border-t border-gray-200 pt-8">
              <button
                type="button"
                onClick={() => setShowConsistency(!showConsistency)}
                className="accordion-trigger"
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
                className={`accordion-content ${showConsistency ? 'max-h-[1000px] opacity-100 mt-4' : 'max-h-0 opacity-0'}`}
                role="region"
                aria-label="Profile consistency check"
              >
                <ConsistencyCheck resumeText={resumeText} />
              </div>
            </div>
          </section>

          {/* Knockout Quiz Sidebar on Desktop */}
          <aside className="hidden lg:block fixed lg:static inset-0 lg:inset-auto z-30 lg:z-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="lg:col-span-1">
                <div className="sticky top-24 h-fit">
                  <KnockoutQuiz />
                </div>
              </div>
            </div>
          </aside>
        </main>

        {/* Footer */}
        <footer className="bg-gray-900 text-gray-300 mt-auto" role="contentinfo">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Brand Column */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <svg className="w-6 h-6 text-brand-light" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span className="text-lg font-bold text-white">ResumeVane</span>
                </div>
                <p className="text-sm text-gray-400 leading-relaxed">
                  Check if your resume passes ATS filters. Built for Indian tech professionals.
                </p>
              </div>

              {/* Legal & Compliance Links */}
              <nav aria-label="Legal and compliance pages">
                <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">Legal &amp; Compliance</h3>
                <ul className="space-y-2" role="list">
                  <li><a href="/about" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.about}</a></li>
                  <li><a href="/contact" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.contact}</a></li>
                  <li><a href="/pricing" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.pricing}</a></li>
                  <li><a href="/privacy" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.privacy}</a></li>
                  <li><a href="/terms" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.terms}</a></li>
                  <li><a href="/refund" className="text-sm hover:text-white transition-colors">{siteConfig.compliance.refund}</a></li>
                </ul>
              </nav>

              {/* Privacy & Support */}
              <div>
                <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-3">Privacy &amp; Support</h3>
                <ul className="space-y-2" role="list">
                  <li>
                    <a href="mailto:{siteConfig.supportEmail}" className="text-sm hover:text-white transition-colors flex items-center gap-2">
                      <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      {siteConfig.supportEmail}
                    </a>
                  </li>
                  <li>
                    <p className="text-sm text-gray-500">
                      Your resume never leaves your browser. Zero server storage. Privacy first.
                    </p>
                  </li>
                </ul>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="mt-8 pt-6 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-gray-500">
                © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
              </p>
              <nav className="flex gap-4" aria-label="Footer navigation">
                <a href="/privacy" className="text-sm text-gray-500 hover:text-white transition-colors">Privacy</a>
                <a href="/terms" className="text-sm text-gray-500 hover:text-white transition-colors">Terms</a>
                <a href="/refund" className="text-sm text-gray-500 hover:text-white transition-colors">Refund Policy</a>
              </nav>
            </div>
          </div>
        </footer>

        {/* Smooth scroll for paid-mode links */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              document.querySelectorAll('a[href="#paid-mode"], a[href="#checkout"]').forEach(link => {
                link.addEventListener('click', (e) => {
                  e.preventDefault();
                  const target = document.getElementById('paid-mode') || document.getElementById('checkout');
                  target?.scrollIntoView({ behavior: 'smooth' });
                });
              });
            `
          }}
        />
      </div>
    </ErrorBoundary>
  );
}