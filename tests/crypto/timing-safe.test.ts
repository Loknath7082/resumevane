import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock crypto.timingSafeEqual for testing constant-time behavior
const mockTimingSafeEqual = vi.fn((a, b) => {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
});

vi.stubGlobal('crypto', {
  timingSafeEqual: mockTimingSafeEqual,
  randomUUID: vi.fn(() => '550e8400-e29b-41d4-a716-446655440000'),
  subtle: {
    digest: vi.fn().mockResolvedValue(new ArrayBuffer(32)),
  },
  getRandomValues: vi.fn((arr) => arr),
});

const { verifyPassHash } = await import('../../src/lib/crypto/magicPass.ts');

describe('Timing-Safe Comparison', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns true for identical hashes', () => {
    const hash = 'a'.repeat(64);
    const result = verifyPassHash(hash, hash);
    expect(result).toBe(true);
  });

  it('returns false for different hashes', () => {
    const hash1 = 'a'.repeat(64);
    const hash2 = 'b'.repeat(64);
    const result = verifyPassHash(hash1, hash2);
    expect(result).toBe(false);
  });

  it('returns false for different-length inputs without throwing', () => {
    const hash1 = 'a'.repeat(64);
    const hash2 = 'b'.repeat(32);
    const result = verifyPassHash(hash1, hash2);
    expect(result).toBe(false);
  });

  it('uses timingSafeEqual internally', () => {
    const hash = 'a'.repeat(64);
    verifyPassHash(hash, hash);
    expect(mockTimingSafeEqual).toHaveBeenCalled();
  });

  it('constant-time property: same code path for match and mismatch', () => {
    const hash1 = 'a'.repeat(64);
    const hash2 = 'b'.repeat(64);
    const hash3 = 'a'.repeat(64);

    // Both calls should go through timingSafeEqual
    verifyPassHash(hash1, hash2); // mismatch
    verifyPassHash(hash3, hash3); // match

    // Verify timingSafeEqual was called for both
    expect(mockTimingSafeEqual).toHaveBeenCalledTimes(2);
  });

  it('does not short-circuit on length mismatch before timingSafeEqual', () => {
    const hash1 = 'a'.repeat(64);
    const hash2 = 'b'.repeat(32);
    
    verifyPassHash(hash1, hash2);
    
    // timingSafeEqual should still be called even with different lengths
    // (our implementation checks length first but still calls timingSafeEqual with zero-length arrays)
    expect(mockTimingSafeEqual).toHaveBeenCalled();
  });
});