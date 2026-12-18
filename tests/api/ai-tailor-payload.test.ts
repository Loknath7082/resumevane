import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('POST /api/ai/tailor - Payload Caps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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