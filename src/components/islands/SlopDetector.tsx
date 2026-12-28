'use client';

import { useEffect, useState } from 'react';
import { detectSlop } from '../../lib/algorithms/slopRules';
import type { SlopSignal } from '../../lib/algorithms/slopRules';

interface SlopDetectorProps {
  text: string;
}

const SIGNAL_COLORS: Record<SlopSignal['type'], string> = {
  'em-dash': 'bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-400 border-amber-300 dark:border-amber-500/30',
  'buzzword': 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-400 border-red-300 dark:border-red-500/30',
  'reveal-bridge': 'bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-400 border-orange-300 dark:border-orange-500/30',
  'staged-opener': 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-400 border-yellow-300 dark:border-yellow-500/30',
  'forced-triad': 'bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-400 border-purple-300 dark:border-purple-500/30',
  'inflated-verb': 'bg-pink-100 dark:bg-pink-900/30 text-pink-800 dark:text-pink-400 border-pink-300 dark:border-pink-500/30',
  'sentence-structure': 'bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-400 border-blue-300 dark:border-blue-500/30',
  'passive-duty': 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-400 border-indigo-300 dark:border-indigo-500/30',
  'ai-cliche': 'bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-400 border-rose-300 dark:border-rose-500/30',
  'missing-metrics': 'bg-teal-100 dark:bg-teal-900/30 text-teal-800 dark:text-teal-400 border-teal-300 dark:border-teal-500/30',
  'repeated-verbs': 'bg-lime-100 dark:bg-lime-900/30 text-lime-800 dark:text-lime-400 border-lime-300 dark:border-lime-500/30',
};

const SIGNAL_LABELS: Record<SlopSignal['type'], string> = {
  'em-dash': 'Em-dash Overuse',
  'buzzword': 'Buzzwords',
  'reveal-bridge': 'Reveal Phrases',
  'staged-opener': 'Staged Openers',
  'forced-triad': 'Forced Lists of Three',
  'inflated-verb': 'Inflated Verbs',
  'sentence-structure': 'Repetitive Structure',
  'passive-duty': 'Passive Duty Phrases',
  'ai-cliche': 'AI Clichés & Inflated Adjectives',
  'missing-metrics': 'Bullets Missing Metrics',
  'repeated-verbs': 'Repeated Opening Verbs',
};

const SIGNAL_EXPLANATIONS: Record<SlopSignal['type'], string> = {
  'em-dash': 'Too many em-dashes (long dash) can make writing feel disjointed. Use commas or periods instead.',
  'buzzword': 'Buzzwords like "synergy", "leverage", "disrupt" dilute your impact. Use concrete verbs.',
  'reveal-bridge': 'Phrases like "not only... but also", "it\'s not X, it\'s Y" read as filler. Be direct.',
  'staged-opener': 'Openers like "In today\'s world", "As a professional" add no value. Start with your point.',
  'forced-triad': 'Lists of exactly three items often feel manufactured. Vary your list lengths naturally.',
  'inflated-verb': 'Verbs like "spearheaded", "orchestrated", "revolutionized" can sound inflated. Use "led", "built", "improved".',
  'sentence-structure': 'Repeating the same sentence pattern makes writing robotic. Mix short and long sentences.',
  'passive-duty': 'Phrases like "handled", "worked on", "responsible for" describe duties, not achievements. Use ownership verbs.',
  'ai-cliche': 'Words like "synergy", "results-driven", "detail-oriented", "passionate" are generic AI filler. Be specific.',
  'missing-metrics': 'Bullets without numbers, percentages, or counts lack evidence. Add measurable outcomes.',
  'repeated-verbs': 'Starting multiple bullets with the same verb reads as templated. Vary your action verbs.',
};

// Strip stray leading/trailing table pipes from quoted lines so "| |" artifacts
// never render in Missing Dates / SlopDetector callouts.
function stripTablePipes(text: string): string {
  return text
    .replace(/^\s*(\|\s*)+/, '')
    .replace(/(\s*\|)+\s*$/, '');
}

