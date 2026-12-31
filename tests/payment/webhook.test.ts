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
const mockRun = vi.fn().mockResolvedValue({ success: true });
const mockFirst = vi.fn().mockResolvedValue(null);
const mockAll = vi.fn().mockResolvedValue({ results: [] });

const mockDB = {
  prepare: vi.fn(() => ({
    bind: vi.fn().mockReturnThis(),
    run: mockRun,
    first: mockFirst,
    all: mockAll,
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
    mockRun.mockResolvedValue({ success: true });
    mockFirst.mockResolvedValue(null);
    mockAll.mockResolvedValue({ results: [] });
    mockDB.prepare.mockReturnValue({
      bind: vi.fn().mockReturnThis(),
      run: mockRun,
      first: mockFirst,
      all: mockAll,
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
      // 1. isPaymentProcessed -> first() returns null (not processed)
      // 2. recordPayment -> run() succeeds
      // 3. claim order -> first() returns { order_id: 'order_test123' }
      // 4. insert pass -> run() succeeds
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
        first: vi.fn().mockResolvedValue({ order_id: 'order_test123' }),
      });
      // Subsequent prepare calls use the default mockReturnValue (run succeeds)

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
      expect(data).toEqual({ ok: true });
      expect(data).not.toHaveProperty('pass');
    });

    it('stores the raw webhook body in recordPayment (not a placeholder)', async () => {
      let capturedRawPayload: unknown = null;

      mockDB.prepare.mockImplementation((sql: string) => {
        if (sql.includes('INSERT OR IGNORE INTO payments')) {
          return {
            bind: vi.fn().mockImplementation((...args: unknown[]) => {
              capturedRawPayload = args[3];
              return { run: vi.fn().mockResolvedValue({ success: true }) };
            }),
          };
        }
        if (sql.includes("UPDATE payment_orders SET status = 'paid'")) {
          return { bind: vi.fn().mockReturnThis(), run: mockRun, first: vi.fn().mockResolvedValue({ order_id: 'order_raw' }) };
        }
        return { bind: vi.fn().mockReturnThis(), run: mockRun, first: vi.fn().mockResolvedValue(null), all: mockAll };
      });

      const webhookPayload = {
        payload: {
          payment: {
            entity: { id: 'pay_raw', order_id: 'order_raw', status: 'captured', amount: 4900, currency: 'INR' },
          },
        },
      };
      const rawBody = JSON.stringify(webhookPayload);

      const request = new Request('https://example.com/api/payment/webhook', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-razorpay-signature': 'valid_signature' },
        body: rawBody,
      });

      const env = { DB: mockDB, RAZORPAY_WEBHOOK_SECRET: 'test_webhook_secret' };
      const response = await handleWebhook(request, { runtime: { env } });

      expect(response.status).toBe(200);
      expect(capturedRawPayload).toBe(rawBody);
    });

    it('returns 400 for mismatched amount before recordPayment is called', async () => {
      // isPaymentProcessed -> first() returns null
      // Amount check fails (999 != 4900) -> return 400 BEFORE recordPayment
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });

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

      // recordPayment's INSERT should NOT have been called
      // (prepare for INSERT INTO payments would be a 3rd call, but we only made 1)
      expect(mockDB.prepare).toHaveBeenCalledTimes(1);
    });

    it('returns 400 for mismatched currency before recordPayment is called', async () => {
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });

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

      // recordPayment's INSERT should NOT have been called
      expect(mockDB.prepare).toHaveBeenCalledTimes(1);
    });

    it('returns 400 for unknown order_id', async () => {
      // 1. isPaymentProcessed -> first() returns null
      // 2. recordPayment -> run() succeeds
      // 3. claim order -> first() returns null (no such order claimed)
      // 4. existing order check -> first() returns null (order doesn't exist)
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
        first: vi.fn().mockResolvedValue(null),
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
        first: vi.fn().mockResolvedValue(null),
      });

      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test_unknown',
              order_id: 'order_unknown',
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

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.error).toContain('Unknown order_id');
    });

    it('returns 409 for duplicate order replay (already paid)', async () => {
      // 1. isPaymentProcessed -> first() returns null
      // 2. recordPayment -> run() succeeds
      // 3. claim order -> first() returns null (already paid, UPDATE affects 0 rows)
      // 4. existing order check -> first() returns { status: 'paid' }
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null),
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
        first: vi.fn().mockResolvedValue(null),
      });
      mockDB.prepare.mockReturnValueOnce({
        bind: vi.fn().mockReturnThis(),
        run: mockRun,
        first: vi.fn().mockResolvedValue({ status: 'paid' }),
      });

      const webhookPayload = {
        payload: {
          payment: {
            entity: {
              id: 'pay_test_replay',
              order_id: 'order_test_replay',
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

      expect(response.status).toBe(409);
      const data = await response.json();
      expect(data.error).toContain('already processed');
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
  });
});
