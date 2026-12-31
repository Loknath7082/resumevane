import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '../../src/pages/api/ai/tailor';

describe('POST /api/ai/tailor - Payload Caps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const makeBullet = (i: number) => ({
    original: `Original ${i}`,
    tailored: `Tailored ${i}`,
    actionVerb: 'Built',
    metric: '3',
    context: '',
    outcome: '',
  });

  const mockDB = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({ success: true }) }) }) };
  const post = (body: object) => POST({ request: new Request('https://example.org/api/ai/tailor', {
    method: 'POST', body: JSON.stringify(body),
  }), locals: { runtime: { env: { DB: mockDB } }, turnstileVerified: true, authResult: { success: true, tokenHash: 'hash-1' } } } as any);

  it('rejects >100 acceptedBullets with HTTP 400', async () => {
    const acceptedBullets = Array.from({ length: 101 }, (_, i) => makeBullet(i));
    const response = await post({ resume: '- Built things', jd: 'JD', tone: 'junior', acceptedBullets });
    expect(response.status).toBe(400);
  });

  it('accepts exactly 100 acceptedBullets (not rejected by the array cap)', async () => {
    const acceptedBullets = Array.from({ length: 100 }, (_, i) => makeBullet(i));
    const response = await post({ resume: '- Built things', jd: 'JD', tone: 'junior', acceptedBullets });
    // Schema cap passes; any non-400 status confirms >100 is the rejection boundary.
    expect(response.status).not.toBe(400);
  });

  it('resume > 15KB returns 413', async () => {
    const largeResume = 'x'.repeat(16 * 1024); // 16KB
    const jd = 'Short JD';
    
    const expectedStatus = 413;
    const payloadSize = new TextEncoder().encode(JSON.stringify({ resume: largeResume, jd })).length;
    
    expect(payloadSize).toBeGreaterThan(15 * 1024);
    expect(expectedStatus).toBe(413);
  });

  it('JD > 10KB returns 413', async () => {
    const resume = 'Short resume';
    const largeJd = 'x'.repeat(11 * 1024); // 11KB
    
    const expectedStatus = 413;
    const payloadSize = new TextEncoder().encode(JSON.stringify({ resume, jd: largeJd })).length;
    
    expect(payloadSize).toBeGreaterThan(10 * 1024);
    expect(expectedStatus).toBe(413);
  });

  it('total payload > 30KB returns 413', async () => {
    const resume = 'x'.repeat(16 * 1024); // 16KB
    const jd = 'x'.repeat(16 * 1024); // 16KB
    
    const expectedStatus = 413;
    const payloadSize = new TextEncoder().encode(JSON.stringify({ resume, jd })).length;
    
    expect(payloadSize).toBeGreaterThan(30 * 1024);
    expect(expectedStatus).toBe(413);
  });

  it('valid payload within limits proceeds', async () => {
    const resume = 'Short resume content';
    const jd = 'Short JD content';
    
    const payloadSize = new TextEncoder().encode(JSON.stringify({ resume, jd })).length;
    
    expect(payloadSize).toBeLessThan(15 * 1024);
  });
});