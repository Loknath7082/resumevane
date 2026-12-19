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

function parseHtml(html: string): Document {
  const parser = new DOMParser();
  return parser.parseFromString(html, 'text/html');
}

function extractTextFromSelectors(doc: Document, selectors: string[]): string {
  for (const selector of selectors) {
    const element = doc.querySelector(selector);
    if (element && element.textContent?.trim()) {
      return element.textContent.trim();
    }
  }
  return '';
}

function extractMetaContent(doc: Document, selectors: string[]): string {
  for (const selector of selectors) {
    const element = doc.querySelector(selector);
    if (element) {
      const content = element.getAttribute('content');
      if (content?.trim()) {
        return content.trim();
      }
    }
  }
  return '';
}

export function ConsistencyCheck({ resumeText }: ConsistencyCheckProps) {
  const [linkedinHtml, setLinkedinHtml] = useState('');
  const [githubUsername, setGithubUsername] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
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

  const checkLinkedIn = useCallback(async () => {
    if (!linkedinHtml.trim()) return;
    setLoading(prev => ({ ...prev, linkedin: true }));
    try {
      const doc = parseHtml(linkedinHtml);

      const headlineSelectors = [
        'h1.top-card-layout__headline',
        'h1.text-heading-xlarge',
        '.top-card-layout__headline',
        'div.top-card-layout__headline',
      ];
      const headline = extractTextFromSelectors(doc, headlineSelectors);

      const aboutSelectors = [
        'div.about__summary',
        'section.about div.pv-about__summary-text',
        '.pv-about__summary-text',
        'section.about',
      ];
      const about = extractTextFromSelectors(doc, aboutSelectors);

      const resumeKeywords = extractKeywords(resumeText);
      const linkedinKeywords = extractKeywords(`${headline} ${about}`);
      const { matches, mismatches } = compareSources(resumeKeywords, linkedinKeywords);

      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'linkedin');
        return [...filtered, {
          source: 'linkedin',
          status: matches.length > mismatches.length ? 'verified' : matches.length > 0 ? 'partial' : 'failed',
          details: `Headline: ${headline || 'Not found'}. About: ${about.substring(0, 100)}...`,
          matches: matches.slice(0, 10),
          mismatches: mismatches.slice(0, 10),
        }];
      });
    } catch (error) {
      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'linkedin');
        return [...filtered, {
          source: 'linkedin',
          status: 'failed',
          details: `Parse error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          matches: [],
          mismatches: [],
        }];
      });
    } finally {
      setLoading(prev => ({ ...prev, linkedin: false }));
    }
  }, [linkedinHtml, resumeText, extractKeywords, compareSources]);

  const checkGitHub = useCallback(async () => {
    if (!githubUsername.trim()) return;
    setLoading(prev => ({ ...prev, github: true }));
    try {
      const response = await fetch(`https://api.github.com/users/${githubUsername}/repos?per_page=100`, {
        headers: { Accept: 'application/vnd.github.v3+json' },
      });
      if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
      interface GitHubRepo {
        name: string;
        language: string | null;
      }
      const repos = (await response.json()) as GitHubRepo[];

      const languages = repos
        .map(r => r.language)
        .filter(Boolean) as string[];
      const repoNames = repos.map(r => r.name);

      const resumeKeywords = extractKeywords(resumeText);
      const githubKeywords = extractKeywords([...languages, ...repoNames].join(' '));
      const { matches, mismatches } = compareSources(resumeKeywords, githubKeywords);

      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'github');
        return [...filtered, {
          source: 'github',
          status: matches.length > mismatches.length ? 'verified' : matches.length > 0 ? 'partial' : 'failed',
          details: `Found ${repos.length} repos. Top languages: ${[...new Set(languages)].slice(0, 5).join(', ')}`,
          matches: matches.slice(0, 10),
          mismatches: mismatches.slice(0, 10),
        }];
      });
    } catch (error) {
      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'github');
        return [...filtered, {
          source: 'github',
          status: 'failed',
          details: `Fetch error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          matches: [],
          mismatches: [],
        }];
      });
    } finally {
      setLoading(prev => ({ ...prev, github: false }));
    }
  }, [githubUsername, resumeText, extractKeywords, compareSources]);

  const checkPortfolio = useCallback(async () => {
    if (!portfolioUrl.trim()) return;
    setLoading(prev => ({ ...prev, portfolio: true }));
    try {
      const response = await fetch(portfolioUrl);
      if (!response.ok) throw new Error(`Portfolio fetch error: ${response.status}`);
      const html = await response.text();

      const doc = parseHtml(html);

      const title = extractMetaContent(doc, [
        'meta[property="og:title"]',
        'title',
      ]) || '';

      const description = extractMetaContent(doc, [
        'meta[property="og:description"]',
        'meta[name="description"]',
      ]) || '';

      const resumeKeywords = extractKeywords(resumeText);
      const portfolioKeywords = extractKeywords(`${title} ${description}`);
      const { matches, mismatches } = compareSources(resumeKeywords, portfolioKeywords);

      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'portfolio');
        return [...filtered, {
          source: 'portfolio',
          status: matches.length > mismatches.length ? 'verified' : matches.length > 0 ? 'partial' : 'failed',
          details: `Title: ${title}. Description: ${description.substring(0, 100)}...`,
          matches: matches.slice(0, 10),
          mismatches: mismatches.slice(0, 10),
        }];
      });
    } catch (error) {
      setResults(prev => {
        const filtered = prev.filter(r => r.source !== 'portfolio');
        return [...filtered, {
          source: 'portfolio',
          status: 'failed',
          details: `Fetch error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          matches: [],
          mismatches: [],
        }];
      });
    } finally {
      setLoading(prev => ({ ...prev, portfolio: false }));
    }
  }, [portfolioUrl, resumeText, extractKeywords, compareSources]);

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
    <section className="space-y-4" aria-live="polite" aria-label="Profile Consistency Check">

      <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-medium text-gray-900">Data Sources</h4>

        <div className="space-y-4">
          <div>
            <label htmlFor="linkedin-input" className="label">
              LinkedIn Headline &amp; About Text <span className="text-gray-500 font-normal">(optional)</span>
            </label>
            <textarea
              id="linkedin-input"
              value={linkedinHtml}
              onChange={e => setLinkedinHtml(e.target.value)}
              placeholder="Paste your LinkedIn headline &amp; about text here (plain text or HTML)..."
              className="textarea text-sm font-mono min-h-[100px]"
              rows={4}
            />
            <button
              onClick={checkLinkedIn}
              disabled={loading.linkedin || !linkedinHtml.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.linkedin ? 'Checking...' : 'Check LinkedIn'}
            </button>
          </div>

          <div>
            <label htmlFor="github-input" className="label">
              GitHub Username <span className="text-gray-500 font-normal">(optional)</span>
            </label>
            <input
              id="github-input"
              type="text"
              value={githubUsername}
              onChange={e => setGithubUsername(e.target.value)}
              placeholder="e.g., octocat"
              className="input input-sm"
            />
            <button
              onClick={checkGitHub}
              disabled={loading.github || !githubUsername.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.github ? 'Checking...' : 'Check GitHub'}
            </button>
          </div>

          <div>
            <label htmlFor="portfolio-input" className="label">
              Portfolio URL <span className="text-gray-500 font-normal">(optional)</span>
            </label>
            <input
              id="portfolio-input"
              type="url"
              value={portfolioUrl}
              onChange={e => setPortfolioUrl(e.target.value)}
              placeholder="https://yourportfolio.com"
              className="input input-sm"
            />
            <button
              onClick={checkPortfolio}
              disabled={loading.portfolio || !portfolioUrl.trim()}
              className="btn-secondary text-sm mt-2"
            >
              {loading.portfolio ? 'Checking...' : 'Check Portfolio'}
            </button>
          </div>
        </div>

        <button
          onClick={runAllChecks}
          disabled={loading.linkedin || loading.github || loading.portfolio}
          className="btn-primary w-full"
        >
          <span>Run All Checks</span>
        </button>
      </div>

      {results.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium text-gray-900">Results</h4>
          {results.map((result, index) => (
            <div key={`${result.source}-${index}`} className="card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium capitalize">{result.source}</span>
                <span className={getStatusColor(result.status)}>
                  {getStatusLabel(result.status)}
                </span>
              </div>
              <p className="text-sm text-gray-600 mb-2">{result.details}</p>

              {result.matches.length > 0 && (
                <div className="mb-2">
                  <span className="text-xs font-medium text-green-700">Matches: </span>
                  <span className="text-xs text-gray-700">{result.matches.join(', ')}</span>
                </div>
              )}

              {result.mismatches.length > 0 && (
                <div>
                  <span className="text-xs font-medium text-red-700">Potential Mismatches: </span>
                  <span className="text-xs text-gray-700">{result.mismatches.join(', ')}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {results.length === 0 && (
        <p className="text-gray-500 text-center py-4">Enter data sources above and run checks to see consistency results.</p>
      )}
    </section>
  );
}