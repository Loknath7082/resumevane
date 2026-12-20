'use client';

import { useState, useCallback } from 'react';

interface ConsistencyCheckProps {
  resumeText: string;
}

interface CheckResult {
  source: 'linkedin' | 'github' | 'portfolio';
  status: 'verified' | 'partial' | 'failed' | 'skipped';
  details: string;
  matches: string[];
  mismatches: string[];
}

export function ConsistencyCheck({ resumeText }: ConsistencyCheckProps) {
  const [linkedinText, setLinkedinText] = useState('');
  const [githubText, setGithubText] = useState('');
  const [portfolioText, setPortfolioText] = useState('');
  const [results, setResults] = useState<CheckResult[]>([]);
  const [loading, setLoading] = useState<{ linkedin?: boolean; github?: boolean; portfolio?: boolean }>({});

  const extractKeywords = (text: string): string[] => {
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 3);
    return [...new Set(words)];
  };

  const compareSources = (resumeKeywords: string[], sourceKeywords: string[]) => {
    const matches = resumeKeywords.filter(kw => sourceKeywords.some(sk => sk.includes(kw) || kw.includes(sk)));
    const mismatches = resumeKeywords.filter(kw => !sourceKeywords.some(sk => sk.includes(kw) || kw.includes(sk)));
    return { matches, mismatches };
  };

  const checkSource = useCallback((source: 'linkedin' | 'github' | 'portfolio', sourceText: string) => {
    if (!sourceText.trim()) return;
    setLoading(prev => ({ ...prev, [source]: true }));
    
    try {
      const resumeKeywords = extractKeywords(resumeText);
      const sourceKeywords = extractKeywords(sourceText);
      const { matches, mismatches } = compareSources(resumeKeywords, sourceKeywords);

      const status = matches.length > mismatches.length ? 'verified' : matches.length > 0 ? 'partial' : 'failed';
      const sourceLabels = { linkedin: 'LinkedIn', github: 'GitHub', portfolio: 'Portfolio' };
      
      setResults(prev => {
        const filtered = prev.filter(r => r.source !== source);
        return [...filtered, {
          source,
          status,
          details: `Compared against pasted ${sourceLabels[source]} text (${sourceText.length} chars)`,
          matches: matches.slice(0, 10),
          mismatches: mismatches.slice(0, 10),
        }];
      });
    } catch (error) {
      setResults(prev => {
        const filtered = prev.filter(r => r.source !== source);
        return [...filtered, {
          source,
          status: 'failed',
          details: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          matches: [],
          mismatches: [],
        }];
      });
    } finally {
      setLoading(prev => ({ ...prev, [source]: false }));
    }
  }, [resumeText, extractKeywords, compareSources]);

  const checkLinkedIn = useCallback(() => {
    checkSource('linkedin', linkedinText);
  }, [linkedinText, checkSource]);

  const checkGitHub = useCallback(() => {
    checkSource('github', githubText);
  }, [githubText, checkSource]);

  const checkPortfolio = useCallback(() => {
    checkSource('portfolio', portfolioText);
  }, [portfolioText, checkSource]);

  const runAllChecks = () => {
    checkLinkedIn();
    checkGitHub();
    checkPortfolio();
  };

  const getStatusColor = (status: CheckResult['status']) => {
    switch (status) {
      case 'verified': return 'badge-success';
      case 'partial': return 'badge-warning';
      case 'failed': return 'badge-error';
      default: return 'badge-neutral';
    }
  };

  const getStatusLabel = (status: CheckResult['status']) => {
    switch (status) {
      case 'verified': return 'Consistent';
      case 'partial': return 'Partial Match';
      case 'failed': return 'Mismatch';
      default: return 'Skipped';
    }
  };

  return (
    <section className="space-y-4 scroll-mt-24" aria-live="polite" aria-label="Profile Consistency Check">

      <div className="space-y-4 p-4 rounded-lg bg-[var(--rv-subtle)] dark:bg-[var(--rv-card-elevated)]">
        <h4 className="font-medium text-[var(--rv-ink)]">Paste Profile Text to Compare (runs 100% locally, no network calls)</h4>

        <div className="space-y-4">
          <div>
            <label htmlFor="linkedin-input" className="label">
              LinkedIn Headline &amp; About Text <span className="text-[var(--rv-ink-muted)] font-normal">(optional)</span>
            </label>
            <textarea
              id="linkedin-input"
              value={linkedinText}
              onChange={e => setLinkedinText(e.target.value)}
              placeholder="Paste your LinkedIn headline &amp; about text here..."
              className="textarea text-sm font-mono min-h-[100px]"
              rows={4}
            />
            <button
              onClick={checkLinkedIn}
              disabled={loading.linkedin || !linkedinText.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.linkedin ? 'Checking...' : 'Check LinkedIn'}
            </button>
          </div>

          <div>
            <label htmlFor="github-input" className="label">
              GitHub Bio / README Text <span className="text-[var(--rv-ink-muted)] font-normal">(optional)</span>
            </label>
            <textarea
              id="github-input"
              value={githubText}
              onChange={e => setGithubText(e.target.value)}
              placeholder="Paste your GitHub profile bio, README, or repo descriptions here..."
              className="textarea text-sm font-mono min-h-[100px]"
              rows={4}
            />
            <button
              onClick={checkGitHub}
              disabled={loading.github || !githubText.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.github ? 'Checking...' : 'Check GitHub'}
            </button>
          </div>

          <div>
            <label htmlFor="portfolio-input" className="label">
              Portfolio / Personal Site Bio Text <span className="text-[var(--rv-ink-muted)] font-normal">(optional)</span>
            </label>
            <textarea
              id="portfolio-input"
              value={portfolioText}
              onChange={e => setPortfolioText(e.target.value)}
              placeholder="Paste your portfolio/about page bio text here..."
              className="textarea text-sm font-mono min-h-[100px]"
              rows={4}
            />
            <button
              onClick={checkPortfolio}
              disabled={loading.portfolio || !portfolioText.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.portfolio ? 'Checking...' : 'Check Portfolio'}
            </button>
          </div>
        </div>

        <button
          onClick={runAllChecks}
          disabled={loading.linkedin || loading.github || loading.portfolio}
          className="btn-primary w-full relative z-10"
        >
          <span>Run All Checks</span>
        </button>
      </div>

      {results.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium text-[var(--rv-ink)]">Results</h4>
          {results.map((result, index) => (
            <div key={`${result.source}-${index}`} className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium capitalize">{result.source}</span>
                <span className={getStatusColor(result.status)}>
                  {getStatusLabel(result.status)}
                </span>
              </div>
              <p className="text-sm text-[var(--rv-ink-muted)] mb-2">{result.details}</p>

              {result.matches.length > 0 && (
                <div className="mb-2">
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Matches: </span>
                  <span className="text-xs text-[var(--rv-ink-muted)]">{result.matches.join(', ')}</span>
                </div>
              )}

              {result.mismatches.length > 0 && (
                <div>
                  <span className="text-xs font-medium text-red-700 dark:text-red-400">Potential Mismatches: </span>
                  <span className="text-xs text-[var(--rv-ink-muted)]">{result.mismatches.join(', ')}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {results.length === 0 && (
        <p className="text-[var(--rv-ink-muted)] text-center py-4">Paste profile text above and run checks to see consistency results.</p>
      )}
    </section>
  );
}