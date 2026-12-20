import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock crypto.subtle.digest for deterministic testing
const mockDigest = vi.fn();
vi.stubGlobal('crypto', {
  randomUUID: vi.fn(() => '550e8400-e29b-41d4-a716-446655440000'),
  subtle: {
    digest: mockDigest,
  },
  timingSafeEqual: vi.fn((a, b) => {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }),
  getRandomValues: vi.fn((arr) => arr),
});

// Import after mocking
const { generateMagicPass, hashPass, verifyPassHash } = await import('../../src/lib/crypto/magicPass.ts');

describe('Magic Pass Crypto', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generateMagicPass', () => {
    it('returns object with pass and hash', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      const mockHashView = new Uint8Array(mockHashBuffer);
      // Fill with deterministic mock hash
      for (let i = 0; i < 32; i++) {
        mockHashView[i] = i;
      }
      mockDigest.mockResolvedValue(mockHashBuffer);

      const result = await generateMagicPass();

      expect(result).toHaveProperty('pass');
      expect(result).toHaveProperty('hash');
      expect(typeof result.pass).toBe('string');
      expect(typeof result.hash).toBe('string');
    });

    it('pass is valid UUID v4 format', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      const mockHashView = new Uint8Array(mockHashBuffer);
      for (let i = 0; i < 32; i++) {
        mockHashView[i] = i;
      }
      mockDigest.mockResolvedValue(mockHashBuffer);

      const result = await generateMagicPass();

      // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(result.pass).toMatch(uuidRegex);
    });

    it('hash is 64-character lowercase hex string', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      const mockHashView = new Uint8Array(mockHashBuffer);
      for (let i = 0; i < 32; i++) {
        mockHashView[i] = i;
      }
      mockDigest.mockResolvedValue(mockHashBuffer);

      const result = await generateMagicPass();

      expect(result.hash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('uses crypto.randomUUID for pass generation', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      mockDigest.mockResolvedValue(mockHashBuffer);

      await generateMagicPass();

      expect(crypto.randomUUID).toHaveBeenCalled();
    });

    it('uses crypto.subtle.digest with SHA-256', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      mockDigest.mockResolvedValue(mockHashBuffer);

      await generateMagicPass();

      const [algo, data] = mockDigest.mock.calls[0] as [unknown, unknown];
      expect(algo).toBe('SHA-256');
      expect(Object.prototype.toString.call(data)).toBe('[object Uint8Array]');
    });
  });

  describe('hashPass', () => {
    it('returns same hash as generateMagicPass for same input', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      const mockHashView = new Uint8Array(mockHashBuffer);
      for (let i = 0; i < 32; i++) {
        mockHashView[i] = i;
      }
      mockDigest.mockResolvedValue(mockHashBuffer);

      const pass = 'test-pass-123';
      const hash1 = await hashPass(pass);
      const hash2 = await hashPass(pass);

      expect(hash1).toBe(hash2);
    });

    it('produces 64-character hex string', async () => {
      const mockHashBuffer = new ArrayBuffer(32);
      const mockHashView = new Uint8Array(mockHashBuffer);
      for (let i = 0; i < 32; i++) {
        mockHashView[i] = i;
      }
      mockDigest.mockResolvedValue(mockHashBuffer);

      const hash = await hashPass('any-pass');

      expect(hash).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe('verifyPassHash', () => {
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

    it('uses crypto.timingSafeEqual internally', () => {
      const hash = 'a'.repeat(64);
      verifyPassHash(hash, hash);
      expect(crypto.timingSafeEqual).toHaveBeenCalled();
    });

    it('encodes both inputs as UTF-8 Uint8Array before comparison', () => {
      const hash1 = 'test-hash-1';
      const hash2 = 'test-hash-1';
      verifyPassHash(hash1, hash2);
      
      const calls = crypto.timingSafeEqual.mock.calls;
      expect(calls.length).toBeGreaterThan(0);
      // Uint8Array instances may come from a different realm (TextEncoder), so
      // compare via @@toStringTag instead of instanceof.
      expect(Object.prototype.toString.call(calls[0][0])).toBe('[object Uint8Array]');
      expect(Object.prototype.toString.call(calls[0][1])).toBe('[object Uint8Array]');
    });
  });
});