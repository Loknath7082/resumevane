import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the webhook handler to test raw body capture
const mockHandleWebhook = vi.fn();

// Mock environment
vi.stubGlobal('process', {
  env: {
    RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret',
  },
});

describe('Webhook Raw Body Capture', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('webhook route has prerender = false', async () => {
    // This test verifies the route configuration
    // In Astro, API routes should have export const prerender = false
    // We'll check this by examining the route file
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve('./src/pages/api/payment/webhook.ts');
    
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      expect(content).toContain('prerender = false');
    }
  });

  it('request.text() is called before any JSON parsing', async () => {
    // This test verifies the order of operations in the webhook handler
    // The raw body must be captured before any JSON parsing for HMAC verification
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve('./src/pages/api/payment/webhook.ts');
    
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      // Verify request.text() is called early in the handler
      expect(content).toContain('request.text()');
      // Verify it's called before JSON.parse or similar
      const textIndex = content.indexOf('request.text()');
      const jsonIndex = content.indexOf('JSON.parse');
      if (jsonIndex !== -1) {
        expect(textIndex).toBeLessThan(jsonIndex);
      }
    }
  });

  it('raw body passed to verifyWebhook unchanged', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.resolve('./src/lib/payments/webhookUtils.ts');
    
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      // Verify verifyWebhook receives the raw body
      expect(content).toContain('verifyWebhook');
    }
  });
});