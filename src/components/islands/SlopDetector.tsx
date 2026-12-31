'use client';

import { useEffect, useState } from 'react';
import { detectSlop } from '../../lib/algorithms/slopRules';
import type { SlopSignal } from '../../lib/algorithms/slopRules';
import type { ParsedResume } from '../../lib/analysis/resumeParser';

interface SlopDetectorProps {
  text: string;
  parsedResume?: ParsedResume;
}

const SIGNAL_COLORS: Record<SlopSignal['type'], string> = {
  // Warm editorial palette: amber for cautions, red for issues, neutral warm
  // for informational signals. No blue / indigo / purple / neon lime.
  'em-dash': 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
  'buzzword': 'bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)]',
  'reveal-bridge': 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
  'staged-opener': 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
  'forced-triad': 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
  'inflated-verb': 'bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)]',
  'sentence-structure': 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
  'passive-duty': 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
  'ai-cliche': 'bg-[var(--rv-danger-bg)] border border-[var(--rv-danger)]/30 text-[var(--rv-danger)]',
  'missing-metrics': 'bg-[var(--rv-subtle)] border border-[var(--rv-border)]/50 text-[var(--rv-ink-secondary)]',
  'repeated-verbs': 'bg-[var(--rv-warning-bg)] border border-[var(--rv-warning)]/30 text-[var(--rv-warning)]',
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

export function SlopDetector({ text, parsedResume }: SlopDetectorProps) {
  const [signals, setSignals] = useState<SlopSignal[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  useEffect(() => {
    // Pass the parsed resume so missing-metrics / repeated-verbs signals use
    // continuation-merged logical bullets (e.g. "Aho-Corasick...", "customer
    // coordination, and daily ledger reporting.") instead of raw physical
    // lines that end mid-sentence ("Aho-", "customer coordination,").
    const detected = detectSlop(text, parsedResume);
    setSignals(detected);
  }, [text, parsedResume]);

  if (signals.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 text-[var(--rv-success)]" aria-live="polite">
        <p className="font-medium">No robotic phrases or clichés detected ✓</p>
        <p className="text-sm mt-1 text-[var(--rv-ink-secondary)]">Your resume reads clean and specific.</p>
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
                      <li key={i} className="text-sm text-[var(--rv-success)] bg-[var(--rv-success-bg)] border border-[var(--rv-success)]/30 rounded px-2 py-1">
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
