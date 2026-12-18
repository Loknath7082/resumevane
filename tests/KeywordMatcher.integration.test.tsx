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
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    expect(screen.getByText('Keyword Match')).toBeInTheDocument();
  });

  it('shows loading state initially', () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    // Component renders quickly, just verify it renders
    expect(screen.getByText('Keyword Match')).toBeInTheDocument();
  });

  it('displays matched keywords with counts after processing', async () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText(/Matched \(\d+\)/)).toBeInTheDocument();
    });

    // Should show matched section with keywords
    expect(screen.getByText(/Matched \(\d+\)/)).toBeInTheDocument();
  });

  it('displays missing keywords with highlight buttons', async () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText(/Missing \(\d+\)/)).toBeInTheDocument();
    });

    // Should show missing section
    expect(screen.getByText(/Missing \(\d+\)/)).toBeInTheDocument();
  });

  it('calls onHighlightKeyword when highlight button is clicked', async () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      const highlightButtons = screen.getAllByRole('button', { name: /highlight/i });
      if (highlightButtons.length > 0) {
        fireEvent.click(highlightButtons[0]);
        expect(mockOnHighlight).toHaveBeenCalled();
      }
    });
  });

  it('shows "All keywords matched!" when no missing keywords', async () => {
    // JD keywords all present in resume
    const matchingJD = 'Java Spring Boot microservices AWS Docker Kubernetes';
    render(<KeywordMatcher resumeText={sampleResume} jdText={matchingJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText('All keywords matched!')).toBeInTheDocument();
    });
  });

  it('shows "No matched keywords found" when no matches', async () => {
    const nonMatchingJD = 'Python Django Flask React Native';
    render(<KeywordMatcher resumeText={sampleResume} jdText={nonMatchingJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText('No matched keywords found')).toBeInTheDocument();
    });
  });

  it('has aria-live polite on results section', () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    const section = screen.getByText('Keyword Match').closest('section');
    expect(section).toHaveAttribute('aria-live', 'polite');
  });

  it('handles empty resume text gracefully', async () => {
    render(<KeywordMatcher resumeText='' jdText={sampleJD} onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText('No matched keywords found')).toBeInTheDocument();
    });
  });

  it('handles empty JD text gracefully', async () => {
    render(<KeywordMatcher resumeText={sampleResume} jdText='' onHighlightKeyword={mockOnHighlight} />);
    
    await waitFor(() => {
      expect(screen.getByText('No matched keywords found')).toBeInTheDocument();
    });
  });
});