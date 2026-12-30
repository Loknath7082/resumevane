'use client';

import { useState, useEffect, useCallback } from 'react';
import { knockoutQuestions, validateAnswer } from '../../lib/algorithms/knockoutRules';
import type { KnockoutAnswers } from '../../types';

const STORAGE_KEY = 'resumevane_knockout';

// Check if we're running in a browser environment
const isBrowser = typeof window !== 'undefined' && typeof localStorage !== 'undefined';

// Lazy initializer for state - only accesses localStorage on client
const getInitialAnswers = (): KnockoutAnswers => {
  if (!isBrowser) return {};
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Failed to load knockout answers:', error);
  }
  return {};
};

export function KnockoutQuiz() {
  const [answers, setAnswers] = useState<KnockoutAnswers>(getInitialAnswers);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Save answers to localStorage whenever they change
  useEffect(() => {
    if (!isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    } catch (error) {
      console.error('Failed to save knockout answers:', error);
    }
  }, [answers]);

  const handleChange = useCallback((questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    
    // Clear error for this field when user starts typing/selecting
    setErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }, []);

  const handleBlur = useCallback((questionId: string) => {
    const question = knockoutQuestions.find((q) => q.id === questionId);
    if (!question) return;

    const value = answers[questionId] || '';
    if (!validateAnswer(questionId, value)) {
      setErrors((prev) => ({ ...prev, [questionId]: `${question.label} is required` }));
    }
  }, [answers]);

  return (
    <section id="knockout-quiz" className="space-y-4" aria-live="polite">
      <p id="knockout-heading" className="text-sm text-[var(--rv-ink-secondary)]">
        Answer these 5 questions to filter out roles that don't match your requirements.
      </p>

      <div className="space-y-4" role="group" aria-labelledby="knockout-heading">
        {knockoutQuestions.map((question) => {
          const value = answers[question.id] || '';
          const error = errors[question.id];
          const isRequired = question.required;

          return (
            <fieldset
              key={question.id}
              className="card p-4 space-y-3"
            >
              <legend className="text-sm font-medium text-[var(--rv-ink)] flex items-center gap-2">
                {question.label}
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full ${isRequired ? 'bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)]' : 'bg-[var(--rv-subtle)] text-[var(--rv-ink-secondary)]'}`}
                  aria-label={isRequired ? 'Required' : 'Optional'}
                >
                  {isRequired ? 'Apply' : 'Skip'}
                </span>
              </legend>

              <div className="space-y-2">
                {question.type === 'select' ? (
                  <select
                    id={question.id}
                    value={value}
                    onChange={(e) => handleChange(question.id, e.target.value)}
                    onBlur={() => handleBlur(question.id)}
                    aria-required={isRequired}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${question.id}-error` : undefined}
                    aria-label={question.label}
                    className={`input input-sm ${error ? 'input-error' : ''}`}
                  >
                    <option value="" disabled>
                      Select an option
                    </option>
                    {question.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="space-y-2" role="radiogroup" aria-required={isRequired} aria-invalid={!!error} aria-label={question.label}>
                    {question.options.map((option) => (
                      <label
                        key={option}
                        className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-[var(--rv-subtle)] transition-colors"
                      >
                        <input
                          type="radio"
                          id={`${question.id}-${option}`}
                          name={question.id}
                          value={option}
                          checked={value === option}
                          onChange={() => handleChange(question.id, option)}
                          onBlur={() => handleBlur(question.id)}
                          className="w-4 h-4 text-brand border-[var(--rv-border)] focus:ring-2 focus:ring-brand focus:ring-offset-2"
                        />
                        <span className="text-sm text-[var(--rv-ink)]">{option}</span>
                      </label>
                    ))}
                  </div>
                )}

                {error && (
                  <p id={`${question.id}-error`} className="text-sm text-red-600" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="text-xs text-[var(--rv-ink-muted)]">
        Answers are saved locally in your browser and never sent to our servers.
      </div>
    </section>
  );
}
