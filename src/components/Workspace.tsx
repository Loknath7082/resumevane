'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { PDFExtractor } from './islands/PDFExtractor';
import { ATSXRay } from './islands/ATSXRay';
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

interface MatchedKeyword {
  keyword: string;
  count: number;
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
  
  // Active step tracking for progress indicator
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  // Handle PDF text extraction
  const handleTextExtracted = useCallback((text: string, pages: PageData[]) => {
    setResumeText(text);
    setPageData(pages);
    setCompletedSteps(prev => new Set([...prev, 1]));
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
      setCompletedSteps(prev => new Set([...prev, 2]));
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
    if (detected.length === 0 && resumeText.trim()) {
      setCompletedSteps(prev => new Set([...prev, 3]));
    } else if (detected.length > 0) {
      setCompletedSteps(prev => new Set([...prev, 3]));
    }
  }, [resumeText]);

  // Generate smart prompt
  const handleGeneratePrompt = useCallback(() => {
    if (!resumeText.trim() || !jdText.trim()) return;
    
    const prompt = `Experience Level: ${experienceLevel}\n\nResume:\n${resumeText}\n\nJob Description:\n${jdText}\n\nMatched Keywords: ${matchedKeywords.map(m => m.keyword).join(', ')}\nMissing Keywords: ${missingKeywords.join(', ')}\nSlop Signals: ${slopSignals.map(s => `${s.type} (${s.count}x)`).join(', ')}`;
    setGeneratedPrompt(prompt);
    setPromptCopied(false);
    setCompletedSteps(prev => new Set([...prev, 4]));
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
    // Simple heuristic to extract structured data from resume text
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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Progress Indicator */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-40" aria-label="Workflow progress">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ol className="flex items-center justify-center space-x-4 py-3" role="list">
            {[
              { num: 1, label: 'Upload', desc: 'PDF or paste' },
              { num: 2, label: 'Analyze', desc: 'Keywords' },
              { num: 3, label: 'Audit', desc: 'Slop check' },
              { num: 4, label: 'Prompt', desc: 'AI prompt' },
              { num: 5, label: 'Export', desc: 'PDF/DOCX' }
            ].map((step, index) => {
              const isComplete = completedSteps.has(step.num);
              const isCurrent = !isComplete && (index === 0 || completedSteps.has(index));
              return (
                <li key={step.num} className="flex flex-col items-center relative">
                  <div className={`
                    w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all
                    ${isComplete ? 'bg-green-600 text-white' : isCurrent ? 'bg-brand text-white' : 'bg-gray-200 text-gray-500'}
                  `} aria-current={isCurrent ? 'step' : undefined}>
                    {isComplete ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      step.num
                    )}
                  </div>
                  <span className={`mt-1 text-xs font-medium ${isComplete || isCurrent ? 'text-gray-900' : 'text-gray-500'}`}>
                    {step.label}
                  </span>
                  <span className="text-[10px] text-gray-400">{step.desc}</span>
                  {index < 4 && (
                    <div className={`
                      absolute top-5 left-[calc(50%+20px)] right-[calc(50%+20px)] h-0.5
                      ${completedSteps.has(index + 1) ? 'bg-green-600' : 'bg-gray-200'}
                    `} aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Input & Analysis */}
          <div className="lg:col-span-2 space-y-6">
            {/* Step 1: PDF Extractor */}
            <section aria-labelledby="step1-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h2 id="step1-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                  completedSteps.has(1) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                }`}>
                  {completedSteps.has(1) ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : '1'}
                </span>
                Upload Resume
              </h2>
              <PDFExtractor onTextExtracted={handleTextExtracted} />
            </section>

            {/* Step 2: ATS X-Ray + Keyword Match */}
            {resumeText && (
              <>
                <section aria-labelledby="step2-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                  <h2 id="step2-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                      completedSteps.has(2) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                    }`}>
                      {completedSteps.has(2) ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : '2'}
                    </span>
                    ATS X-Ray View
                  </h2>
                  <ATSXRay 
                    text={resumeText} 
                    pageData={pageData} 
                    onTextChange={handleResumeTextChange} 
                  />
                </section>

                {/* Job Description Input & Keyword Match */}
                <section aria-labelledby="jd-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                  <h2 id="jd-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                      completedSteps.has(2) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                    }`}>
                      {completedSteps.has(2) ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : '2'}
                    </span>
                    Job Description & Keyword Match
                  </h2>
                  
                  <div className="mb-6">
                    <label htmlFor="jd-input" className="block text-sm font-medium text-gray-700 mb-2">
                      Paste Job Description
                    </label>
                    <textarea
                      id="jd-input"
                      value={jdText}
                      onChange={(e) => setJdText(e.target.value)}
                      rows={8}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-brand focus:border-transparent resize-y"
                      placeholder="Paste the job description here to analyze keyword matches..."
                      aria-describedby="jd-hint"
                    />
                    <p id="jd-hint" className="mt-1 text-sm text-gray-500">
                      Keywords will be extracted using TF-IDF and matched against your resume using Aho-Corasick.
                    </p>
                  </div>

                  {isKeywordProcessing ? (
                    <SectionLoadingState text="Analyzing keywords…" />
                  ) : keywordError ? (
                    <InlineError
                      message={keywordError}
                      onRetry={processKeywords}
                      retryLabel="Retry"
                    />
                  ) : (
                    <KeywordMatcher
                      resumeText={resumeText}
                      jdText={jdText}
                      onHighlightKeyword={(keyword) => {
                        // Could scroll to highlight in ATSXRay
                        console.log('Highlight keyword:', keyword);
                      }}
                    />
                  )}
                </section>
              </>
            )}

            {/* Step 3: Slop Detection */}
            {resumeText && (
              <section aria-labelledby="step3-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 id="step3-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    completedSteps.has(3) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                  }`}>
                    {completedSteps.has(3) ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : '3'}
                  </span>
                  AI-Slop Detection
                </h2>
                <SlopDetector text={resumeText} />
              </section>
            )}

