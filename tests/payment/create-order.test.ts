import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Razorpay SDK
const mockRazorpay = {
  orders: {
    create: vi.fn(),
  },
};

vi.stubGlobal('Razorpay', vi.fn(() => mockRazorpay));

// Mock environment variables
vi.stubGlobal('process', {
  env: {
    RAZORPAY_KEY_ID: 'test_key_id',
    RAZORPAY_KEY_SECRET: 'test_key_secret',
  },
});

const { createOrder } = await import('../../src/lib/payments/razorpay.ts');

describe('Razorpay Order Creation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates order with amount 4900 paise (₹49)', async () => {
    mockRazorpay.orders.create.mockResolvedValue({
      id: 'order_test123',
      amount: 4900,
      currency: 'INR',
      receipt: 'receipt_test123',
    });

    const result = await createOrder('receipt_test123');

    expect(result).toHaveProperty('id');
    expect(result.amount).toBe(4900);
    expect(result.currency).toBe('INR');
    expect(mockRazorpay.orders.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 4900,
        currency: 'INR',
        receipt: 'receipt_test123',
      })
    );
  });

  it('amount is hardcoded to 4900, not from parameter', async () => {
    mockRazorpay.orders.create.mockResolvedValue({
      id: 'order_test123',
      amount: 4900,
      currency: 'INR',
      receipt: 'receipt_test123',
    });

    await createOrder('receipt_test123');

    // Verify the amount passed to Razorpay is always 4900
    const callArgs = mockRazorpay.orders.create.mock.calls[0][0];
    expect(callArgs.amount).toBe(4900);
    // Amount should not be configurable via parameter
  });

  it('includes product and credits in notes', async () => {
    mockRazorpay.orders.create.mockResolvedValue({
      id: 'order_test123',
      amount: 4900,
      currency: 'INR',
      receipt: 'receipt_test123',
    });

    await createOrder('receipt_test123');

    const callArgs = mockRazorpay.orders.create.mock.calls[0][0];
    expect(callArgs.notes).toBeDefined();
    expect(callArgs.notes.product).toBe('resumevane_magic_pass');
    expect(callArgs.notes.credits).toBe('7');
  });

  it('throws error if Razorpay order creation fails', async () => {
    mockRazorpay.orders.create.mockRejectedValue(new Error('Razorpay API error'));

    await expect(createOrder('receipt_test123')).rejects.toThrow('Razorpay API error');
  });
});