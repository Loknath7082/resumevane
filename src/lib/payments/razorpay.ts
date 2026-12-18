/**
 * Razorpay Payment Integration
 * Creates orders with fixed amount of 4900 paise (₹49) for Magic Pass
 * Uses native Web fetch with Basic auth - no Node SDK dependency
 */

interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

interface CreateOrderParams {
  receipt: string;
}

interface Env {
  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
}

/**
 * Create a Razorpay order for Magic Pass purchase
 * Amount is hardcoded to 4900 paise (₹49) - not configurable
 * Uses native fetch with Basic auth to work on Cloudflare Workers
 * 
 * @param receipt - Unique receipt identifier
 * @param env - Environment bindings with Razorpay credentials
 * @returns Razorpay order object
 */
export async function createOrder(receipt: string, env: Env): Promise<RazorpayOrder> {
  // Hardcoded price: 4900 paise = ₹49
  const AMOUNT = 4900;
  const CURRENCY = 'INR';
  
  const keyId = env.RAZORPAY_KEY_ID;
  const keySecret = env.RAZORPAY_KEY_SECRET;
  
  if (!keyId || !keySecret) {
    throw new Error('Razorpay credentials not configured');
  }
  
  // Create Basic auth header
  const credentials = btoa(`${keyId}:${keySecret}`);
  
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: AMOUNT,
      currency: CURRENCY,
      payment_capture: true,
      receipt,
      notes: {
        product: 'resumevane_magic_pass',
        credits: '7',
      },
    }),
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Razorpay API error: ${response.status} ${errorText}`);
  }
  
  const order = await response.json() as RazorpayOrder;
  
  return order;
}