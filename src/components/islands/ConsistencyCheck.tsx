'use client';

import { useState, useCallback } from 'react';
import { load } from 'cheerio';

interface ConsistencyCheckProps {
  resumeText: string;
}

interface LinkedInData {
  headline: string;
  about: string;
}

interface GitHubData {
  repos: Array<{ name: string; language: string | null }>;
}

interface PortfolioData {
  title: string;
  description: string;
}

interface CheckResult {
  source: 'linkedin' | 'github' | 'portfolio';
  status: 'verified' | 'partial' | 'failed' | 'skipped';
  details: string;
  matches: string[];
  mismatches: string[];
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

  const compareSources = (resumeKeywords: string[], sourceKeywords: string[], sourceName: string) => {
    const matches = resumeKeywords.filter(kw => sourceKeywords.some(sk => sk.includes(kw) || kw.includes(sk)));
    const mismatches = resumeKeywords.filter(kw => !sourceKeywords.some(sk => sk.includes(kw) || kw.includes(sk)));
    return { matches, mismatches };
  };

  const checkLinkedIn = useCallback(async () => {
    if (!linkedinHtml.trim()) return;
    setLoading(prev => ({ ...prev, linkedin: true }));
    try {
      const $ = load(linkedinHtml);
      
      // Try multiple selectors for headline and about
      const headline = $('h1.top-card-layout__headline, h1.text-heading-xlarge, .top-card-layout__headline').first().text().trim() ||
        $('div.top-card-layout__headline').first().text().trim() ||
        '';
      const about = $('div.about__summary, section.about div.pv-about__summary-text, .pv-about__summary-text').first().text().trim() ||
        $('section.about').first().text().trim() ||
        '';
      
      const resumeKeywords = extractKeywords(resumeText);
      const linkedinKeywords = extractKeywords(`${headline} ${about}`);
      const { matches, mismatches } = compareSources(resumeKeywords, linkedinKeywords, 'linkedin');
      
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
      const { matches, mismatches } = compareSources(resumeKeywords, githubKeywords, 'github');
      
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
      
      const $ = load(html);
      
      const title = $('meta[property="og:title"]').attr('content') || $('title').text().trim() || '';
      const description = $('meta[property="og:description"]').attr('content') || 
        $('meta[name="description"]').attr('content') || '';
      
      const resumeKeywords = extractKeywords(resumeText);
      const portfolioKeywords = extractKeywords(`${title} ${description}`);
      const { matches, mismatches } = compareSources(resumeKeywords, portfolioKeywords, 'portfolio');
      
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
      case 'verified': return 'bg-green-100 text-green-800 border-green-300';
      case 'partial': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'failed': return 'bg-red-100 text-red-800 border-red-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getStatusLabel = (status: CheckResult['status']) => {
    switch (status) {
      case 'verified': return 'Verified';
      case 'partial': return 'Partial Match';
      case 'failed': return 'Failed/Mismatch';
      default: return 'Skipped';
    }
  };

  return (
    <section className="space-y-4" aria-live="polite" aria-label="Consistency Check Results">
      <h3 className="text-lg font-semibold text-gray-900">4-Way Consistency Check</h3>
      
      <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
        <h4 className="font-medium text-gray-900">Data Sources</h4>
        
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              LinkedIn Profile HTML <span className="text-gray-500">(optional)</span>
            </label>
            <textarea
              value={linkedinHtml}
              onChange={e => setLinkedinHtml(e.target.value)}
              placeholder="Paste your LinkedIn profile page HTML here..."
              className="w-full p-2 border border-gray-300 rounded-md text-sm font-mono min-h-[100px]"
              rows={4}
            />
            <button
              onClick={checkLinkedIn}
              disabled={loading.linkedin || !linkedinHtml.trim()}
              className="mt-2 px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading.linkedin ? 'Checking...' : 'Check LinkedIn'}
            </button>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              GitHub Username <span className="text-gray-500">(optional)</span>
            </label>
            <input
              type="text"
              value={githubUsername}
              onChange={e => setGithubUsername(e.target.value)}
              placeholder="e.g., octocat"
              className="w-full p-2 border border-gray-300 rounded-md text-sm"
            />
            <button
              onClick={checkGitHub}
              disabled={loading.github || !githubUsername.trim()}
              className="mt-2 px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading.github ? 'Checking...' : 'Check GitHub'}
            </button>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Portfolio URL <span className="text-gray-500">(optional)</span>
            </label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={e => setPortfolioUrl(e.target.value)}
              placeholder="https://yourportfolio.com"
              className="w-full p-2 border border-gray-300 rounded-md text-sm"
            />
            <button
              onClick={checkPortfolio}
              disabled={loading.portfolio || !portfolioUrl.trim()}
              className="mt-2 px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {loading.portfolio ? 'Checking...' : 'Check Portfolio'}
            </button>
          </div>
        </div>
        
        <button
          onClick={runAllChecks}
          disabled={loading.linkedin || loading.github || loading.portfolio}
          className="w-full px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50"
        >
          Run All Checks
        </button>
      </div>
      
      {results.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium text-gray-900">Results</h4>
          {results.map((result, index) => (
            <div key={`${result.source}-${index}`} className="p-4 border rounded-lg bg-white">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium capitalize">{result.source}</span>
                <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(result.status)}`}>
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