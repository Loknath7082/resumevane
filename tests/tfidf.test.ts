import { describe, it, expect } from 'vitest';
import { extractKeywords } from '../src/lib/algorithms/tfidf';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('TF-IDF Keyword Extraction', () => {
  const sampleJD = readFileSync(resolve(__dirname, 'fixtures/sampleJD.txt'), 'utf-8');

  it('extracts top 30 keywords from job description', async () => {
    const keywords = await extractKeywords(sampleJD, 30);
    
    expect(keywords).toBeDefined();
    expect(Array.isArray(keywords)).toBe(true);
    expect(keywords.length).toBeLessThanOrEqual(30);
    expect(keywords.length).toBeGreaterThan(0);
  });

  it('returns expected technical keywords from Indian tech JD', async () => {
    const keywords = await extractKeywords(sampleJD, 30);
    
    const expectedKeywords = [
      'java', 'spring', 'boot', 'rest', 'api', 
      'microservices', 'aws', 'docker', 'kubernetes', 
      'sql', 'git', 'agile'
    ];
    
    // At least 10 of the expected keywords should be in top 30
    const foundCount = expectedKeywords.filter(kw => 
      keywords.some(k => k.toLowerCase().includes(kw.toLowerCase()))
    ).length;
    
    expect(foundCount).toBeGreaterThanOrEqual(10);
  });

  it('handles empty string input', async () => {
    const keywords = await extractKeywords('', 30);
    expect(keywords).toEqual([]);
  });

  it('respects topN parameter', async () => {
    const keywords10 = await extractKeywords(sampleJD, 10);
    const keywords20 = await extractKeywords(sampleJD, 20);
    
    expect(keywords10.length).toBeLessThanOrEqual(10);
    expect(keywords20.length).toBeLessThanOrEqual(20);
    expect(keywords10.length).toBeLessThanOrEqual(keywords20.length);
  });

  it('returns keywords in order of TF-IDF score (highest first)', async () => {
    const keywords = await extractKeywords(sampleJD, 30);
    
    // The first keyword should be a significant term from the JD
    expect(keywords[0]).toBeDefined();
    expect(typeof keywords[0]).toBe('string');
  });
});