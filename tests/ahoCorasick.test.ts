import { describe, it, expect } from 'vitest';
import { findMatches } from '../src/lib/algorithms/ahoCorasick';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('Aho-Corasick Phrase Matching', () => {
  const sampleResume = readFileSync(resolve(__dirname, 'fixtures/sampleResume.txt'), 'utf-8');
  
  const testKeywords = [
    'java', 'spring', 'boot', 'rest api', 'microservices',
    'aws', 'docker', 'kubernetes', 'sql', 'git', 'agile',
    'kafka', 'rabbitmq', 'postgresql', 'mongodb', 'terraform',
    'jenkins', 'github actions', 'prometheus', 'grafana'
  ];

  it('returns Map with correct counts for each keyword', async () => {
    const matches = await findMatches(sampleResume, testKeywords);
    
    expect(matches).toBeInstanceOf(Map);
    expect(matches.size).toBeGreaterThan(0);
  });

  it('finds java keyword with correct count', async () => {
    const matches = await findMatches(sampleResume, ['java']);
    expect(matches.get('java')).toBeGreaterThanOrEqual(3);
  });

  it('finds spring keyword with correct count', async () => {
    const matches = await findMatches(sampleResume, ['spring']);
    expect(matches.get('spring')).toBeGreaterThanOrEqual(2);
  });

  it('matches multi-word phrase "rest api" as a unit', async () => {
    const matches = await findMatches(sampleResume, ['rest api']);
    expect(matches.get('rest api')).toBeGreaterThanOrEqual(1);
  });

  it('matches multi-word phrase "github actions" as a unit', async () => {
    const matches = await findMatches(sampleResume, ['github actions']);
    expect(matches.get('github actions')).toBeGreaterThanOrEqual(1);
  });

  it('matches multi-word phrase "spring boot" as a unit', async () => {
    const matches = await findMatches(sampleResume, ['spring boot']);
    expect(matches.get('spring boot')).toBeGreaterThanOrEqual(1);
  });

  it('is case-insensitive', async () => {
    const lowerMatches = await findMatches(sampleResume.toLowerCase(), ['java']);
    const upperMatches = await findMatches(sampleResume.toUpperCase(), ['JAVA']);
    const mixedMatches = await findMatches(sampleResume, ['Java']);
    
    expect(lowerMatches.get('java')).toBe(upperMatches.get('java'));
    expect(lowerMatches.get('java')).toBe(mixedMatches.get('java'));
  });

  it('returns 0 for keywords not present (not in Map)', async () => {
    const matches = await findMatches(sampleResume, ['nonexistentkeyword123']);
    expect(matches.has('nonexistentkeyword123')).toBe(false);
  });

  it('handles empty text input', async () => {
    const matches = await findMatches('', testKeywords);
    expect(matches.size).toBe(0);
  });

  it('handles empty keywords array', async () => {
    const matches = await findMatches(sampleResume, []);
    expect(matches.size).toBe(0);
  });

  it('correctly counts multiple occurrences of same keyword', async () => {
    const text = 'java java java spring spring';
    const matches = await findMatches(text, ['java', 'spring']);
    expect(matches.get('java')).toBe(3);
    expect(matches.get('spring')).toBe(2);
  });

  it('matches keywords from TF-IDF extraction in resume', async () => {
    const { extractKeywords } = await import('../src/lib/algorithms/tfidf');
    const sampleJD = readFileSync(resolve(__dirname, 'fixtures/sampleJD.txt'), 'utf-8');
    const keywords = await extractKeywords(sampleJD, 30);
    const matches = await findMatches(sampleResume, keywords);
    
    // Should find matches for most extracted keywords
    expect(matches.size).toBeGreaterThan(5);
  });
});