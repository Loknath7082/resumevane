/**
 * Razorpay Payment Integration
 * Creates orders with fixed amount of 4900 paise (₹49) for Magic Pass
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

/**
 * Create a Razorpay order for Magic Pass purchase
 * Amount is hardcoded to 4900 paise (₹49) - not configurable
 * 
 * @param receipt - Unique receipt identifier
 * @returns Razorpay order object
 */
export async function createOrder(receipt: string): Promise<RazorpayOrder> {
  // Hardcoded price: 4900 paise = ₹49
  const AMOUNT = 4900;
  const CURRENCY = 'INR';
  
  // In production, this would use the Razorpay SDK
  // For now, return a mock order structure
  const order: RazorpayOrder = {
    id: `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    amount: AMOUNT,
    currency: CURRENCY,
    receipt,
    notes: {
      product: 'resumevane_magic_pass',
      credits: '7',
    },
  };
  
  return order;
}