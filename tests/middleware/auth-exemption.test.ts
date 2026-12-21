import { describe, it, expect } from 'vitest';
import { isAuthExemptRoute } from '../../src/lib/auth-exempt.js';

describe('C-3: Bearer-token auth exemption', () => {
  it('create-order is exempt — new customers can create a Razorpay order without a Bearer token', () => {
    expect(isAuthExemptRoute('/api/payment/create-order')).toBe(true);
  });

  it('create-order exemption applies to any create-order sub-path', () => {
    expect(isAuthExemptRoute('/api/payment/create-order/')).toBe(true);
  });

  it('ai/tailor is NOT exempt — a missing Bearer token must yield 401', () => {
    expect(isAuthExemptRoute('/api/ai/tailor')).toBe(false);
  });

  it('pass/status requires Bearer auth (pass-protected endpoint)', () => {
    expect(isAuthExemptRoute('/api/pass/status')).toBe(false);
  });

  it('webhook is exempt — HMAC-protected instead of Bearer-auth', () => {
    expect(isAuthExemptRoute('/api/payment/webhook')).toBe(true);
  });

  it('non-/api/ paths are not subject to auth exemption', () => {
    expect(isAuthExemptRoute('/about')).toBe(false);
    expect(isAuthExemptRoute('/')).toBe(false);
  });
});
