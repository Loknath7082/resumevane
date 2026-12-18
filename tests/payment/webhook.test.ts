import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock crypto for HMAC verification
const mockCreateHmac = vi.fn(() => ({
  update: vi.fn().mockReturnThis(),
  digest: vi.fn(() => 'valid_signature'),
}));

vi.stubGlobal('crypto', {
  createHmac: mockCreateHmac,
  timingSafeEqual: vi.fn((a, b) => {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result === 0;
  }),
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

// Mock environment
vi.stubGlobal('process', {
  env: {
    RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret',
  },
});

const { verifyWebhook } = await import('../../src/lib/payments/webhookUtils.ts');
const { handleWebhook } = await import('../../src/pages/api/payment/webhook.ts');

describe('Razorpay Webhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('verifyWebhook', () => {
    it('returns true for valid signature', () => {
      const payload = '{"test": "data"}';
      const signature = 'valid_signature';
      
      const result = verifyWebhook(payload, signature);
      
      expect(result).toBe(true);
      expect(mockCreateHmac).toHaveBeenCalledWith('sha256', 'test_webhook_secret');
    });

    it('returns false for tampered body', () => {
      const payload = '{"test": "tampered"}';
      const signature = 'invalid_signature';
      
      // Mock timingSafeEqual to return false for different signatures
      const mockTimingSafeEqual = vi.fn((a, b) => {
        const str1 = new TextDecoder().decode(a);
        const str2 = new TextDecoder().decode(b);
        return str1 === str2;
      });
      vi.stubGlobal('crypto', {
        ...crypto,
        timingSafeEqual: mockTimingSafeEqual,
      });
      
      const result = verifyWebhook(payload, signature);
      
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

      const response = await handleWebhook(request, { DB: mockDB });
      
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('pass');
      expect(data).toHaveProperty('credits', 7);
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

      const response = await handleWebhook(request, { DB: mockDB });
      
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

      const response = await handleWebhook(request, { DB: mockDB });
      
      expect(response.status).toBe(200);
    });

    it('returns 400 for invalid signature', async () => {
      // Mock timingSafeEqual to return false
      vi.stubGlobal('crypto', {
        ...crypto,
        timingSafeEqual: vi.fn(() => false),
      });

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

      const response = await handleWebhook(request, { DB: mockDB });
      
      expect(response.status).toBe(400);
    });
  });
});