import { describe, it, expect, vi, beforeEach } from 'vitest';

const { ApplicationPackSchema } = await import('../../src/lib/ai/packSchema.ts');

describe('Application Pack Generation (4 artifacts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ApplicationPackSchema has 4 artifacts with correct structure', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Tailored Resume\n\nContent',
      linkedInSync: {
        headline: 'Software Engineer | React, Node.js',
        about: 'Experienced software engineer...',
      },
      coldDM: {
        subject: 'Opportunity at Company',
        body: 'Hi [Name], I\'m interested...',
        cta: 'Let\'s connect',
      },
      interviewQA: [
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: 'A2' },
        { question: 'Q3', answer: 'A3' },
        { question: 'Q4', answer: 'A4' },
        { question: 'Q5', answer: 'A5' },
      ],
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('LinkedIn sync: headline <= 220 chars', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: {
        headline: 'S'.repeat(220), // Exactly 220 chars
        about: 'About content',
      },
      coldDM: {
        subject: 'Subject',
        body: 'Body',
        cta: 'CTA',
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('LinkedIn sync: headline > 220 chars fails', () => {
    const invalidPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: {
        headline: 'S'.repeat(221), // 221 chars - over limit
        about: 'About content',
      },
      coldDM: {
        subject: 'Subject',
        body: 'Body',
        cta: 'CTA',
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(invalidPack);
    expect(result.success).toBe(false);
  });

  it('LinkedIn sync: about <= 2600 chars', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: {
        headline: 'Headline',
        about: 'A'.repeat(2600), // Exactly 2600 chars
      },
      coldDM: {
        subject: 'Subject',
        body: 'Body',
        cta: 'CTA',
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('Cold DM: subject <= 100 chars', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: { headline: 'H', about: 'A' },
      coldDM: {
        subject: 'S'.repeat(100),
        body: 'Body',
        cta: 'CTA',
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('Cold DM: body <= 500 chars', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: { headline: 'H', about: 'A' },
      coldDM: {
        subject: 'Subject',
        body: 'B'.repeat(500),
        cta: 'CTA',
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('Cold DM: cta <= 50 chars', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: { headline: 'H', about: 'A' },
      coldDM: {
        subject: 'Subject',
        body: 'Body',
        cta: 'C'.repeat(50),
      },
      interviewQA: Array(5).fill({ question: 'Q', answer: 'A' }),
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
  });

  it('Interview Q&A: exactly 5 items with question/answer', () => {
    const validPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: { headline: 'H', about: 'A' },
      coldDM: { subject: 'S', body: 'B', cta: 'C' },
      interviewQA: [
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: 'A2' },
        { question: 'Q3', answer: 'A3' },
        { question: 'Q4', answer: 'A4' },
        { question: 'Q5', answer: 'A5' },
      ],
    };
    
    const result = ApplicationPackSchema.safeParse(validPack);
    expect(result.success).toBe(true);
    expect(result.data.interviewQA).toHaveLength(5);
  });

  it('Interview Q&A: not 5 items fails', () => {
    const invalidPack = {
      tailoredResumeMarkdown: '# Resume',
      linkedInSync: { headline: 'H', about: 'A' },
      coldDM: { subject: 'S', body: 'B', cta: 'C' },
      interviewQA: [
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: 'A2' },
        { question: 'Q3', answer: 'A3' },
        { question: 'Q4', answer: 'A4' },
      ],
    };
    
    const result = ApplicationPackSchema.safeParse(invalidPack);
    expect(result.success).toBe(false);
  });
});