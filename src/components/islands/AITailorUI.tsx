'use client';

import { useState, useCallback, useEffect } from 'react';
import { ToneSelector } from './ToneSelector';
import { EvidenceInterviewer } from './EvidenceInterviewer';
import { SideBySideDiff } from './SideBySideDiff';
import { PackDownloader } from './PackDownloader';
import { TurnstileWidget, useTurnstileLazy } from './TurnstileWidget';
import { MagicPassModal } from './MagicPassModal';
import { LiveRegion } from '../ui/LiveRegion';
import { getMagicPass, clearMagicPass } from '../../lib/storage/idb.js';
import type { InterviewQuestion, InterviewAnswer, ExtractedFact, ApplicationPack, TailoredBullet } from '../../lib/ai/index.js';

type Step = 'tone' | 'interview' | 'diff' | 'pack';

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
}

export function AITailorUI({ isPaidMode, onPaymentSuccess, resumeText = '', jdText = '' }: AITailorUIProps) {
  const [step, setStep] = useState<Step>('tone');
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

  // Fetch pass status
  const fetchPassStatus = useCallback(async () => {
    const passData = await getMagicPass();
    if (passData) {
      setCredits(passData.credits);
    }
  }, []);

  // Get Turnstile token
  const getTurnstileToken = useCallback(async () => {
    return turnstileToken;
  }, [turnstileToken]);

  // API call helper
  const callTailorAPI = useCallback(async (body: any): Promise<TailorAPIResponse> => {
    const passData = await getMagicPass();
    if (!passData) throw new Error('No Magic Pass found');

    const response = await fetch('/api/ai/tailor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${passData.pass}`,
        'cf-turnstile-response': body.turnstileToken || '',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData: { error?: string } = await response.json();
      throw new Error(errorData.error || 'API call failed');
    }

    return response.json() as Promise<TailorAPIResponse>;
  }, []);

  // Step 1: Tone Selection
  const handleToneSelect = useCallback(async (selectedTone: 'fresher' | 'junior' | 'senior') => {
    setTone(selectedTone);
    setStep('interview');
    setLoading(true);
    setError(null);

    try {
      // First call: get interview questions (no facts)
      const result = await callTailorAPI({
        resume: '', // Will be filled by parent Workspace
        jd: '',     // Will be filled by parent Workspace
        tone: selectedTone,
        turnstileToken: turnstileToken || '',
      });

      if (result.interviewQuestions) {
        setInterviewQuestions(result.interviewQuestions);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get interview questions');
    } finally {
      setLoading(false);
    }
  }, [callTailorAPI, turnstileToken]);

  // Step 2: Interview Answers
  const handleInterviewAnswers = useCallback(async (answers: InterviewAnswer[]) => {
    setLoading(true);
    setError(null);

    try {
      const passData = await getMagicPass();
      if (!passData) throw new Error('No Magic Pass found');

      // Get resume and JD from Workspace (would be passed via props or context)
      // For now, we'll need these from the parent
      const resume = ''; // TODO: get from parent
      const jd = '';     // TODO: get from parent

      const result = await callTailorAPI({
        resume,
        jd,
        tone,
        facts: answers.map(a => ({ questionId: a.questionId, fact: a.answer })),
        turnstileToken: turnstileToken || '',
      });

      if (result.interviewFacts) {
        setExtractedFacts(result.interviewFacts);
      }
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
  }, [callTailorAPI, tone, turnstileToken]);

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
      // Build final pack with accepted bullets
      const acceptedBullets = tailoredBullets.filter((_, i) => acceptedIndices.includes(i));
      
      const passData = await getMagicPass();
      if (!passData) throw new Error('No Magic Pass found');

      const resume = ''; // TODO: get from parent
      const jd = '';     // TODO: get from parent

      const result = await callTailorAPI({
        resume,
        jd,
        tone,
        facts: extractedFacts,
        acceptedBullets, // Would need API support
        turnstileToken: turnstileToken || '',
      });

      if (result.applicationPack) {
        setApplicationPack(result.applicationPack);
        setCredits(result.credits ?? 0);
        setStep('pack');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate pack');
    } finally {
      setLoading(false);
    }
  }, [callTailorAPI, tailoredBullets, acceptedIndices, extractedFacts, tone, turnstileToken]);

  // Render current step
  const renderStep = () => {
    switch (step) {
      case 'tone':
        return (
          <div>
            <LiveRegion message="Step 1: Select experience level" />
            <ToneSelector 
              onSelect={handleToneSelect} 
              disabled={loading}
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
                <p className="mt-2 text-gray-600">Generating interview questions...</p>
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
                  disabled={loading}
                  className="px-6 py-3 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Generating pack...' : 'Generate Application Pack'}
                </button>
              </div>
            )}
          </div>
        );
      case 'pack':
        return (
          <div>
            <LiveRegion message="Step 4: Download your application pack" />
            {applicationPack && (
              <PackDownloader pack={applicationPack} role="Tailored Resume" />
            )}
            {!applicationPack && (
              <div className="text-center py-8" role="status">
                <div className="inline-block animate-spin h-8 w-8 border-4 border-brand border-t-transparent rounded-full" />
                <p className="mt-2 text-gray-600">Preparing your application pack...</p>
              </div>
            )}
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
      {/* Progress Indicator */}
      <nav className="bg-white border border-gray-200 rounded-xl p-4" aria-label="Tailoring progress">
        <ol className="flex items-center justify-center space-x-4" role="list">
          {[
            { key: 'tone', label: 'Tone', num: 1 },
            { key: 'interview', label: 'Interview', num: 2 },
            { key: 'diff', label: 'Review', num: 3 },
            { key: 'pack', label: 'Pack', num: 4 },
          ].map((s, index) => {
            const isComplete = (index < ['tone', 'interview', 'diff', 'pack'].indexOf(step)) || step === 'pack';
            const isCurrent = s.key === step;
            return (
              <li key={s.key} className="flex flex-col items-center relative">
                <div className={`
                  w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all
                  ${isComplete ? 'bg-green-600 text-white' : isCurrent ? 'bg-brand text-white' : 'bg-gray-200 text-gray-500'}
                `} aria-current={isCurrent ? 'step' : undefined}>
                  {isComplete ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : s.num}
                </div>
                <span className={`mt-1 text-xs font-medium ${isComplete || isCurrent ? 'text-gray-900' : 'text-gray-500'}`}>
                  {s.label}
                </span>
                {index < 3 && (
                  <div className={`
                    absolute top-5 left-[calc(50%+20px)] right-[calc(50%+20px)] h-0.5
                    ${['tone', 'interview', 'diff'].indexOf(step) > index ? 'bg-green-600' : 'bg-gray-200'}
                  `} aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Credits Display */}
      {credits > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3" role="status">
          <p className="text-sm font-medium text-green-800">
            Credits Remaining: <span className="font-mono">{credits}</span> / 7
          </p>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg" role="alert">
          {error}
        </div>
      )}

      {/* Main Content */}
      {renderStep()}

      {/* Turnstile Widget (hidden, used for token) - lazy loaded when paid mode activates */}
      <div style={{ display: 'none' }}>
        <TurnstileWidget
          onSuccess={setTurnstileToken}
          onError={(err) => setError(`Turnstile: ${err}`)}
          theme="auto"
          size="normal"
          isVisible={turnstileVisible}
        />
      </div>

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