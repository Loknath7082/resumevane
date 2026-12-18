import { describe, it, expect, vi, beforeEach } from 'vitest';

const { TONE_PROFILES, buildTailorPrompt } = await import('../../src/lib/ai/promptTemplates.ts');

describe('AI Tone Profiles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('TONE_PROFILES has fresher, junior, senior keys', () => {
    expect(TONE_PROFILES).toHaveProperty('fresher');
    expect(TONE_PROFILES).toHaveProperty('junior');
    expect(TONE_PROFILES).toHaveProperty('senior');
  });

  it('Each profile has distinct non-empty string', () => {
    expect(typeof TONE_PROFILES.fresher).toBe('string');
    expect(typeof TONE_PROFILES.junior).toBe('string');
    expect(typeof TONE_PROFILES.senior).toBe('string');
    
    expect(TONE_PROFILES.fresher.length).toBeGreaterThan(0);
    expect(TONE_PROFILES.junior.length).toBeGreaterThan(0);
    expect(TONE_PROFILES.senior.length).toBeGreaterThan(0);
    
    // Profiles should be distinct
    expect(TONE_PROFILES.fresher).not.toBe(TONE_PROFILES.junior);
    expect(TONE_PROFILES.junior).not.toBe(TONE_PROFILES.senior);
    expect(TONE_PROFILES.fresher).not.toBe(TONE_PROFILES.senior);
  });

  it('buildTailorPrompt injects correct profile for each tone', () => {
    const fresherPrompt = buildTailorPrompt({
      resume: 'Test',
      jd: 'Test',
      tone: 'fresher',
      facts: [],
    });
    
    const juniorPrompt = buildTailorPrompt({
      resume: 'Test',
      jd: 'Test',
      tone: 'junior',
      facts: [],
    });
    
    const seniorPrompt = buildTailorPrompt({
      resume: 'Test',
      jd: 'Test',
      tone: 'senior',
      facts: [],
    });
    
    expect(fresherPrompt).toContain(TONE_PROFILES.fresher);
    expect(juniorPrompt).toContain(TONE_PROFILES.junior);
    expect(seniorPrompt).toContain(TONE_PROFILES.senior);
  });
});