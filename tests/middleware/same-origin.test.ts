import { describe, it, expect } from 'vitest';

// F-06: Same-Origin check for state-changing /api/* requests
// Extracted logic from middleware/index.ts for unit testing

function checkSameOrigin(
  method: string,
  pathname: string,
  headers: Record<string, string | null>
): { allowed: boolean; status?: number; error?: string } {
  // Exempt webhook
  if (pathname.startsWith('/api/payment/webhook')) {
    return { allowed: true };
  }

  const isStateChanging = method === 'POST' || method === 'PUT' || method === 'DELETE';
  if (!isStateChanging) {
    return { allowed: true };
  }

  const secFetchSite = headers['Sec-Fetch-Site'] ?? null;
  const originHeader = headers['Origin'] ?? null;
  const refererHeader = headers['Referer'] ?? null;
  const requestOrigin = 'https://resumevane.dev';

  // Reject cross-site navigations
  if (secFetchSite === 'cross-site') {
    return { allowed: false, status: 403, error: 'Cross-origin request blocked' };
  }

  // Reject if BOTH Origin and Referer are missing
  if (!originHeader && !refererHeader) {
    return { allowed: false, status: 403, error: 'Origin or Referer header required' };
  }

  // Validate Origin against request origin
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      if (originUrl.origin !== requestOrigin) {
        return { allowed: false, status: 403, error: 'Cross-origin request blocked' };
      }
    } catch {
      return { allowed: false, status: 403, error: 'Invalid Origin header' };
    }
  }

  // Validate Referer against request origin
  if (refererHeader) {
    try {
      const refererUrl = new URL(refererHeader);
      if (refererUrl.origin !== requestOrigin) {
        return { allowed: false, status: 403, error: 'Cross-origin request blocked' };
      }
    } catch {
      return { allowed: false, status: 403, error: 'Invalid Referer header' };
    }
  }

  return { allowed: true };
}

describe('Same-Origin middleware check (F-06 / U-4)', () => {
  describe('GET requests are always allowed', () => {
    it('allows GET with no Origin/Referer', () => {
      const result = checkSameOrigin('GET', '/api/foo', {});
      expect(result.allowed).toBe(true);
    });

    it('allows GET with cross-site Sec-Fetch-Site', () => {
      const result = checkSameOrigin('GET', '/api/foo', { 'Sec-Fetch-Site': 'cross-site' });
      expect(result.allowed).toBe(true);
    });
  });

  describe('Webhook is exempt', () => {
    it('allows POST to /api/payment/webhook with no Origin/Referer', () => {
      const result = checkSameOrigin('POST', '/api/payment/webhook', {});
      expect(result.allowed).toBe(true);
    });
  });

  describe('State-changing requests without Origin/Referer', () => {
    it('returns 403 for POST with no Origin and no Referer', () => {
      const result = checkSameOrigin('POST', '/api/foo', {});
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
      expect(result.error).toBe('Origin or Referer header required');
    });

    it('returns 403 for PUT with no Origin and no Referer', () => {
      const result = checkSameOrigin('PUT', '/api/foo', {});
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });

    it('returns 403 for DELETE with no Origin and no Referer', () => {
      const result = checkSameOrigin('DELETE', '/api/foo', {});
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });
  });

  describe('Cross-site Sec-Fetch-Site', () => {
    it('returns 403 for POST with Sec-Fetch-Site: cross-site', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Sec-Fetch-Site': 'cross-site',
        'Origin': 'https://resumevane.dev',
      });
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
      expect(result.error).toBe('Cross-origin request blocked');
    });
  });

  describe('Valid same-origin requests', () => {
    it('allows POST with matching Origin header', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Origin': 'https://resumevane.dev',
      });
      expect(result.allowed).toBe(true);
    });

    it('allows POST with matching Referer header only', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Referer': 'https://resumevane.dev/checkout',
      });
      expect(result.allowed).toBe(true);
    });

    it('allows POST with both matching Origin and Referer', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Origin': 'https://resumevane.dev',
        'Referer': 'https://resumevane.dev/checkout',
      });
      expect(result.allowed).toBe(true);
    });

    it('allows POST with same-origin Sec-Fetch-Site', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Sec-Fetch-Site': 'same-origin',
        'Origin': 'https://resumevane.dev',
      });
      expect(result.allowed).toBe(true);
    });
  });

  describe('Mismatched origins', () => {
    it('returns 403 for Origin from different domain', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Origin': 'https://evil.com',
      });
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });

    it('returns 403 for Referer from different domain', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Referer': 'https://evil.com/checkout',
      });
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });

    it('returns 403 for invalid Origin header', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Origin': 'not-a-url',
      });
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });

    it('returns 403 for invalid Referer header', () => {
      const result = checkSameOrigin('POST', '/api/foo', {
        'Referer': 'not-a-url',
      });
      expect(result.allowed).toBe(false);
      expect(result.status).toBe(403);
    });
  });
});
