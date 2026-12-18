/**
 * Razorpay Webhook Endpoint
 * Handles payment webhook notifications from Razorpay
 * 
 * IMPORTANT: Raw body must be captured BEFORE any JSON parsing
 * for HMAC verification to work correctly.
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { verifyWebhook, isPaymentProcessed, recordPayment } from '../../../lib/payments/webhookUtils.js';
import { generateMagicPass, hashPass } from '../../../lib/crypto/magicPass.js';

interface RazorpayWebhookPayload {
  payload: {
    payment: {
      entity: {
        id: string;
        order_id: string;
        status: 'captured' | 'failed' | 'refunded' | 'pending';
        amount: number;
        currency: string;
      };
    };
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  return handleWebhook(request, locals);
};

/**
 * Handle webhook request - exported for testing
 */
export async function handleWebhook(request: Request, locals: any): Promise<Response> {
  const env = locals.runtime?.env || {};
  const DB = env.DB;
  
  if (!DB) {
    return new Response(JSON.stringify({ error: 'Database not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // CRITICAL: Capture raw body BEFORE any parsing
  const rawBody = await request.text();
  
  // Get signature from headers
  const signature = request.headers.get('x-razorpay-signature') || '';
  
  // Verify webhook signature
  if (!await verifyWebhook(rawBody, signature, env)) {
    return new Response(JSON.stringify({ error: 'Invalid signature' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Parse JSON after verification
  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const payment = payload.payload.payment.entity;
  const paymentId = payment.id;
  const orderId = payment.order_id;
  const status = payment.status;
  
  // Idempotency check - return 200 if already processed
  const alreadyProcessed = await isPaymentProcessed(DB, paymentId);
  if (alreadyProcessed) {
    return new Response(JSON.stringify({ message: 'OK' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Record payment for idempotency
  await recordPayment(DB, paymentId, orderId, status, rawBody);
  
  // Handle payment status
  if (status === 'captured') {
    // Generate Magic Pass
    const { pass, hash } = await generateMagicPass();
    
    // Store pass hash in database
    const expiresAt = new Date();
    expiresAt.setFullYear(expiresAt.getFullYear() + 1); // 1 year expiry
    
    const insertStmt = DB.prepare(`
      INSERT INTO passes (token_hash, credits, expires_at)
      VALUES (?, 7, ?)
    `);
    await insertStmt.bind(hash, expiresAt.toISOString()).run();
    
    return new Response(JSON.stringify({ 
      pass, 
      credits: 7,
      expiresAt: expiresAt.toISOString(),
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // For failed, refunded, or pending - just acknowledge
  return new Response(JSON.stringify({ message: `Payment ${status}` }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}