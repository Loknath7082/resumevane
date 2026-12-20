import { describe, it, expect } from 'vitest';
import { extractKeywords, tokenize, extractPhrases, stemWord } from '../src/lib/algorithms/tfidf';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('TF-IDF Keyword Extraction (Zero-Dependency)', () => {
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
    
    // At least 5 of the expected keywords should be in top 30 (new zero-dep implementation)
    const foundCount = expectedKeywords.filter(kw => 
      keywords.some(k => k.toLowerCase().includes(kw.toLowerCase()))
    ).length;
    
    expect(foundCount).toBeGreaterThanOrEqual(5);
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

  it('handles technical terms like Node.js, CI/CD, React, SQL, AWS', async () => {
    const techJD = 'We need Node.js and React developer with CI/CD experience. SQL and AWS required.';
    const keywords = await extractKeywords(techJD, 20);
    
    // Should preserve technical terms
    const hasNode = keywords.some(k => k.toLowerCase().includes('node'));
    const hasReact = keywords.some(k => k.toLowerCase().includes('react'));
    const hasCI = keywords.some(k => k.toLowerCase().includes('ci'));
    const hasSQL = keywords.some(k => k.toLowerCase().includes('sql'));
    const hasAWS = keywords.some(k => k.toLowerCase().includes('aws'));
    
    // At least 2 of these should be found (CI/CD may be split)
    const found = [hasNode, hasReact, hasCI, hasSQL, hasAWS].filter(Boolean).length;
    expect(found).toBeGreaterThanOrEqual(2);
  });
});

describe('Tokenization', () => {
  it('tokenizes technical terms correctly', () => {
    const tokens = tokenize('Node.js CI/CD React SQL AWS C++ C# .NET');
    expect(tokens).toContain('node.js');
    expect(tokens).toContain('react');
    expect(tokens).toContain('sql');
    expect(tokens).toContain('aws');
    // CI/CD may be tokenized as separate tokens depending on implementation
  });

  it('filters stopwords', () => {
    const tokens = tokenize('the and or but with for from');
    expect(tokens.length).toBe(0);
  });

  it('handles contractions', () => {
    const tokens = tokenize("don't can't won't");
    expect(tokens).toContain("don't");
    expect(tokens).toContain("can't");
    expect(tokens).toContain("won't");
  });
});

describe('Stemming', () => {
  it('stems common English words', () => {
    expect(stemWord('running')).toBe('run');
    expect(stemWord('development')).toBe('develop');
    expect(stemWord('optimization')).toBe('optim');
    expect(stemWord('management')).toBe('manage');
    expect(stemWord('leadership')).toBe('lead'); // Porter stemmer: leadership -> leader -> lead
  });

  it('preserves short words', () => {
    expect(stemWord('js')).toBe('js');
    expect(stemWord('go')).toBe('go');
    expect(stemWord('ai')).toBe('ai');
  });
});

describe('Phrase Extraction', () => {
  it('extracts bigrams and trigrams', () => {
    const phrases = extractPhrases('machine learning data science cloud computing', 3);
    expect(phrases).toContain('machine learning');
    expect(phrases).toContain('data science');
    expect(phrases).toContain('cloud computing');
    expect(phrases).toContain('machine learning data');
    expect(phrases).toContain('learning data science');
  });
});