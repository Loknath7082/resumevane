'use client';

import { useState, useCallback, useEffect, useRef } from 'react';

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    id: 'data-storage',
    question: 'Is my data stored?',
    answer:
      'Free ATS checks run 100% locally in your browser — your resume text never leaves your device. The optional paid AI Tailor transmits your resume and job description only to generate tailored bullets, and ResumeVane stores nothing on its servers.',
  },
  {
    id: 'cookies-tracking',
    question: 'Do you use cookies or tracking?',
    answer:
      'No cookies, no analytics, no third-party trackers. See our Privacy Policy.',
  },
  {
    id: 'magic-pass',
    question: 'How does Magic Pass work?',
    answer:
      'Magic Pass is a 7-credit pack (₹49) with no signup and no expiry. Credits are stored locally in your browser via IndexedDB.',
  },
  {
    id: 'free-features',
    question: 'Can I use this for free?',
    answer:
      'Yes. All core features — PDF extraction, ATS X-Ray, keyword matching, buzzword & cliché detection, consistency check, smart prompts, and ATS-safe export — are free forever.',
  },
];

export function FaqConsole() {
  const [activeId, setActiveId] = useState<string | null>(FAQS.length > 0 ? FAQS[0]!.id : null);
  const [focusIndex, setFocusIndex] = useState<number>(0);
  const [isMobile, setIsMobile] = useState<boolean>(false);

  // Keep focus index in sync with active item on desktop
  useEffect(() => {
    const idx = FAQS.findIndex((f) => f.id === activeId);
    if (idx >= 0) setFocusIndex(idx);
  }, [activeId]);

  // Detect mobile after mount to avoid SSR/client hydration mismatch
  useEffect(() => {
    setIsMobile(typeof window !== 'undefined' && window.innerWidth < 768);
  }, []);

  const handleItemClick = useCallback((id: string) => {
    setActiveId((prev) => (prev === id ? null : id));
  }, []);

  const handleKeydown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setFocusIndex((prev) => Math.min(prev + 1, FAQS.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusIndex((prev) => Math.max(prev - 1, 0));
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          handleItemClick(FAQS[index]!.id);
          break;
        default:
          break;
      }
    },
    [handleItemClick]
  );

  const isActive = (id: string) => activeId === id;
  const activeItem = FAQS.find((f) => f.id === activeId);

  return (
    <section className="card-3d p-6 lg:p-8" aria-labelledby="faq-heading">
      <div className="mb-6 lg:mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--rv-brand)] mb-2">
          FREQUENTLY ASKED QUESTIONS
        </p>
        <h2 id="faq-heading" className="text-2xl font-bold text-[var(--rv-ink)] tracking-tight">
          FAQ
        </h2>
      </div>

      {isMobile ? (
        <div className="space-y-2" role="tablist" aria-label="FAQ accordion">
          {FAQS.map((item, index) => {
            const expanded = isActive(item.id);
            return (
              <div
                key={item.id}
                className="overflow-hidden border border-[var(--rv-border)] rounded-xl bg-[var(--rv-card)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-expanded={expanded}
                  aria-controls={`faq-panel-${item.id}`}
                  id={`faq-tab-${item.id}`}
                  className={`w-full flex items-center justify-between px-5 py-4 text-left text-base font-medium transition-colors ${
                    expanded
                      ? 'bg-[var(--rv-brand-tint)] text-[var(--rv-brand-solid)] border-b border-[var(--rv-border)]'
                      : 'text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] hover:text-[var(--rv-ink)]'
                  }`}
                  onClick={() => handleItemClick(item.id)}
                  onKeyDown={(e) => handleKeydown(e, index)}
                  tabIndex={focusIndex === index ? 0 : -1}
                >
                  <span className="relative z-10">{item.question}</span>
                  <svg
                    className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-180' : ''
                    } text-[var(--rv-brand)]`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {expanded && (
                  <div
                    id={`faq-panel-${item.id}`}
                    role="region"
                    aria-labelledby={`faq-tab-${item.id}`}
                    className="px-5 pb-4 text-[var(--rv-ink-secondary)] text-sm leading-relaxed"
                  >
                    <p>{item.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-8">
          {/* Left: question buttons */}
          <div className="space-y-2 lg:space-y-3" role="tablist" aria-label="FAQ questions">
            {FAQS.map((item, index) => {
              const expanded = isActive(item.id);
              return (
                <button
                  type="button"
                  role="tab"
                  aria-expanded={expanded}
                  aria-controls={`faq-panel-${item.id}`}
                  id={`faq-tab-${item.id}`}
                  className={`w-full flex items-center justify-between px-4 py-3.5 text-left font-medium rounded-lg transition-all min-h-[44px] ${
                    expanded
                      ? 'bg-[var(--rv-brand-tint)] text-[var(--rv-brand-solid)] border border-[var(--rv-brand)] pl-4'
                      : 'text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] hover:text-[var(--rv-ink)] border border-transparent'
                  }`}
                  onClick={() => handleItemClick(item.id)}
                  onKeyDown={(e) => handleKeydown(e, index)}
                  tabIndex={focusIndex === index ? 0 : -1}
                >
                  <span className="relative z-10 truncate">{item.question}</span>
                  <svg
                    className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                      expanded ? 'rotate-180' : ''
                    } text-[var(--rv-brand)] flex-shrink-0`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              );
            })}
          </div>

          {/* Right: elevated answer panel */}
          <div className="lg:col-start-2">
            {activeId ? (
              <div
                className="card-3d p-6 lg:p-8 h-full"
                role="region"
                aria-labelledby="faq-answer-heading"
              >
                <h3 id="faq-answer-heading" className="text-lg font-semibold text-[var(--rv-ink)] mb-3">
                  {activeItem?.question}
                </h3>
                <p className="text-[var(--rv-ink-secondary)] leading-relaxed">
                  {activeItem?.answer}
                </p>
              </div>
            ) : (
              <div className="card-3d p-6 lg:p-8 h-full flex items-center justify-center">
                <p className="text-[var(--rv-ink-muted)] text-sm italic">
                  Select a question on the left to see the answer.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
