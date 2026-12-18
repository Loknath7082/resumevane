import { describe, it, expect } from 'vitest';
import { GCC_KEYWORDS, getGCCKeywords, KEYWORD_PACKS } from '@/lib/keywords/gcc';
import { INDIAN_KEYWORDS } from '@/lib/keywords/indian';

describe('GCC Keyword Dictionary', () => {
  it('has 5 categories with >=10 terms each', () => {
    expect(GCC_KEYWORDS.roles.length).toBeGreaterThanOrEqual(10);
    expect(GCC_KEYWORDS.requirements.length).toBeGreaterThanOrEqual(10);
    expect(GCC_KEYWORDS.compensation.length).toBeGreaterThanOrEqual(10);
    expect(GCC_KEYWORDS.tech.length).toBeGreaterThanOrEqual(10);
    expect(GCC_KEYWORDS.softSkills.length).toBeGreaterThanOrEqual(10);
  });

  it('getGCCKeywords returns flat array with >=50 items', () => {
    const keywords = getGCCKeywords();
    expect(keywords.length).toBeGreaterThanOrEqual(50);
    expect(Array.isArray(keywords)).toBe(true);
    // Should be flat (no nested arrays)
    expect(keywords.every(k => typeof k === 'string')).toBe(true);
  });

  it('KEYWORD_PACKS.gcc includes ALL indian keywords PLUS gcc keywords (additive)', () => {
    const indianCount = INDIAN_KEYWORDS.length;
    const gccCount = KEYWORD_PACKS.gcc.keywords.length;
    
    // GCC pack should have more keywords than Indian pack
    expect(gccCount).toBeGreaterThan(indianCount);
    
    // All Indian keywords should be present in GCC pack
    for (const keyword of INDIAN_KEYWORDS) {
      expect(KEYWORD_PACKS.gcc.keywords).toContain(keyword);
    }
  });

  it('KEYWORD_PACKS.gcc has no duplicates (Set deduplication)', () => {
    const gccKeywords = KEYWORD_PACKS.gcc.keywords;
    const uniqueKeywords = [...new Set(gccKeywords)];
    expect(gccKeywords.length).toBe(uniqueKeywords.length);
  });

  it('KEYWORD_PACKS.indian matches INDIAN_KEYWORDS', () => {
    expect(KEYWORD_PACKS.indian.keywords).toEqual(INDIAN_KEYWORDS);
  });

  it('KEYWORD_PACKS has both indian and gcc packs', () => {
    expect(KEYWORD_PACKS.indian).toBeDefined();
    expect(KEYWORD_PACKS.gcc).toBeDefined();
    expect(KEYWORD_PACKS.indian.label).toBe('Indian Market (Default)');
    expect(KEYWORD_PACKS.gcc.label).toBe('GCC / Gulf Market');
  });

  it('GCC categories are all non-empty', () => {
    for (const category of Object.values(GCC_KEYWORDS)) {
      expect(category.length).toBeGreaterThan(0);
    }
  });

  it('GCC pack keywords contain Gulf-specific terms', () => {
    const gccKeywords = KEYWORD_PACKS.gcc.keywords;
    // Check for some known Gulf-specific terms
    expect(gccKeywords).toContain('GCC');
    expect(gccKeywords).toContain('Emirates ID');
    expect(gccKeywords).toContain('AED');
    expect(gccKeywords).toContain('Saudization');
    expect(gccKeywords).toContain('Islamic finance');
  });
});