'use client';

import { useState, useCallback, useEffect } from 'react';
import type { KeyboardEvent } from 'react';
import { LiveRegion } from '../ui/LiveRegion';

interface InterviewQuestion {
  id: string;
  question: string;
  field: 'metric' | 'scope' | 'tech_stack' | 'outcome' | 'timeline';
  context: string;
}

interface InterviewAnswer {
  questionId: string;
  answer: string;
}

interface ExtractedFact {
  questionId: string;
  fact: string;
  confidence: number;
}

interface EvidenceInterviewerProps {
  questions: InterviewQuestion[];
  onAnswer: (answers: InterviewAnswer[]) => void;
  extractedFacts?: ExtractedFact[];
  isLoading?: boolean;
}

const FIELD_LABELS: Record<InterviewQuestion['field'], string> = {
  metric: '📊 Metric',
  scope: '👥 Scope',
  tech_stack: '🛠️ Tech Stack',
  outcome: '🎯 Outcome',
  timeline: '📅 Timeline',
};

const FIELD_COLORS: Record<InterviewQuestion['field'], string> = {
  metric: 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
  scope: 'bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)]',
  tech_stack: 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
  outcome: 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
  timeline: 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
};

export function EvidenceInterviewer({ 
  questions, 
  onAnswer, 
  extractedFacts,
  isLoading = false 
}: EvidenceInterviewerProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const textareaRefs = useCallback((el: HTMLTextAreaElement | null, index: number) => {
    if (el && index === focusedIndex) {
      el.focus();
    }
  }, [focusedIndex]);

  const handleAnswerChange = useCallback((questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  }, []);

  const handleSubmit = useCallback(() => {
    // Validate all answered
    const allAnswered = questions.every(q => (answers[q.id] ?? '').trim().length > 0);
    if (!allAnswered) return;

    const answerList: InterviewAnswer[] = questions.map(q => ({
      questionId: q.id,
      answer: (answers[q.id] ?? '').trim(),
    }));
    
    setSubmitted(true);
    onAnswer(answerList);
  }, [questions, answers, onAnswer]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Tab' && !e.shiftKey && index === questions.length - 1) {
      // Allow tab to move to submit button
    } else if (e.key === 'Tab' && e.shiftKey && index === 0) {
      // Allow shift+tab to move to previous
    }
  }, [questions.length, handleSubmit]);

  // Announce facts extraction via LiveRegion
  useEffect(() => {
    if (!isLoading && !extractedFacts?.length) setSubmitted(false);
  }, [extractedFacts, isLoading]);

  const allAnswered = questions.every(q => (answers[q.id] ?? '').trim().length > 0);

  if (submitted && extractedFacts && extractedFacts.length > 0) {
    return (
      <div className="space-y-4" role="region" aria-live="polite" aria-label="Extracted facts">
        <div className="p-4 bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)] rounded-lg" role="status">
          <h3 className="font-semibold mb-2">Facts Extracted</h3>
          <p className="text-sm mb-3">
            The following verifiable facts were extracted from your answers:
          </p>
          <ul className="space-y-2">
            {extractedFacts.map((fact, index) => (
              <li key={index} className="text-sm">
                <span className="font-mono">{fact.confidence ? Math.round(fact.confidence * 100) + '%' : 'N/A'}</span>{' '}
                {fact.fact}
              </li>
            ))}
          </ul>
        </div>
        <LiveRegion message="Facts extracted from your answers" />
      </div>
    );
  }

  return (
    <div className="space-y-4" role="region" aria-label="Evidence interviewer">
      <div className="p-4 bg-[var(--rv-brand-tint)] border border-[var(--rv-brand)] rounded-lg">
        <h3 className="font-semibold text-[var(--rv-brand)] mb-1">Evidence Interviewer</h3>
        <p className="text-[var(--rv-brand-solid)] text-sm">
          Answer {questions.length} targeted questions to provide factual evidence for your tailored resume.
          Be specific with numbers, tools, and outcomes.
        </p>
      </div>

      <div className="space-y-4">
        {questions.map((question, index) => (
          <div 
            key={question.id} 
            className="bg-[var(--rv-card)] border border-[var(--rv-border)] rounded-xl p-5"
          >
            <div className="flex items-start gap-3 mb-3">
              <span 
                className={`px-2 py-1 text-xs font-medium rounded-full ${FIELD_COLORS[question.field]}`}
              >
                {FIELD_LABELS[question.field]}
              </span>
              <div className="flex-1">
                <p className="font-medium text-[var(--rv-ink)]">{question.question}</p>
                <p className="text-xs text-[var(--rv-ink-muted)] mt-0.5">{question.context}</p>
              </div>
            </div>

            <textarea
              ref={(el) => textareaRefs(el, index)}
              value={answers[question.id] || ''}
              onChange={(e) => handleAnswerChange(question.id, e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              rows={4}
              maxLength={500}
              placeholder="Your answer (max 500 characters)..."
              className="textarea font-mono text-sm"
              aria-label={`Answer for: ${question.question}`}
              aria-describedby={`${question.id}-hint`}
              disabled={submitted}
            />
            <div className="flex justify-between text-xs text-[var(--rv-ink-muted)] mt-1">
              <span id={`${question.id}-hint`}>
                {answers[question.id]?.length || 0}/500 characters
              </span>
              <span>Question {index + 1} of {questions.length}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t border-[var(--rv-border)]">
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          disabled={submitted}
          className="px-4 py-2 border border-[var(--rv-border)] text-[var(--rv-ink-secondary)] rounded-lg hover:bg-[var(--rv-subtle)] disabled:opacity-50 transition-colors"
        >
          Edit Answers
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!allAnswered || submitted || isLoading}
          className="px-6 py-2 bg-brand text-white rounded-lg font-medium hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:ring-2 focus:ring-brand focus:ring-offset-2"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Extracting facts...
            </span>
          ) : (
            'Extract Facts & Continue'
          )}
        </button>
      </div>

      {!allAnswered && !submitted && (
        <p className="text-center text-sm text-[var(--rv-ink-muted)]">
          Please answer all questions to continue.
        </p>
      )}
    </div>
  );
}
