/**
 * Razorpay Webhook Endpoint
 * Handles payment webhook notifications from Razorpay
 * 
 * IMPORTANT: Raw body must be captured BEFORE any JSON parsing
 * for HMAC verification to work correctly.
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { verifyWebhook, isPaymentProcessed, recordPayment, type D1Like } from '../../../lib/payments/webhookUtils.js';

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
export async function handleWebhook(request: Request, locals: { runtime?: { env: unknown } }): Promise<Response> {
  const env = locals.runtime?.env || {};
  const DB = (env as { DB: D1Like }).DB;
  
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
  if (!await verifyWebhook(rawBody, signature, env as { RAZORPAY_WEBHOOK_SECRET: string })) {
    return new Response(JSON.stringify({ error: 'Invalid signature' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Parse JSON after verification
  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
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

  // F-02: Strictly verify amount and currency BEFORE recording payment
  // so invalid webhooks never pollute the idempotency table.
  if (status === 'captured' && (payment.amount !== 4900 || payment.currency !== 'INR')) {
    return new Response(JSON.stringify({ error: 'Invalid payment amount or currency' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Keep retries possible until the activation trigger succeeds. Omit payer data.
  // Store the real raw webhook body for audit (not a placeholder).
  await recordPayment(DB, paymentId, orderId, status === 'captured' ? 'pending' : status, rawBody);
  
  // Handle payment status
  if (status === 'captured') {
    // F-02 + Local order binding: atomically validate and claim the local order
    // before issuing a Magic Pass. Reject unknown or already-paid orders.
    const claimStmt = DB.prepare(`
      UPDATE payment_orders SET status = 'paid'
      WHERE order_id = ? AND status = 'created' AND pass_hash IS NOT NULL
      AND amount = 4900 AND currency = 'INR' RETURNING order_id
    `);
    const claimed = await claimStmt.bind(orderId).first();
    if (!claimed) {
      // Check if the order exists at all to distinguish 400 vs 409
      const existing = await DB.prepare('SELECT status FROM payment_orders WHERE order_id = ?').bind(orderId).first() as { status: string } | null;
      if (!existing) {
        return new Response(JSON.stringify({ error: 'Unknown order_id' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (existing.status === 'created') {
        return Response.json({ error: 'Order missing pass binding; manual recovery required' }, { status: 503 });
      }
      return new Response(JSON.stringify({ error: 'Order already processed' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // C-1: Minimal acknowledgment only — never leak the raw Magic Pass token.
    return new Response(JSON.stringify({ ok: true }), {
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
