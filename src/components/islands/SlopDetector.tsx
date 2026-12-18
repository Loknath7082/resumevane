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
  'reveal-bridge': 'Reveal Bridges',
  'staged-opener': 'Staged Opener',
  'forced-triad': 'Forced Triads',
  'inflated-verb': 'Inflated Verbs',
  'sentence-structure': 'Sentence Structure',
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
        <p className="text-green-800 font-medium">No AI-slop patterns detected ✓</p>
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-live="polite" aria-label="AI-Slop Detection Results">
      <h3 className="text-lg font-semibold text-gray-900">AI-Slop Detection</h3>
      <ul className="space-y-2" role="list">
        {signals.map((signal, index) => (
          <li key={`${signal.type}-${index}`} className="relative">
            <div
              className={`inline-flex items-center px-3 py-2 rounded-lg border ${SIGNAL_COLORS[signal.type]}`}
              title={signal.message}
              aria-describedby={`signal-tooltip-${index}`}
            >
              <span className="font-medium">{SIGNAL_LABELS[signal.type]}</span>
              <span className="ml-2 px-2 py-0.5 text-xs font-bold rounded-full bg-white/50">
                {signal.count}
              </span>
            </div>
            <div id={`signal-tooltip-${index}`} className="sr-only">
              {signal.message}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}