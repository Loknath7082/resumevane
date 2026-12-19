'use client';

import { useEffect, useState } from 'react';
import { detectSlop } from '../../lib/algorithms/slopRules';
import type { SlopSignal } from '../../lib/algorithms/slopRules';

interface SlopDetectorProps {
  text: string;
}

const SIGNAL_COLORS: Record<SlopSignal['type'], string> = {
  'em-dash': 'bg-amber-100 text-amber-800 border-amber-300',
  'buzzword': 'bg-red-100 text-red-800 border-red-300',
  'reveal-bridge': 'bg-orange-100 text-orange-800 border-orange-300',
  'staged-opener': 'bg-yellow-100 text-yellow-800 border-yellow-300',
  'forced-triad': 'bg-purple-100 text-purple-800 border-purple-300',
  'inflated-verb': 'bg-pink-100 text-pink-800 border-pink-300',
  'sentence-structure': 'bg-blue-100 text-blue-800 border-blue-300',
};

const SIGNAL_LABELS: Record<SlopSignal['type'], string> = {
  'em-dash': 'Em-dash Overuse',
  'buzzword': 'Buzzwords',
  'reveal-bridge': 'Reveal Phrases',
  'staged-opener': 'Staged Openers',
  'forced-triad': 'Forced Lists of Three',
  'inflated-verb': 'Inflated Verbs',
  'sentence-structure': 'Repetitive Structure',
};

const SIGNAL_EXPLANATIONS: Record<SlopSignal['type'], string> = {
  'em-dash': 'Too many em-dashes (—) can make writing feel disjointed. Use commas or periods instead.',
  'buzzword': 'Buzzwords like "synergy", "leverage", "disrupt" dilute your impact. Use concrete verbs.',
  'reveal-bridge': 'Phrases like "not only... but also", "it\'s not X, it\'s Y" read as filler. Be direct.',
  'staged-opener': 'Openers like "In today\'s world", "As a professional" add no value. Start with your point.',
  'forced-triad': 'Lists of exactly three items often feel manufactured. Vary your list lengths naturally.',
  'inflated-verb': 'Verbs like "spearheaded", "orchestrated", "revolutionized" can sound inflated. Use "led", "built", "improved".',
  'sentence-structure': 'Repeating the same sentence pattern makes writing robotic. Mix short and long sentences.',
};

export function SlopDetector({ text }: SlopDetectorProps) {
  const [signals, setSignals] = useState<SlopSignal[]>([]);

  useEffect(() => {
    const detected = detectSlop(text);
    setSignals(detected);
  }, [text]);

  if (signals.length === 0) {
    return (
      <div className="p-4 bg-green-50 border border-green-200 rounded-lg" aria-live="polite">
        <p className="text-green-800 font-medium">No robotic phrases or clichés detected ✓</p>
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-live="polite" aria-label="Robotic Phrase Detection Results">
      <p className="text-sm text-gray-600">
        These patterns can make your resume sound generic or AI-generated. Click a card to see details.
      </p>
      <ul className="space-y-2" role="list">
        {signals.map((signal, index) => (
          <li key={`${signal.type}-${index}`} className="relative">
            <button
              type="button"
              className={`w-full text-left p-4 rounded-lg border ${SIGNAL_COLORS[signal.type]} hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent`}
              aria-expanded="false"
              aria-controls={`signal-details-${index}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{SIGNAL_LABELS[signal.type]}</span>
                  <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-white/50">
                    {signal.count}
                  </span>
                </div>
                <svg className="w-5 h-5 text-current opacity-70 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>
            <div
              id={`signal-details-${index}`}
              className="mt-2 pl-7 pr-4 pb-4 text-sm text-gray-600 border-l-2 border-current/30"
              role="region"
              aria-label={`${SIGNAL_LABELS[signal.type]} explanation`}
            >
              {SIGNAL_EXPLANATIONS[signal.type]}
              {signal.message && (
                <>
                  <br />
                  <span className="font-mono text-xs bg-white/50 px-1.5 py-0.5 rounded">{signal.message}</span>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}