'use client';

import { useState, useCallback, useEffect } from 'react';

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
      'Free checks run locally and drafts stay in your browser. Paid tailoring sends submitted resume text, job details and confirmed facts to an AI provider. ResumeVane keeps payment and credit records.',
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
      'Magic Pass includes 7 credits for ₹49, valid for one year. Save your private code to restore your pass.',
  },
  {
    id: 'free-features',
    question: 'Can I use this for free?',
    answer:
      'Yes. All core features, including PDF extraction, ATS X-Ray, keyword matching, buzzword & cliché detection, consistency check, smart prompts, and ATS-safe export, are free forever.',
  },
];

export function FaqConsole() {
  const [activeId, setActiveId] = useState<string | null>(FAQS.length > 0 ? FAQS[0]!.id : null);
  const [isMobile, setIsMobile] = useState<boolean>(false);

  // Detect mobile after mount to avoid SSR/client hydration mismatch
  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 768);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const handleItemClick = useCallback((id: string) => {
    setActiveId((prev) => (prev === id ? null : id));
  }, []);

  function handleKeydown(e: React.KeyboardEvent, index: number) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const next = FAQS[index + (e.key === 'ArrowDown' ? 1 : -1)];
    if (next) document.getElementById(`faq-tab-${next.id}`)?.focus();
  }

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
        <div className="space-y-2" role="group" aria-label="FAQ accordion">
          {FAQS.map((item, index) => {
            const expanded = isActive(item.id);
            return (
              <div
                key={item.id}
                className="overflow-hidden border border-[var(--rv-border)] rounded-xl bg-[var(--rv-card)]"
              >
                <button
                  type="button"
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
                  <div
                    hidden={!expanded}
                    id={`faq-panel-${item.id}`}
                    role="region"
                    aria-labelledby={`faq-tab-${item.id}`}
                    className="px-5 pb-4 text-[var(--rv-ink-secondary)] text-sm leading-relaxed"
                  >
                    <p>{item.answer}</p>
                  </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:gap-8">
          {/* Left: question buttons */}
          <div className="space-y-2 lg:space-y-3" role="group" aria-label="FAQ questions">
            {FAQS.map((item, index) => {
              const expanded = isActive(item.id);
              return (
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls="faq-answer"
                  id={`faq-tab-${item.id}`}
                  className={`w-full flex items-center justify-between px-4 py-3.5 text-left font-medium rounded-lg transition-all min-h-[44px] ${
                    expanded
                      ? 'bg-[var(--rv-brand-tint)] text-[var(--rv-brand-solid)] border border-[var(--rv-brand)] pl-4'
                      : 'text-[var(--rv-ink-secondary)] hover:bg-[var(--rv-subtle)] hover:text-[var(--rv-ink)] border border-transparent'
                  }`}
                  onClick={() => handleItemClick(item.id)}
                  onKeyDown={(e) => handleKeydown(e, index)}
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
          <div id="faq-answer" className="lg:col-start-2">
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
