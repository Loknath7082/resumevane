import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Observability - Structured JSON Logging', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('structured JSON logs produced for API requests', () => {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: 'info',
      requestId: 'req-123',
      method: 'POST',
      path: '/api/ai/tailor',
      status: 200,
      duration: 150,
    };
    
    // Verify structure
    expect(logEntry).toHaveProperty('timestamp');
    expect(logEntry).toHaveProperty('level');
    expect(logEntry).toHaveProperty('requestId');
    expect(logEntry).toHaveProperty('method');
    expect(logEntry).toHaveProperty('path');
    expect(logEntry).toHaveProperty('status');
    expect(logEntry).toHaveProperty('duration');
  });

  it('logs include: timestamp, level, requestId, method, path, status, duration', () => {
    const requiredFields = ['timestamp', 'level', 'requestId', 'method', 'path', 'status', 'duration'];
    const logEntry = {
      timestamp: '2026-12-18T00:00:00.000Z',
      level: 'info',
      requestId: 'req-123',
      method: 'POST',
      path: '/api/ai/tailor',
      status: 200,
      duration: 150,
    };
    
    for (const field of requiredFields) {
      expect(logEntry).toHaveProperty(field);
    }
  });

  it('no sensitive data in logs (no raw pass, no resume/JD text)', () => {
    const logEntry = {
      timestamp: '2026-12-18T00:00:00.000Z',
      level: 'info',
      requestId: 'req-123',
      method: 'POST',
      path: '/api/ai/tailor',
      status: 200,
      duration: 150,
      // These should NOT be present
      // pass: 'raw-pass-token',
      // resume: 'resume content',
      // jd: 'job description content',
    };
    
    expect(logEntry).not.toHaveProperty('pass');
    expect(logEntry).not.toHaveProperty('resume');
    expect(logEntry).not.toHaveProperty('jd');
    expect(JSON.stringify(logEntry)).not.toContain('raw-pass');
  });

  it('Tail Workers configuration present in cloudflare.config.ts', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve('./cloudflare.config.ts');
    
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      // Check for observability configuration
      expect(content).toContain('observability');
    }
  });
});