import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SlopDetector } from '@/components/islands/SlopDetector';
import type { ParsedResume } from '@/lib/analysis/resumeParser';

function makeParsedResume(): ParsedResume {
  return {
    sections: [],
    profile: {
      name: 'Loknath Patel',
      headline: 'Full-Stack & Automation Engineer',
      email: '',
      phone: '',
      location: 'India',
      url: '',
      summary: '',
    },
    workExperience: [
      {
        company: 'India Post (Department of Posts)',
        jobTitle: 'Operations Staff (Branch Postmaster)',
        date: 'Jun 2023 – Mar 2026',
        descriptions: [
          'Handled daily rural branch operations, savings and insurance account records, deposits/withdrawals, customer coordination, and daily ledger reporting.',
        ],
      },
    ],
    education: [],
    projects: [
      {
        name: 'HeaderVane – Security Header & CSP Analyzer',
        date: '2023',
        stack: 'React 19, TypeScript, Vite 6, Hono, Zod, Tailwind CSS, Cloudflare Workers',
        descriptions: [
          'Built 5 HTTP security-header audit tools on Cloudflare Workers with SSRF protections on edge fetches (private IP/DNS filtering, trailing-dot bypass blocking, redirect caps) and A+ CSP/HSTS headers.',
        ],
        links: [
          { label: 'Live App', url: 'https://headervane.loklabs.workers.dev/' },
          { label: 'GitHub', url: 'https://github.com/Loknath7082/headervane' },
        ],
      },
    ],
    skills: { featuredSkills: [], descriptions: [] },
    detectedSectionNames: [],
  } as ParsedResume;
}

describe('SlopDetector - continuation-merged logical bullets', () => {
  const parsedResume = makeParsedResume();

  // Physical resume text where each logical bullet sits on a single findable line.
  const resumeText = `
LOKNATH PATEL  Full-Stack & Automation Engineer   |   India (Remote)

EXPERIENCE
Operations Staff (Branch Postmaster)   | India Post (Department of Posts)   Jun 2023 – Mar 2026
• Handled daily rural branch operations, savings and insurance account records, deposits/withdrawals, customer coordination, and daily ledger reporting.

PROJECTS
HeaderVane – Security Header & CSP Analyzer   Live App | [GitHub]
• Built 5 HTTP security-header audit tools on Cloudflare Workers with SSRF protections on edge fetches (private IP/DNS filtering, trailing-dot bypass blocking, redirect caps) and A+ CSP/HSTS headers.
`;

  it('displays full merged bullets from parsed resume with zero truncation', () => {
    render(<SlopDetector text={resumeText} parsedResume={parsedResume} />);

    // The full logical bullet must appear, not a raw physical line truncated
    // mid-sentence (e.g. ending at "customer coordination,").
    expect(document.body.innerHTML).toContain('customer coordination, and daily ledger reporting.');
  });

  it('renders the missing-metrics signal listing full logical bullets', () => {
    render(<SlopDetector text={resumeText} parsedResume={parsedResume} />);

    // The missing-metrics section header is present.
    expect(document.body.innerHTML).toMatch(/bullets? lack numbers|missing metrics/i);
    // And the full logical bullet is listed (not truncated).
    expect(document.body.innerHTML).toContain('customer coordination, and daily ledger reporting.');
  });
});
