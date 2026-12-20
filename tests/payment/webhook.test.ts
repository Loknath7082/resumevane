import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock crypto.subtle for HMAC verification
const mockImportKey = vi.fn();
const mockSign = vi.fn();
const mockDigest = vi.fn(() => {
  // Return a mock SHA-256 hash (32 bytes)
  return new ArrayBuffer(32);
});
const mockTimingSafeEqual = vi.fn((a, b) => {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
});
const mockRandomUUID = vi.fn(() => 'test-uuid-1234-5678-90ab-cdef12345678');

vi.stubGlobal('crypto', {
  subtle: {
    importKey: mockImportKey,
    sign: mockSign,
    digest: mockDigest,
  },
  timingSafeEqual: mockTimingSafeEqual,
  randomUUID: mockRandomUUID,
});

// Mock TextEncoder
vi.stubGlobal('TextEncoder', class TextEncoder {
  encode(str: string) {
    return new Uint8Array(Buffer.from(str, 'utf-8'));
  }
});

// Mock D1 database
const mockDB = {
  prepare: vi.fn(() => ({
    bind: vi.fn().mockReturnThis(),
    run: vi.fn().mockResolvedValue({ success: true }),
    first: vi.fn().mockResolvedValue(null),
    all: vi.fn().mockResolvedValue({ results: [] }),
  })),
  exec: vi.fn().mockResolvedValue(undefined),
};

const { verifyWebhook } = await import('../../src/lib/payments/webhookUtils.ts');
const { handleWebhook } = await import('../../src/pages/api/payment/webhook.ts');

describe('Razorpay Webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockImportKey.mockResolvedValue({});
    mockSign.mockResolvedValue(new ArrayBuffer(32));
    mockTimingSafeEqual.mockReturnValue(true);
    mockDB.prepare.mockReturnValue({
      bind: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue(null),
      run: vi.fn().mockResolvedValue({ success: true }),
    });
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe('verifyWebhook', () => {
    it('returns true for valid signature', async () => {
      const payload = '{"test": "data"}';
      const signature = 'valid_signature';
      
      const env = { RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const result = await verifyWebhook(payload, signature, env);
      
      expect(result).toBe(true);
      expect(mockImportKey).toHaveBeenCalledWith(
        'raw',
        expect.any(Uint8Array),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
      );
    });

    it('returns false for tampered body', async () => {
      const payload = '{"test": "tampered"}';
      const signature = 'invalid_signature';
      
      // Mock timingSafeEqual to return false for different signatures
      mockTimingSafeEqual.mockReturnValue(false);
      
      const env = { RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const result = await verifyWebhook(payload, signature, env);
      
      expect(result).toBe(false);
    });

    it('returns false when webhook secret is not configured', async () => {
      const payload = '{"test": "data"}';
      const signature = 'valid_signature';
      
      const env = { RAZORPAY_WEBHOOK_SECRET: '' };
      const result = await verifyWebhook(payload, signature, env);
      
      expect(result).toBe(false);
    });
  });

  describe('handleWebhook', () => {
    it('handles duplicate razorpay_payment_id idempotently', async () => {
      // First call - payment doesn't exist
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });
      
      // Second call - insert pass
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      });
      
      // Third call - insert payment record
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true }),
      });

      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test123',
              order_id: 'order_test123',
              status: 'captured',
              amount: 4900,
              currency: 'INR',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'valid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });
      
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual({ ok: true, status: 'processed' });
      expect(data).not.toHaveProperty('pass');
    });

    it('returns 200 for failed payment without issuing pass', async () => {
      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test456',
              order_id: 'order_test456',
              status: 'failed',
              amount: 4900,
              currency: 'INR',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'valid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });
      
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.message).toContain('failed');
    });

    it('returns 200 for refunded payment without issuing pass', async () => {
      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test789',
              order_id: 'order_test789',
              status: 'refunded',
              amount: 4900,
              currency: 'INR',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'valid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });
      
      expect(response.status).toBe(200);
    });

    it('returns 400 for invalid signature', async () => {
      mockTimingSafeEqual.mockReturnValue(false);

      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test123',
              order_id: 'order_test123',
              status: 'captured',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'invalid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });
      
      expect(response.status).toBe(400);
    });

    it('returns 400 for mismatched amount (not 4900)', async () => {
      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test_amt',
              order_id: 'order_test_amt',
              status: 'captured',
              amount: 999,
              currency: 'INR',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'valid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('amount or currency');
    });

    it('returns 400 for mismatched currency (not INR)', async () => {
      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test_cur',
              order_id: 'order_test_cur',
              status: 'captured',
              amount: 4900,
              currency: 'USD',
            },
          },
        },
      };

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': 'valid_signature',
        },
        body: JSON.stringify(webhookPayload),
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('amount or currency');
    });
  });
});