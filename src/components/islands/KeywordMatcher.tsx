'use client';

import { useCallback } from 'react';

interface KeywordMatcherProps {
  resumeText: string;
  jdText: string;
  matchedKeywords: Array<{ keyword: string; count: number }>;
  missingKeywords: string[];
  isProcessing: boolean;
  onHighlightKeyword: (keyword: string) => void;
}

export function KeywordMatcher({
  resumeText,
  jdText,
  matchedKeywords,
  missingKeywords,
  isProcessing,
  onHighlightKeyword,
}: KeywordMatcherProps) {
  const handleHighlight = useCallback((keyword: string) => {
    onHighlightKeyword(keyword);
  }, [onHighlightKeyword]);

  if (isProcessing) {
    return (
      <section id="keyword-match" className="space-y-4" aria-live="polite">
        <h3 className="text-lg font-semibold text-[var(--rv-ink)]">Keyword Match</h3>
        <div className="text-sm text-[var(--rv-ink-muted)]" role="status">Analyzing keywords…</div>
      </section>
    );
  }

  if (!jdText.trim() || !resumeText.trim()) {
    return (
      <section id="keyword-match" className="space-y-4" aria-live="polite">
        <h3 className="text-lg font-semibold text-[var(--rv-ink)]">Keyword Match</h3>
        <p className="text-[var(--rv-ink-muted)] text-center py-8">
          Paste a job description to see keyword matches.
        </p>
      </section>
    );
  }

  return (
    <section id="keyword-match" className="space-y-4" aria-live="polite">
      <h3 className="text-lg font-semibold text-[var(--rv-ink)]">Keyword Match</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Matched Keywords */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Matched ({matchedKeywords.length})
          </h4>
          {matchedKeywords.length > 0 ? (
            <ul className="space-y-2" role="list" aria-label="Matched keywords">
              {matchedKeywords.map(({ keyword, count }) => (
                <li key={keyword} className="flex items-center justify-between p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-[var(--rv-border)] dark:border-emerald-500/20">
                  <span className="text-sm font-mono text-emerald-800 dark:text-emerald-400">{keyword}</span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
                      {count}x
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--rv-ink-muted)] py-4 text-center">No matched keywords found</p>
          )}
        </div>

        {/* Missing Keywords */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-red-600 dark:text-red-400 flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Missing ({missingKeywords.length})
          </h4>
          {missingKeywords.length > 0 ? (
            <ul className="space-y-2" role="list" aria-label="Missing keywords">
              {missingKeywords.map((keyword) => (
                <li key={keyword} className="flex items-center justify-between p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-[var(--rv-border)] dark:border-red-500/20">
                  <span className="text-sm font-mono text-red-800 dark:text-red-400">{keyword}</span>
                  <button
                    type="button"
                    onClick={() => handleHighlight(keyword)}
                    className="btn-secondary text-xs px-3 py-1.5"
                    aria-label={`Highlight "${keyword}" in resume`}
                  >
                    Highlight
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--rv-ink-muted)] py-4 text-center">All keywords matched!</p>
          )}
        </div>
      </div>
    </section>
  );
}