import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeywordMatcher } from '../src/components/islands/KeywordMatcher';

// Mock the algorithm modules
vi.mock('../src/lib/algorithms/tfidf', () => ({
  extractKeywords: vi.fn((text: string, topN = 30) => {
    const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    return [...new Set(words)].slice(0, topN);
  }),
}));

vi.mock('../src/lib/algorithms/ahoCorasick', () => ({
  findMatches: vi.fn((text: string, keywords: string[]) => {
    const matches = new Map<string, number>();
    const lowerText = text.toLowerCase();
    keywords.forEach((kw) => {
      const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const found = lowerText.match(regex);
      if (found) matches.set(kw, found.length);
    });
    return matches;
  }),
}));

const sampleResume = `
Senior Software Engineer with 5 years of experience in Java, Spring Boot, and microservices.
Built REST APIs using Spring Boot and deployed on AWS using Docker and Kubernetes.
Experience with PostgreSQL, MongoDB, Kafka, and Redis.
Strong background in CI/CD pipelines using Jenkins and GitHub Actions.
`;

const sampleJD = `
We are looking for a Senior Java Developer with experience in Spring Boot, microservices, AWS, Docker, Kubernetes.
Knowledge of PostgreSQL, Kafka, and CI/CD pipelines is required.
Experience with React and TypeScript is a plus.
`;

describe('KeywordMatcher Integration', () => {
  const mockOnHighlight = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnHighlight.mockClear();
  });

  it('renders without crashing', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }, { keyword: 'spring boot', count: 1 }]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Keyword Match')).toBeInTheDocument();
  });

  it('shows loading state when processing', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[]}
        missingKeywords={[]}
        isProcessing={true}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Analyzing keywords…')).toBeInTheDocument();
  });

  it('displays matched keywords with counts', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }, { keyword: 'spring boot', count: 1 }]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Matched (2)')).toBeInTheDocument();
    expect(screen.getByText('java')).toBeInTheDocument();
    expect(screen.getByText('spring boot')).toBeInTheDocument();
  });

  it('displays missing keywords with highlight buttons', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Missing (2)')).toBeInTheDocument();
    expect(screen.getByText('react')).toBeInTheDocument();
    expect(screen.getByText('typescript')).toBeInTheDocument();

    const highlightButtons = screen.getAllByRole('button', { name: /highlight/i });
    expect(highlightButtons.length).toBe(2);
  });

  it('calls onHighlightKeyword when highlight button is clicked', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    const highlightButtons = screen.getAllByRole('button', { name: /highlight/i });
    if (highlightButtons.length > 0) {
      fireEvent.click(highlightButtons[0]);
      expect(mockOnHighlight).toHaveBeenCalled();
    }
  });

  it('shows "All keywords matched!" when no missing keywords', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }]}
        missingKeywords={[]}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('All keywords matched!')).toBeInTheDocument();
  });

  it('shows "No matched keywords found" when no matches', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('No matched keywords found')).toBeInTheDocument();
  });

  it('has aria-live polite on results section', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText={sampleJD}
        matchedKeywords={[{ keyword: 'java', count: 2 }]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    const section = screen.getByText('Keyword Match').closest('section');
    expect(section).toHaveAttribute('aria-live', 'polite');
  });

  it('handles empty resume text gracefully', () => {
    render(
      <KeywordMatcher
        resumeText=''
        jdText={sampleJD}
        matchedKeywords={[]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Paste a job description to see keyword matches.')).toBeInTheDocument();
  });

  it('handles empty JD text gracefully', () => {
    render(
      <KeywordMatcher
        resumeText={sampleResume}
        jdText=''
        matchedKeywords={[]}
        missingKeywords={['react', 'typescript']}
        isProcessing={false}
        onHighlightKeyword={mockOnHighlight}
      />
    );

    expect(screen.getByText('Paste a job description to see keyword matches.')).toBeInTheDocument();
  });
});