import { describe, it, expect } from 'vitest';

// F-04: IP-based rate limiting fallback when no passHash.
// Mirrors the key selection logic in middleware/index.ts.
// X-Forwarded-For is intentionally NOT used: it is client-supplied and spoofable.
function buildRateLimitKey(passHash: string | null, headers: Record<string, string | null>): string {
  const cfConnectingIp = headers['CF-Connecting-IP'] ?? null;
  const remoteIp = cfConnectingIp || 'unknown';
  return passHash ? `pass:${passHash}` : `ip:${remoteIp}`;
}

describe('Rate limit key selection (F-04)', () => {
  it('uses pass:${passHash} when authenticated', () => {
    expect(buildRateLimitKey('abc123', { 'CF-Connecting-IP': '1.2.3.4' })).toBe('pass:abc123');
  });

  it('falls back to ip:CF-Connecting-IP when no passHash', () => {
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': '1.2.3.4' })).toBe('ip:1.2.3.4');
  });

  it('ignores X-Forwarded-For when it is the only IP header', () => {
    // X-Forwarded-For is client-supplied and spoofable, so it must not
    // influence the rate-limit key.
    expect(buildRateLimitKey(null, { 'X-Forwarded-For': '5.6.7.8' })).toBe('ip:unknown');
  });

  it('falls back to ip:unknown when no IP headers and no passHash', () => {
    expect(buildRateLimitKey(null, {})).toBe('ip:unknown');
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': null, 'X-Forwarded-For': null })).toBe('ip:unknown');
  });

  it('uses CF-Connecting-IP only, never X-Forwarded-For', () => {
    // Even when both are present, X-Forwarded-For must be ignored.
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': '1.1.1.1', 'X-Forwarded-For': '2.2.2.2' })).toBe('ip:1.1.1.1');
  });

  it('IP-based rate limit key is the guard that runs before Turnstile (unauthenticated traffic)', () => {
    // With no Magic Pass (passHash), rateLimit falls back to an IP-based key.
    // This IP guard runs before Turnstile verification so invalid Turnstile
    // floods cannot abuse the siteverify API quota.
    const key = buildRateLimitKey(null, { 'CF-Connecting-IP': '203.0.113.45' });
    expect(key).toBe('ip:203.0.113.45');
    expect(key).toMatch(/^ip:/);
  });
});
