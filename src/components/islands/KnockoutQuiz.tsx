'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { knockoutQuestions, validateAnswer } from '../../lib/algorithms/knockoutRules';
import type { KnockoutAnswers } from '../../types';

const STORAGE_KEY = 'resumevane_knockout';

export function KnockoutQuiz() {
  const [answers, setAnswers] = useState<KnockoutAnswers>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  // Load answers from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setAnswers(JSON.parse(stored));
      }
    } catch (error) {
      console.error('Failed to load knockout answers:', error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Save answers to localStorage whenever they change
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
      } catch (error) {
        console.error('Failed to save knockout answers:', error);
      }
    }
  }, [answers, isLoaded]);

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

  if (!isLoaded) {
    return (
      <section id="knockout-quiz" className="space-y-4" aria-live="polite">
        <h3 className="text-lg font-semibold text-gray-900">Indian Market Knockout</h3>
        <div className="text-sm text-gray-600" role="status">Loading preferences…</div>
      </section>
    );
  }

  return (
    <section id="knockout-quiz" className="space-y-4" aria-live="polite">
      <h3 className="text-lg font-semibold text-gray-900">Indian Market Knockout</h3>
      <p className="text-sm text-gray-600">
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
              className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-3"
            >
              <legend className="text-sm font-medium text-gray-900 flex items-center gap-2">
                {question.label}
                <span
                  className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                    isRequired
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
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
                    className={`w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-brand ${
                      error ? 'border-red-500' : 'border-gray-300'
                    }`}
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
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <input
                          type="radio"
                          id={`${question.id}-${option}`}
                          name={question.id}
                          value={option}
                          checked={value === option}
                          onChange={() => handleChange(question.id, option)}
                          onBlur={() => handleBlur(question.id)}
                          className="w-4 h-4 text-brand border-gray-300 focus:ring-2 focus:ring-brand focus:ring-offset-2"
                        />
                        <span className="text-sm text-gray-900">{option}</span>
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

      <div className="text-xs text-gray-500">
        Answers are saved locally in your browser and never sent to our servers.
      </div>
    </section>
  );
}