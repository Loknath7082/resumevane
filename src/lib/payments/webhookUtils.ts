/**
 * Razorpay Webhook Utilities
 * Handles HMAC verification and idempotency using Web Crypto API
 */

interface Env {
  RAZORPAY_WEBHOOK_SECRET: string;
}

// Minimal structural shape of the D1 binding used by the idempotency helpers.
export interface D1Like {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      first: () => Promise<unknown | null>;
      run: () => Promise<unknown>;
    };
  };
}

/**
 * Verify Razorpay webhook signature using HMAC-SHA256 with Web Crypto API
 * 
 * @param payload - Raw request body as string
 * @param signature - X-Razorpay-Signature header value
 * @param env - Environment bindings with webhook secret
 * @returns true if signature is valid
 */
export async function verifyWebhook(payload: string, signature: string, env: Env): Promise<boolean> {
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
  
  if (!webhookSecret) {
    console.warn('RAZORPAY_WEBHOOK_SECRET not configured');
    return false;
  }
  
  try {
    // Create HMAC using the webhook secret
    const key = new TextEncoder().encode(webhookSecret);
    const data = new TextEncoder().encode(payload);
    
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify']
    );
    
    const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, data);
    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    // Constant-time comparison
    return crypto.timingSafeEqual(
      new TextEncoder().encode(expectedSignature),
      new TextEncoder().encode(signature)
    );
  } catch (error) {
    console.error('Webhook verification error:', error);
    return false;
  }
}

/**
 * Check if payment ID has already been processed (idempotency)
 * 
 * @param db - D1 database binding
 * @param paymentId - Razorpay payment ID
 * @returns true if already processed
 */
export async function isPaymentProcessed(db: D1Like, paymentId: string): Promise<boolean> {
  const stmt = db.prepare("SELECT 1 FROM payments WHERE razorpay_payment_id = ? AND status = 'captured'");
  const result = await stmt.bind(paymentId).first();
  return !!result;
}

/**
 * Record payment in database for idempotency
 * 
 * @param db - D1 database binding
 * @param paymentId - Razorpay payment ID
 * @param orderId - Razorpay order ID
 * @param status - Payment status
 * @param rawPayload - Full webhook payload for audit
 */
export async function recordPayment(
  db: D1Like,
  paymentId: string,
  orderId: string,
  status: string,
  rawPayload: string
): Promise<void> {
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO payments (razorpay_payment_id, razorpay_order_id, status, raw_payload)
    VALUES (?, ?, ?, ?)
  `);
  await stmt.bind(paymentId, orderId, status, rawPayload).run();
}
