'use client';

import { useState, useCallback, useEffect } from 'react';
import { ToneSelector } from './ToneSelector';
import { EvidenceInterviewer } from './EvidenceInterviewer';
import { SideBySideDiff } from './SideBySideDiff';
import { PackDownloader } from './PackDownloader';
import { TurnstileWidget, useTurnstileLazy } from './TurnstileWidget';
import { MagicPassModal } from './MagicPassModal';
import { LiveRegion } from '../ui/LiveRegion';
import { getMagicPass, saveMagicPass } from '../../lib/storage/idb.js';
import { downloadCoverLetterPdf } from '../../lib/export/coverLetterPdf.js';
import type { 
  InterviewQuestion, 
  InterviewAnswer, 
  ExtractedFact, 
  ApplicationPack, 
  TailoredBullet,
  CoverLetter,
  InterviewPrepItem,
  ApplicationEmail
} from '../../lib/ai/index.js';

type Step = 'tone' | 'interview' | 'diff' | 'kit';

interface AITailorUIProps {
  isPaidMode: boolean;
  onPaymentSuccess?: (pass: string, credits: number) => void;
  resumeText?: string;
  jdText?: string;
}

interface TailorAPIResponse {
  interviewQuestions?: InterviewQuestion[];
  interviewFacts?: ExtractedFact[];
  tailoredBullets?: TailoredBullet[];
  diffs?: Array<{ original: string; tailored: string; changes: any[] }>;
  applicationPack?: ApplicationPack;
  credits?: number;
  error?: string;
  // New fields for Full Application Kit (single-call response)
  coverLetter?: CoverLetter;
  interviewPrep?: InterviewPrepItem[];
  applicationEmail?: ApplicationEmail;
  humanizedVersion?: string;
  toneProfile?: 'fresher' | 'junior' | 'senior';
}

interface KitTab {
  id: 'resume' | 'coverLetter' | 'interviewPrep' | 'hrEmail';
  label: string;
  icon: React.ReactNode;
}

const KIT_TABS: KitTab[] = [
  {
    id: 'resume',
    label: 'Tailored Resume',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    id: 'coverLetter',
    label: 'Cover Letter',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id: 'interviewPrep',
    label: 'Interview Prep',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
      </svg>
    ),
  },
  {
    id: 'hrEmail',
    label: 'HR Email',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
];

