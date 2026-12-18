'use client';

import { useCallback } from 'react';
import type { KeyboardEvent } from 'react';

interface ToneSelectorProps {
  onSelect: (tone: 'fresher' | 'junior' | 'senior') => void;
  selected?: 'fresher' | 'junior' | 'senior';
  disabled?: boolean;
}

const TONE_OPTIONS = [
  {
    value: 'fresher' as const,
    label: 'Fresher (0 years)',
    description: 'Focus on academic projects, internships, coursework, and learning potential',
  },
  {
    value: 'junior' as const,
    label: 'Junior (0-2 years)',
    description: 'Focus on early career contributions, specific skills, and growth trajectory',
  },
  {
    value: 'senior' as const,
    label: 'Senior (3+ years)',
    description: 'Focus on leadership, architecture, business impact, and mentorship',
  },
] as const;

export function ToneSelector({ onSelect, selected, disabled = false }: ToneSelectorProps) {
  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>, value: 'fresher' | 'junior' | 'senior') => {
    if (disabled) return;
    
    const values = ['fresher', 'junior', 'senior'] as const;
    const currentIndex = values.indexOf(value);
    
    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % values.length;
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + values.length) % values.length;
      e.preventDefault();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(value);
      return;
    }
    
    if (nextIndex !== currentIndex) {
      // Focus will move to next radio via browser default
    }
  }, [onSelect, disabled]);

  return (
    <fieldset className="space-y-3" disabled={disabled} aria-label="Select experience level">
      <legend className="text-lg font-semibold text-gray-900 mb-2">
        Experience Level
      </legend>
      <div className="space-y-2" role="radiogroup" aria-label="Select experience level">
        {TONE_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`flex items-start space-x-3 p-4 border rounded-xl cursor-pointer transition-all ${
              selected === option.value
                ? 'border-brand bg-brand/5'
                : 'border-gray-200 hover:bg-gray-50'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <input
              type="radio"
              name="experienceLevel"
              value={option.value}
              checked={selected === option.value}
              onChange={() => !disabled && onSelect(option.value)}
              onKeyDown={(e) => handleKeyDown(e, option.value)}
              disabled={disabled}
              className="mt-1 w-4 h-4 text-brand border-gray-300 focus:ring-2 focus:ring-brand focus:ring-offset-2"
              aria-label={option.label}
            />
            <div className="flex-1 min-w-0">
              <span className="font-medium text-gray-900 block">{option.label}</span>
              <p className="text-xs text-gray-500 mt-0.5">{option.description}</p>
            </div>
            {selected === option.value && (
              <svg 
                className="w-5 h-5 text-brand flex-shrink-0" 
                fill="currentColor" 
                viewBox="0 0 20 20" 
                aria-hidden="true"
              >
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}