            {/* Step 4: Consistency Check */}
            {resumeText && (
              <section aria-labelledby="step4-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 id="step4-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    completedSteps.has(3) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                  }`}>
                    {completedSteps.has(3) ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : '3'}
                  </span>
                  4-Way Consistency Check
                </h2>
                <ConsistencyCheck resumeText={resumeText} />
              </section>
            )}

            {/* Step 5: Smart Prompt */}
            {resumeText && jdText && (
              <section aria-labelledby="step5-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 id="step5-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    completedSteps.has(4) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                  }`}>
                    {completedSteps.has(4) ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : '4'}
                  </span>
                  Smart Prompt Generator
                </h2>
                <div className="space-y-4">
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
                            className="w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                          />
                          <div>
                            <span className="font-medium text-gray-900">
                              {level === 'fresher' ? 'Fresher (0 years)' : level === 'junior' ? 'Junior (0-2 years)' : 'Senior (3+ years)'}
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
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
                  >
                    Generate Prompt
                  </button>

                  {generatedPrompt && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-gray-900">Generated Prompt</h4>
                        <button
                          onClick={handleCopyPrompt}
                          disabled={promptCopied}
                          className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:bg-green-100 disabled:text-green-700 transition-colors"
                          aria-live="polite"
                        >
                          {promptCopied ? '✓ Copied!' : 'Copy to Clipboard'}
                        </button>
                      </div>
                      <textarea
                        value={generatedPrompt}
                        readOnly
                        className="w-full min-h-[200px] p-3 border border-gray-300 rounded-lg font-mono text-sm bg-white resize-y"
                        aria-label="Generated prompt - copy to use with your AI tool"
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
              </section>
            )}

            {/* Step 6: Export */}
            {generatedPrompt && (
              <section aria-labelledby="step6-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h2 id="step6-heading" className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    completedSteps.has(5) ? 'bg-green-600 text-white' : 'bg-brand text-white'
                  }`}>
                    {completedSteps.has(5) ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : '5'}
                  </span>
                  Export Your Resume
                </h2>
                <ExportBox 
                  resumeData={exportResumeData}
                  role={exportRole}
                />
                <div className="mt-4">
                  <label htmlFor="export-role" className="block text-sm font-medium text-gray-700 mb-1">
                    Target Role (for filename)
                  </label>
                  <input
                    id="export-role"
                    type="text"
                    value={exportRole}
                    onChange={(e) => setExportRole(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand focus:border-transparent"
                    placeholder="e.g., Senior Software Engineer"
                  />
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Knockout Quiz */}
          <div className="lg:col-span-1">
            <section aria-labelledby="knockout-heading" className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm sticky top-24 h-fit">
              <h2 id="knockout-heading" className="text-lg font-semibold text-gray-900 mb-4">Indian Market Knockout</h2>
              <KnockoutQuiz />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}