export function AITailorUI({ isPaidMode, onPaymentSuccess, resumeText = '', jdText = '' }: AITailorUIProps) {
  const [step, setStep] = useState<Step>('tone');
  const [workflowId] = useState(() => crypto.randomUUID());
  const [challenge, setChallenge] = useState(0);
  const [tone, setTone] = useState<'fresher' | 'junior' | 'senior'>('junior');
  const [interviewQuestions, setInterviewQuestions] = useState<InterviewQuestion[]>([]);
  const [extractedFacts, setExtractedFacts] = useState<ExtractedFact[]>([]);
  const [tailoredBullets, setTailoredBullets] = useState<TailoredBullet[]>([]);
  const [diffs, setDiffs] = useState<Array<{ original: string; tailored: string; changes: any[] }>>([]);
  const [acceptedIndices, setAcceptedIndices] = useState<number[]>([]);
  const [rejectedIndices, setRejectedIndices] = useState<number[]>([]);
  const [applicationPack, setApplicationPack] = useState<ApplicationPack | null>(null);
  const [credits, setCredits] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [showPassModal, setShowPassModal] = useState(false);
  const [receivedPass, setReceivedPass] = useState<{ pass: string; hash: string; credits: number } | null>(null);
  
  // New state for Full Application Kit
  const [coverLetter, setCoverLetter] = useState<CoverLetter | null>(null);
  const [interviewPrep, setInterviewPrep] = useState<InterviewPrepItem[] | null>(null);
  const [applicationEmail, setApplicationEmail] = useState<ApplicationEmail | null>(null);
  const [humanizedVersion, setHumanizedVersion] = useState<string>('');
  const [activeKitTab, setActiveKitTab] = useState<'resume' | 'coverLetter' | 'interviewPrep' | 'hrEmail'>('resume');

  // Lazy-load Turnstile only when paid mode is active
  const { isVisible: turnstileVisible, show: showTurnstile } = useTurnstileLazy();

  // Trigger Turnstile load when paid mode becomes active
  useEffect(() => {
    if (isPaidMode) {
      showTurnstile();
    }
  }, [isPaidMode, showTurnstile]);

  // Load pass from IndexedDB on mount
  useEffect(() => {
    const loadPass = async () => {
      const passData = await getMagicPass();
      if (passData) {
        setCredits(passData.credits);
        if (onPaymentSuccess) {
          onPaymentSuccess(passData.pass, passData.credits);
        }
      }
    };
    loadPass();
  }, [onPaymentSuccess]);

  // Handle payment success - show MagicPassModal
  const handlePaymentSuccess = useCallback((pass: string, hash: string, newCredits: number) => {
    setReceivedPass({ pass, hash, credits: newCredits });
    setShowPassModal(true);
    setCredits(newCredits);
  }, []);

  // Get Turnstile token
  const getTurnstileToken = useCallback(async () => {
    return turnstileToken;
  }, [turnstileToken]);

  // API call helper
  const callTailorAPI = useCallback(async (body: any): Promise<TailorAPIResponse> => {
    const passData = await getMagicPass();
    if (!passData) throw new Error('No Magic Pass found');

    if (!body.turnstileToken) throw new Error('Complete verification before continuing.');
    setTurnstileToken('');
    setChallenge(n => n + 1);
    const response = await fetch('/api/ai/tailor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${passData.pass}`,
        'cf-turnstile-response': body.turnstileToken || '',
      },
      body: JSON.stringify({ ...body, workflowId, turnstileToken: undefined }),
    });

    if (!response.ok) {
      const errorData: { error?: string } = await response.json();
      throw new Error(errorData.error || 'API call failed');
    }

    const result = await response.json() as TailorAPIResponse;
    if (result.credits !== undefined) {
      await saveMagicPass(passData.pass, passData.hash, result.credits)
        .catch(() => setError('Could not save the updated balance on this device.'));
    }
    return result;
  }, [workflowId]);

  // Step 1: Tone Selection
  const handleToneSelect = useCallback(async (selectedTone: 'fresher' | 'junior' | 'senior') => {
    setTone(selectedTone);
    setStep('interview');
    setLoading(true);
    setError(null);

    try {
      // First call: get interview questions (no facts)
      const result = await callTailorAPI({
        resume: resumeText,
        jd: jdText,
        tone: selectedTone,
        turnstileToken: turnstileToken || '',
      });

      if (!result.interviewQuestions?.length) throw new Error('No interview questions received.');
      setInterviewQuestions(result.interviewQuestions);
    } catch (err) {
      setStep('tone');
      setError(err instanceof Error ? err.message : 'Failed to get interview questions');
    } finally {
      setLoading(false);
    }
  }, [callTailorAPI, turnstileToken, resumeText, jdText]);

  // Step 2: Interview Answers
  const handleInterviewAnswers = useCallback(async (answers: InterviewAnswer[]) => {
    setLoading(true);
    setError(null);

    try {
      const passData = await getMagicPass();
      if (!passData) throw new Error('No Magic Pass found');

      const result = await callTailorAPI({
        resume: resumeText,
        jd: jdText,
        tone,
        facts: answers.map(a => ({ questionId: a.questionId, fact: a.answer })),
        turnstileToken: turnstileToken || '',
      });

      setExtractedFacts(answers.map(a => ({ questionId: a.questionId, fact: a.answer, confidence: 1 })));
      // If we get tailored bullets back, move to diff step
      if (result.tailoredBullets && result.tailoredBullets.length > 0) {
        setTailoredBullets(result.tailoredBullets);
        setDiffs(result.diffs || []);
        setStep('diff');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process answers');
    } finally {
      setLoading(false);
    }
  }, [callTailorAPI, tone, turnstileToken, resumeText, jdText]);

  // Step 3: Diff Accept/Reject
  const handleAccept = useCallback((index: number) => {
    setAcceptedIndices(prev => [...prev, index]);
  }, []);

  const handleReject = useCallback((index: number) => {
    setRejectedIndices(prev => [...prev, index]);
  }, []);

  const handleDiffComplete = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Build final pack with accepted bullets - single call generates ALL 4 artifacts
      const acceptedBullets = tailoredBullets.filter((_, i) => acceptedIndices.includes(i));
      
      const passData = await getMagicPass();
      if (!passData) throw new Error('No Magic Pass found');

      const result = await callTailorAPI({
        resume: resumeText,
        jd: jdText,
        tone,
        facts: extractedFacts,
        acceptedBullets,
        turnstileToken: turnstileToken || '',
        generateKit: true, // Signal to generate full kit
      });

      // Store all kit artifacts
      if (result.coverLetter) setCoverLetter(result.coverLetter);
      if (result.interviewPrep) setInterviewPrep(result.interviewPrep);
      if (result.applicationEmail) setApplicationEmail(result.applicationEmail);
      if (result.humanizedVersion) setHumanizedVersion(result.humanizedVersion);
      if (result.tailoredBullets) setTailoredBullets(result.tailoredBullets);
      if (result.applicationPack) setApplicationPack(result.applicationPack);
      if (result.credits !== undefined) setCredits(result.credits);
      
      setStep('kit');
      setActiveKitTab('resume');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate application kit');
    } finally {
      setLoading(false);
    }
  }, [callTailorAPI, tailoredBullets, acceptedIndices, extractedFacts, tone, turnstileToken, resumeText, jdText]);

  // Copy to clipboard helper
  const copyToClipboard = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      // Could show toast here
      console.log(`${label} copied to clipboard`);
    } catch (err) {
      console.error(`Failed to copy ${label}:`, err);
    }
  }, []);

  // Handle cover letter PDF download
  const handleDownloadCoverLetter = useCallback(async () => {
    if (!coverLetter) return;
    try {
      await downloadCoverLetterPdf(
        coverLetter,
        { name: resumeText.split('\n')[0] || 'Candidate', contact: '' },
        `Cover_Letter_${Date.now()}.pdf`
      );
    } catch (err) {
      console.error('Failed to download cover letter PDF:', err);
    }
  }, [coverLetter, resumeText]);

  // Render current step
  const renderStep = () => {
    switch (step) {
      case 'tone':
        return (
          <div>
            <LiveRegion message="Step 1: Select experience level" />
            <ToneSelector 
              onSelect={handleToneSelect} 
              disabled={loading || !turnstileToken}
              selected={tone}
            />
          </div>
        );
      case 'interview':
        return (
          <div>
            <LiveRegion message="Step 2: Answer interview questions" />
            {interviewQuestions.length > 0 && (
              <EvidenceInterviewer
                questions={interviewQuestions}
                onAnswer={handleInterviewAnswers}
                extractedFacts={extractedFacts}
                isLoading={loading}
              />
            )}
            {loading && !interviewQuestions.length && (
              <div className="text-center py-8" role="status">
                <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
                <p className="mt-2 text-[var(--rv-ink-secondary)]">Generating interview questions...</p>
              </div>
            )}
          </div>
        );
      case 'diff':
        return (
          <div>
            <LiveRegion message="Step 3: Review and accept changes" />
            {diffs.length > 0 && (
              <SideBySideDiff
                diffs={diffs}
                onAccept={handleAccept}
                onReject={handleReject}
                acceptedIndices={acceptedIndices}
                rejectedIndices={rejectedIndices}
              />
            )}
            {acceptedIndices.length + rejectedIndices.length === diffs.length && diffs.length > 0 && (
              <div className="mt-4 text-center">
                <button
                  onClick={handleDiffComplete}
                  disabled={loading || !turnstileToken}
                  className="px-6 py-3 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Generating Application Kit...' : 'Generate Full Application Kit'}
                </button>
              </div>
            )}
          </div>
        );
      case 'kit':
        return (
          <div>
            <LiveRegion message="Step 4: Your complete application kit is ready" />
            
            {/* Kit Tabs */}
            <div className="mb-6" role="tablist" aria-label="Application Kit sections">
              <div className="flex flex-wrap gap-2 border-b border-[var(--rv-border)]" role="tablist">
                {KIT_TABS.map((tab) => {
                  const hasContent = 
                    (tab.id === 'resume' && !!humanizedVersion) ||
                    (tab.id === 'coverLetter' && coverLetter) ||
                    (tab.id === 'interviewPrep' && interviewPrep && interviewPrep.length > 0) ||
                    (tab.id === 'hrEmail' && applicationEmail);
                  
                  if (!hasContent && tab.id !== 'resume') return null; // Hide empty tabs except resume
                  
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveKitTab(tab.id)}
                      role="tab"
                      aria-selected={activeKitTab === tab.id}
                      aria-controls={`kit-panel-${tab.id}`}
                      id={`kit-tab-${tab.id}`}
                      className={`
                        flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-t-lg transition-colors
                        cursor-pointer
                        ${activeKitTab === tab.id 
                          ? 'bg-brand text-white border-b-2 border-brand' 
                          : 'text-[var(--rv-ink-secondary)] hover:text-[var(--rv-ink)] hover:bg-[var(--rv-subtle)]'}
                        ${!hasContent ? 'opacity-50 cursor-not-allowed' : ''}
                      `}
                      disabled={!hasContent}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Panels */}
            <div className="space-y-4">
              {/* Tab 1: Tailored Resume */}
              <div 
                role="tabpanel" 
                id="kit-panel-resume" 
                aria-labelledby="kit-tab-resume"
                hidden={activeKitTab !== 'resume'}
                className={activeKitTab === 'resume' ? 'block' : 'hidden'}
              >
                {applicationPack && (
                  <PackDownloader pack={applicationPack} role="Tailored Resume" />
                )}
                {!applicationPack && humanizedVersion && (
                  <div className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-6">
                    <h3 className="text-lg font-semibold text-[var(--rv-ink)] mb-4">Tailored Resume Bullets</h3>
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {tailoredBullets.map((bullet, index) => (
                        <div key={index} className="p-4 bg-[var(--rv-subtle)] rounded-lg border border-[var(--rv-border)]">
                          <p className="text-[var(--rv-ink)]">{bullet.tailored}</p>
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => copyToClipboard(bullet.tailored, 'Bullet')}
                              className="text-xs text-brand hover:underline cursor-pointer"
                            >
                              Copy
                            </button>
                            <span className="text-xs text-[var(--rv-ink-muted)]">
                              {bullet.actionVerb} • {bullet.metric} • {bullet.context} • {bullet.outcome}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                    {humanizedVersion && (
                      <div className="mt-4 p-4 bg-[var(--rv-brand-tint)] border border-[var(--rv-brand)] rounded-lg">
                        <h4 className="font-medium text-[var(--rv-brand)] mb-2">Humanized Full Resume</h4>
                        <p className="text-[var(--rv-brand)] whitespace-pre-wrap text-sm">{humanizedVersion}</p>
                        <button
                          onClick={() => copyToClipboard(humanizedVersion, 'Humanized resume')}
                          className="mt-2 text-xs text-[var(--rv-brand)] hover:underline cursor-pointer"
                        >
                          Copy Full Resume
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Tab 2: Cover Letter */}
              <div 
                role="tabpanel" 
                id="kit-panel-coverLetter" 
                aria-labelledby="kit-tab-coverLetter"
                hidden={activeKitTab !== 'coverLetter'}
                className={activeKitTab === 'coverLetter' ? 'block' : 'hidden'}
              >
                {coverLetter ? (
                  <div className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-[var(--rv-ink)]">Cover Letter</h3>
                      <div className="flex gap-2">
                        <button
                          onClick={handleDownloadCoverLetter}
                          className="px-3 py-1.5 text-sm bg-brand text-white rounded-lg hover:bg-brand-hover transition-colors cursor-pointer"
                        >
                          Download PDF
                        </button>
                        <button
                          onClick={() => copyToClipboard(coverLetter.fullText, 'Cover letter')}
                          className="border border-[var(--rv-border)] rounded-lg text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] transition-colors cursor-pointer px-3 py-1.5 text-sm"
                        >
                          Copy Full Text
                        </button>
                      </div>
                    </div>
                    <div className="prose prose-sm max-w-none bg-[var(--rv-subtle)] p-4 rounded-lg border border-[var(--rv-border)] whitespace-pre-wrap">
                      {coverLetter.fullText}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[var(--rv-border)]">
                      <div>
                        <h4 className="font-medium text-[var(--rv-ink)] mb-2">Greeting</h4>
                        <p className="text-[var(--rv-ink-secondary)] text-sm">{coverLetter.greeting}</p>
                        <button
                          onClick={() => copyToClipboard(coverLetter.greeting, 'Greeting')}
                          className="mt-1 text-xs text-brand hover:underline cursor-pointer"
                        >
                          Copy
                        </button>
                      </div>
                      <div>
                        <h4 className="font-medium text-[var(--rv-ink)] mb-2">Sign-off</h4>
                        <p className="text-[var(--rv-ink-secondary)] text-sm">{coverLetter.signOff}</p>
                        <button
                          onClick={() => copyToClipboard(coverLetter.signOff, 'Sign-off')}
                          className="mt-1 text-xs text-brand hover:underline cursor-pointer"
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-[var(--rv-ink-muted)]">
                    <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    <p>Cover letter not available in this response</p>
                  </div>
                )}
              </div>

              {/* Tab 3: Interview Prep */}
              <div 
                role="tabpanel" 
                id="kit-panel-interviewPrep" 
                aria-labelledby="kit-tab-interviewPrep"
                hidden={activeKitTab !== 'interviewPrep'}
                className={activeKitTab === 'interviewPrep' ? 'block' : 'hidden'}
              >
                {interviewPrep && interviewPrep.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-[var(--rv-ink)]">Interview Preparation</h3>
                      <button
                        onClick={() => copyToClipboard(
                          interviewPrep.map((item, i) => `Q${i+1}: ${item.question}\nFocus: ${item.focusArea}\nTalking Points:\n${item.talkingPoints.map(tp => `• ${tp}`).join('\n')}`).join('\n\n'),
                          'All interview questions'
                        )}
                        className="px-3 py-1.5 text-sm border border-[var(--rv-border)] rounded-lg text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] transition-colors cursor-pointer"
                      >
                        Copy All Questions
                      </button>
                    </div>
                    <div className="space-y-3">
                      {interviewPrep.map((item, index) => (
                        <div key={index} className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-5">
                          <div className="flex items-start gap-3">
                            <span className="flex-shrink-0 w-8 h-8 rounded-full bg-brand/10 text-brand flex items-center justify-center text-sm font-medium">
                              {index + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-[var(--rv-ink)] mb-1">{item.question}</h4>
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[var(--rv-subtle)] text-[var(--rv-ink-secondary)] mb-2">
                                {item.focusArea}
                              </span>
                              <div className="space-y-1">
                                {item.talkingPoints.map((point, pi) => (
                                  <div key={pi} className="flex items-start gap-2 text-sm text-[var(--rv-ink-secondary)]">
                                    <span className="flex-shrink-0 text-brand">•</span>
                                    <span>{point}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-[var(--rv-ink-muted)]">
                    <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                    <p>Interview preparation not available in this response</p>
                  </div>
                )}
              </div>

              {/* Tab 4: HR Email */}
              <div 
                role="tabpanel" 
                id="kit-panel-hrEmail" 
                aria-labelledby="kit-tab-hrEmail"
                hidden={activeKitTab !== 'hrEmail'}
                className={activeKitTab === 'hrEmail' ? 'block' : 'hidden'}
              >
                {applicationEmail ? (
                  <div className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-[var(--rv-ink)]">HR Application Email</h3>
                      <div className="flex gap-2">
                        <button
                          onClick={() => copyToClipboard(`${applicationEmail.subject}\n\n${applicationEmail.body}`, 'HR email')}
                          className="px-3 py-1.5 text-sm border border-[var(--rv-border)] rounded-lg text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] transition-colors cursor-pointer"
                        >
                          Copy Full Email
                        </button>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-[var(--rv-ink-muted)] mb-1">Subject</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={applicationEmail.subject}
                            readOnly
                            className="flex-1 px-3 py-2 bg-[var(--rv-input-bg)] border border-[var(--rv-border-strong)] rounded-lg text-[var(--rv-ink)] font-medium"
                          />
                          <button
                            onClick={() => copyToClipboard(applicationEmail.subject, 'Email subject')}
                            className="px-3 py-2 text-sm text-brand hover:underline cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[var(--rv-ink-muted)] mb-1">Body</label>
                        <textarea
                          value={applicationEmail.body}
                          readOnly
                          rows={12}
                          className="w-full px-3 py-2 bg-[var(--rv-input-bg)] border border-[var(--rv-border-strong)] rounded-lg text-[var(--rv-ink)] font-mono text-sm resize-none"
                        />
                        <button
                          onClick={() => copyToClipboard(applicationEmail.body, 'Email body')}
                          className="mt-1 text-xs text-brand hover:underline cursor-pointer"
                        >
                          Copy Body
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-[var(--rv-ink-muted)]">
                    <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    <p>HR application email not available in this response</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (!isPaidMode) {
    return null;
  }

  return (
    <div className="space-y-6" role="region" aria-label="AI Tailor paid mode">
      {/* Privacy disclosure shown above the paid AI Tailor action */}
      <div className="p-4 border border-[var(--rv-border)] rounded-lg bg-[var(--rv-subtle)] text-[var(--rv-ink-secondary)] text-sm" role="note">
        <span className="font-semibold">How AI Tailor works:</span> Paid AI Tailor sends your resume and job description to our AI provider to generate tailored suggestions. Nothing is stored on ResumeVane servers. Free checks and free prompts run entirely in your browser.
      </div>

      {/* Feature Description - Updated for Full Application Kit */}
      <div className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-5">
        <h3 className="font-semibold text-[var(--rv-ink)] mb-3 flex items-center gap-2">
          <svg className="w-5 h-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Full Job Application Kit - 1 Credit = 4 Artifacts
        </h3>
        <p className="text-[var(--rv-ink-secondary)] text-sm mb-4">
          Each ₹49 AI credit generates a complete application kit in a single request:
        </p>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[var(--rv-ink-secondary)]">
          {[
            'Tailored Resume - evidence-based rewrites with side-by-side diffs',
            'Cover Letter - professional, resume-grounded, ready to send',
            'Interview Prep - 5-6 questions with resume-grounded talking points',
            'HR Email - concise cold-email ready for Gmail',
          ].map((item, index) => (
            <li key={index} className="flex items-center gap-2">
              <svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Progress Indicator */}
      <nav className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-4" aria-label="Tailoring progress">
        <ol className="flex items-center justify-center space-x-4" role="list">
          {[
            { key: 'tone', label: 'Tone', num: 1 },
            { key: 'interview', label: 'Interview', num: 2 },
            { key: 'diff', label: 'Review', num: 3 },
            { key: 'kit', label: 'Kit', num: 4 },
          ].map((s, index) => {
            const isComplete = (index < ['tone', 'interview', 'diff', 'kit'].indexOf(step)) || step === 'kit';
            const isCurrent = s.key === step;
            return (
              <li key={s.key} className="flex flex-col items-center relative">
                <div className={`
                  w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all
                  ${isComplete ? 'bg-green-600 text-white' : isCurrent ? 'bg-brand text-white' : 'bg-[var(--rv-subtle)] text-[var(--rv-ink-muted)]'}
                `} aria-current={isCurrent ? 'step' : undefined}>
                  {isComplete ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : s.num}
                </div>
                <span className={`mt-1 text-xs font-medium ${isComplete || isCurrent ? 'text-[var(--rv-ink)]' : 'text-[var(--rv-ink-muted)]'}`}>
                  {s.label}
                </span>
                {index < 3 && (
                  <div className={`
                    absolute top-5 left-[calc(50%+20px)] right-[calc(50%+20px)] h-0.5
                    ${['tone', 'interview', 'diff'].indexOf(step) > index ? 'bg-green-600' : 'bg-[var(--rv-subtle)]'}
                  `} aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Credits Display */}
      {credits > 0 && (
        <div className="bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] rounded-lg p-3" role="status">
          <p className="text-sm font-medium">
            Credits Remaining: <span className="font-mono">{credits}</span> / 7
          </p>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)] rounded-lg" role="alert">
          {error}
        </div>
      )}

      {/* Main Content */}
      {renderStep()}

      {step !== 'kit' && !loading && (
        <TurnstileWidget
          key={challenge}
          onSuccess={setTurnstileToken}
          onError={(err) => setError(`Turnstile: ${err}`)}
          theme="auto"
          size="normal"
          isVisible={turnstileVisible}
        />
      )}

      {/* Magic Pass Modal */}
      <MagicPassModal
        isOpen={showPassModal}
        onClose={() => setShowPassModal(false)}
        pass={receivedPass?.pass || ''}
        hash={receivedPass?.hash || ''}
        credits={receivedPass?.credits || 0}
      />
    </div>
  );
}
