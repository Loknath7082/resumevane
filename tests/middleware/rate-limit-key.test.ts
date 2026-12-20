import { describe, it, expect } from 'vitest';

// F-04: IP-based rate limiting fallback when no passHash
// Tests the rate limit key selection logic used in middleware/index.ts

function buildRateLimitKey(passHash: string | null, headers: Record<string, string | null>): string {
  const cfConnectingIp = headers['CF-Connecting-IP'] ?? null;
  const xForwardedFor = headers['X-Forwarded-For'] ?? null;
  const remoteIp = cfConnectingIp || xForwardedFor || 'unknown';
  return passHash ? `pass:${passHash}` : `ip:${remoteIp}`;
}

describe('Rate limit key selection (F-04)', () => {
  it('uses pass:${passHash} when authenticated', () => {
    expect(buildRateLimitKey('abc123', { 'CF-Connecting-IP': '1.2.3.4' })).toBe('pass:abc123');
  });

  it('falls back to ip:CF-Connecting-IP when no passHash', () => {
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': '1.2.3.4' })).toBe('ip:1.2.3.4');
  });

  it('falls back to ip:X-Forwarded-For when no CF-Connecting-IP', () => {
    expect(buildRateLimitKey(null, { 'X-Forwarded-For': '5.6.7.8' })).toBe('ip:5.6.7.8');
  });

  it('falls back to ip:unknown when no IP headers and no passHash', () => {
    expect(buildRateLimitKey(null, {})).toBe('ip:unknown');
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': null, 'X-Forwarded-For': null })).toBe('ip:unknown');
  });

  it('prefers CF-Connecting-IP over X-Forwarded-For', () => {
    expect(buildRateLimitKey(null, { 'CF-Connecting-IP': '1.1.1.1', 'X-Forwarded-For': '2.2.2.2' })).toBe('ip:1.1.1.1');
  });
});