export function SlopDetector({ text }: SlopDetectorProps) {
  const [signals, setSignals] = useState<SlopSignal[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  useEffect(() => {
    const detected = detectSlop(text);
    setSignals(detected);
  }, [text]);

  if (signals.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-[var(--rv-border)] dark:border-emerald-500/20" aria-live="polite">
        <p className="text-emerald-800 dark:text-emerald-400 font-medium">No robotic phrases or clichés detected ✓</p>
        <p className="text-emerald-700 dark:text-emerald-300 text-sm mt-1">Your resume reads clean and specific.</p>
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-live="polite" aria-label="Weak & Robotic Phrase Detection Results">
      <p className="text-sm text-[var(--rv-ink-muted)]">
        These patterns can make your resume sound generic or AI-generated. Click a card to see matched phrases, the exact line from your resume, and stronger alternatives.
      </p>
      <ul className="space-y-2" role="list">
        {signals.map((signal, index) => (
          <li key={`${signal.type}-${index}`} className="rounded-lg border border-[var(--rv-border)] bg-[var(--rv-card)] dark:bg-[var(--rv-card-elevated)]/50 overflow-hidden">
            <button
              type="button"
              onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
              className={`w-full text-left p-4 rounded-lg border ${SIGNAL_COLORS[signal.type]} hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent cursor-pointer`}
              aria-expanded={expandedIndex === index}
              aria-controls={`signal-details-${index}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{SIGNAL_LABELS[signal.type]}</span>
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-[var(--rv-card)] dark:bg-[var(--rv-card-elevated)]/50">
                    {signal.count}
                  </span>
                </div>
                <svg className={`w-5 h-5 text-current opacity-70 flex-shrink-0 transition-transform ${expandedIndex === index ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>
            <div
              id={`signal-details-${index}`}
              className={`mt-2 pl-7 pr-4 pb-4 text-sm text-[var(--rv-ink-muted)] border-l-2 border-current/30 transition-all duration-200 ${expandedIndex === index ? 'max-h-96 overflow-y-auto opacity-100' : 'max-h-0 opacity-0 overflow-hidden'}`}
              role="region"
              aria-label={`${SIGNAL_LABELS[signal.type]} explanation`}
            >
              <p className="mb-3">{SIGNAL_EXPLANATIONS[signal.type]}</p>
              
              {/* Show exact matching line from resume with flagged phrase highlighted */}
              {signal.contextLines && signal.contextLines.length > 0 && (
                <div className="space-y-2">
                  <h5 className="font-medium text-[var(--rv-ink)] text-sm">Found in your resume:</h5>
                  <ul className="space-y-1.5">
                    {signal.contextLines.slice(0, 10).map((contextLine, i) => (
                      <li key={i} className="font-mono text-xs rounded px-2 py-1.5 border border-current/20 bg-[var(--rv-card)] dark:bg-[var(--rv-card-elevated)]/50 break-words whitespace-normal max-w-full">
                        <div className="flex flex-col gap-1.5">
                          <span className="break-words whitespace-normal">{stripTablePipes(contextLine)}</span>
                          {signal.matchedPhrases && signal.matchedPhrases[i] && (
                            <span className="inline-block text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-md bg-current/10 text-current border border-current/20 break-words whitespace-normal max-w-full">
                              Flagged: "{stripTablePipes(signal.matchedPhrases[i])}"
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                    {signal.contextLines.length > 10 && (
                      <li className="text-xs text-[var(--rv-ink-muted)]">+ {signal.contextLines.length - 10} more</li>
                    )}
                  </ul>
                </div>
              )}
              
              {signal.matchedPhrases && signal.matchedPhrases.length > 0 && !signal.contextLines && (
                <div className="space-y-2">
                  <h5 className="font-medium text-[var(--rv-ink)] text-sm">Found in your resume:</h5>
                  <ul className="space-y-1.5">
                    {signal.matchedPhrases.slice(0, 10).map((phrase, i) => (
                      <li key={i} className="font-mono text-xs rounded px-2 py-1 border border-current/20 bg-[var(--rv-card)] dark:bg-[var(--rv-card-elevated)]/50">
                        {stripTablePipes(phrase.length > 100 ? phrase.slice(0, 100) + '…' : phrase)}
                      </li>
                    ))}
                    {signal.matchedPhrases.length > 10 && (
                      <li className="text-xs text-[var(--rv-ink-muted)]">+ {signal.matchedPhrases.length - 10} more</li>
                    )}
                  </ul>
                </div>
              )}
              
              {signal.strongerAlternatives && signal.strongerAlternatives.length > 0 && (
                <div className="mt-3 space-y-2">
                  <h5 className="font-medium text-[var(--rv-ink)] text-sm">Stronger alternatives:</h5>
                  <ul className="space-y-1.5">
                    {signal.strongerAlternatives.map((alt, i) => (
                      <li key={i} className="text-sm text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/35 px-2 py-1 rounded border border-[var(--rv-border)] dark:border-emerald-500/20">
                        {alt}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}