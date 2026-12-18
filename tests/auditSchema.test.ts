import { describe, it, expect } from 'vitest';
import { z } from 'zod';

const AuditSchema = z.object({
  overall_score: z.number().min(0).max(100),
  sections: z.array(z.object({
    name: z.string(),
    score: z.number().min(0).max(100),
    findings: z.array(z.object({
      severity: z.enum(['critical', 'major', 'minor', 'suggestion']),
      message: z.string(),
      location: z.string().optional(),
    })),
  })),
  keywords_matched: z.array(z.string()),
  keywords_missing: z.array(z.string()),
  ats_compatibility: z.object({
    score: z.number().min(0).max(100),
    issues: z.array(z.string()),
  }),
  recommendations: z.array(z.string()),
});

describe('auditSchema', () => {
  const validResponse = {
    overall_score: 85,
    sections: [
      {
        name: 'Experience',
        score: 90,
        findings: [
          { severity: 'minor', message: 'Could add more metrics', location: 'bullet 2' },
          { severity: 'suggestion', message: 'Add project links', location: 'projects' },
        ],
      },
      {
        name: 'Skills',
        score: 80,
        findings: [
          { severity: 'major', message: 'Missing TypeScript', location: 'skills' },
        ],
      },
    ],
    keywords_matched: ['React', 'Node.js', 'AWS'],
    keywords_missing: ['TypeScript', 'GraphQL'],
    ats_compatibility: {
      score: 88,
      issues: ['Missing standard section headers'],
    },
    recommendations: ['Add TypeScript to skills', 'Quantify achievements more'],
  };

  const invalidResponseMissingFields = {
    overall_score: 85,
    sections: [],
    keywords_matched: [],
    keywords_missing: [],
    ats_compatibility: { score: 88, issues: [] },
    recommendations: [],
  };

  const invalidResponseBadScore = {
    overall_score: 150, // exceeds max 100
    sections: [],
    keywords_matched: [],
    keywords_missing: [],
    ats_compatibility: { score: 88, issues: [] },
    recommendations: [],
  };

  const invalidResponseBadSeverity = {
    overall_score: 85,
    sections: [
      {
        name: 'Experience',
        score: 90,
        findings: [
          { severity: 'invalid', message: 'Test', location: 'bullet 1' }, // invalid enum
        ],
      },
    ],
    keywords_matched: ['React'],
    keywords_missing: [],
    ats_compatibility: { score: 88, issues: [] },
    recommendations: [],
  };

  it('AuditSchema.parse(validResponse) succeeds', () => {
    const result = AuditSchema.parse(validResponse);
    
    expect(result.overall_score).toBe(85);
    expect(result.sections).toHaveLength(2);
    expect(result.sections[0].name).toBe('Experience');
    expect(result.sections[0].findings).toHaveLength(2);
    expect(result.sections[0].findings[0].severity).toBe('minor');
    expect(result.keywords_matched).toEqual(['React', 'Node.js', 'AWS']);
    expect(result.keywords_missing).toEqual(['TypeScript', 'GraphQL']);
    expect(result.ats_compatibility.score).toBe(88);
    expect(result.recommendations).toHaveLength(2);
  });

  it('AuditSchema.parse(invalidResponseBadScore) throws', () => {
    expect(() => AuditSchema.parse(invalidResponseBadScore)).toThrow();
  });

  it('AuditSchema.parse(invalidResponseBadSeverity) throws', () => {
    expect(() => AuditSchema.parse(invalidResponseBadSeverity)).toThrow();
  });

  it('AuditSchema validates overall_score range 0-100', () => {
    const validLow = { ...validResponse, overall_score: 0 };
    const validHigh = { ...validResponse, overall_score: 100 };
    
    expect(() => AuditSchema.parse(validLow)).not.toThrow();
    expect(() => AuditSchema.parse(validHigh)).not.toThrow();
    
    const invalidLow = { ...validResponse, overall_score: -1 };
    const invalidHigh = { ...validResponse, overall_score: 101 };
    
    expect(() => AuditSchema.parse(invalidLow)).toThrow();
    expect(() => AuditSchema.parse(invalidHigh)).toThrow();
  });

  it('AuditSchema validates section score range 0-100', () => {
    const invalidSectionScore = {
      ...validResponse,
      sections: [{ name: 'Test', score: 150, findings: [] }],
    };
    
    expect(() => AuditSchema.parse(invalidSectionScore)).toThrow();
  });

  it('AuditSchema validates ats_compatibility score range 0-100', () => {
    const invalidAtsScore = {
      ...validResponse,
      ats_compatibility: { score: -5, issues: [] },
    };
    
    expect(() => AuditSchema.parse(invalidAtsScore)).toThrow();
  });

  it('AuditSchema validates findings severity enum', () => {
    const validSeverities = ['critical', 'major', 'minor', 'suggestion'];
    
    validSeverities.forEach(severity => {
      const testResponse = {
        ...validResponse,
        sections: [{ name: 'Test', score: 50, findings: [{ severity, message: 'Test' }] }],
      };
      expect(() => AuditSchema.parse(testResponse)).not.toThrow();
    });
  });

  it('AuditSchema allows optional location in findings', () => {
    const withLocation = {
      ...validResponse,
      sections: [{ name: 'Test', score: 50, findings: [{ severity: 'minor' as const, message: 'Test', location: 'bullet 1' }] }],
    };
    const withoutLocation = {
      ...validResponse,
      sections: [{ name: 'Test', score: 50, findings: [{ severity: 'minor' as const, message: 'Test' }] }],
    };
    
    expect(() => AuditSchema.parse(withLocation)).not.toThrow();
    expect(() => AuditSchema.parse(withoutLocation)).not.toThrow();
  });

  it('AuditSchema validates keywords arrays are strings', () => {
    const invalidKeywords = {
      ...validResponse,
      keywords_matched: ['React', 123], // number instead of string
    };
    
    expect(() => AuditSchema.parse(invalidKeywords)).toThrow();
  });

  it('AuditSchema validates recommendations array is strings', () => {
    const invalidRecs = {
      ...validResponse,
      recommendations: ['Valid', null], // null instead of string
    };
    
    expect(() => AuditSchema.parse(invalidRecs)).toThrow();
  });
});