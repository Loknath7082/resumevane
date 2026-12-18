import { describe, it, expect, vi, beforeEach } from 'vitest';

const { computeBulletDiffs, handleAccept, handleReject, applyPatch } = await import('../../src/lib/algorithms/diff.ts');

describe('Side-by-Side Diff (jsdiff)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computeBulletDiffs uses diffWords for word-level granularity', () => {
    const original = 'I led the project';
    const tailored = 'I managed the project successfully';
    
    const diffs = computeBulletDiffs(original, tailored);
    
    expect(diffs).toBeDefined();
    expect(Array.isArray(diffs)).toBe(true);
    // Should have word-level diffs
    expect(diffs.length).toBeGreaterThan(0);
  });

  it('handleAccept replaces original with tailored', () => {
    const original = 'I led the project';
    const tailored = 'I managed the project successfully';
    const diffs = computeBulletDiffs(original, tailored);
    
    const result = handleAccept(diffs);
    
    expect(result).toBe(tailored);
  });

  it('handleReject keeps original', () => {
    const original = 'I led the project';
    const tailored = 'I managed the project successfully';
    const diffs = computeBulletDiffs(original, tailored);
    
    const result = handleReject(diffs);
    
    expect(result).toBe(original);
  });

  it('applyPatch works for Accept action', () => {
    const original = 'I led the project';
    const tailored = 'I managed the project successfully';
    const diffs = computeBulletDiffs(original, tailored);
    
    const result = applyPatch(original, diffs, 'accept');
    
    expect(result).toBe(tailored);
  });

  it('applyPatch works for Reject action', () => {
    const original = 'I led the project';
    const tailored = 'I managed the project successfully';
    const diffs = computeBulletDiffs(original, tailored);
    
    const result = applyPatch(original, diffs, 'reject');
    
    expect(result).toBe(original);
  });
});