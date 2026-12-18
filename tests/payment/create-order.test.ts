import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

// Mock environment variables
vi.stubGlobal('process', {
  env: {
    RAZORPAY_KEY_ID: 'test_key_id',
    RAZORPAY_KEY_SECRET: 'test_key_secret',
  },
});

// Mock btoa for Basic auth
vi.stubGlobal('btoa', vi.fn((str: string) => Buffer.from(str).toString('base64')));

const { createOrder } = await import('../../src/lib/payments/razorpay.ts');

describe('Razorpay Order Creation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it('creates order with amount 4900 paise (₹49)', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'order_test123',
        amount: 4900,
        currency: 'INR',
        receipt: 'receipt_test123',
      }),
    });

    const env = {
      RAZORPAY_KEY_ID: 'test_key_id',
      RAZORPAY_KEY_SECRET: 'test_key_secret',
    };

    const result = await createOrder('receipt_test123', env);

    expect(result).toHaveProperty('id');
    expect(result.amount).toBe(4900);
    expect(result.currency).toBe('INR');
    
    // Verify fetch was called with correct parameters
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.razorpay.com/v1/orders',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Authorization': expect.stringMatching(/^Basic /),
          'Content-Type': 'application/json',
        }),
        body: expect.stringContaining('"amount":4900'),
      })
    );
  });

  it('amount is hardcoded to 4900, not from parameter', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'order_test123',
        amount: 4900,
        currency: 'INR',
        receipt: 'receipt_test123',
      }),
    });

    const env = {
      RAZORPAY_KEY_ID: 'test_key_id',
      RAZORPAY_KEY_SECRET: 'test_key_secret',
    };

    await createOrder('receipt_test123', env);

    // Verify the amount passed to Razorpay is always 4900
    const callArgs = mockFetch.mock.calls[0][1];
    const body = JSON.parse(callArgs.body as string);
    expect(body.amount).toBe(4900);
    // Amount should not be configurable via parameter
  });

  it('includes product and credits in notes', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'order_test123',
        amount: 4900,
        currency: 'INR',
        receipt: 'receipt_test123',
      }),
    });

    const env = {
      RAZORPAY_KEY_ID: 'test_key_id',
      RAZORPAY_KEY_SECRET: 'test_key_secret',
    };

    await createOrder('receipt_test123', env);

    const callArgs = mockFetch.mock.calls[0][1];
    const body = JSON.parse(callArgs.body as string);
    expect(body.notes).toBeDefined();
    expect(body.notes.product).toBe('resumevane_magic_pass');
    expect(body.notes.credits).toBe('7');
  });

  it('throws error if Razorpay order creation fails', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => 'Bad Request',
    });

    const env = {
      RAZORPAY_KEY_ID: 'test_key_id',
      RAZORPAY_KEY_SECRET: 'test_key_secret',
    };

    await expect(createOrder('receipt_test123', env)).rejects.toThrow('Razorpay API error');
  });
});