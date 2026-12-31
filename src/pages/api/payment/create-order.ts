/**
 * POST /api/payment/create-order
 * Creates a Razorpay order for Magic Pass purchase
 * Amount is hardcoded to 4900 paise (₹49) on server side
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { createOrder } from '../../../lib/payments/razorpay.js';

// Minimal structural shape of the D1 binding used to persist payment orders.
interface D1Like {
  prepare: (sql: string) => {
    bind: (...args: unknown[]) => {
      run: () => Promise<unknown>;
    };
  };
}

interface PaymentEnv {
  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
  DB: D1Like;
  SESSIONS: unknown;
  RATE_LIMITER: unknown;
  AI: unknown;
  TURNSTILE_SECRET: string;
  RAZORPAY_WEBHOOK_SECRET: string;
}

export const POST: APIRoute = async ({ locals, request }) => {
  const env = locals.runtime?.env as PaymentEnv;
  
  if (!env?.DB || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) {
    return new Response(JSON.stringify({ error: 'Payment not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const body = await request.json().catch(() => null) as { passHash?: string } | null;
  const hash = body?.passHash;
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) {
    return Response.json({ error: 'Missing pass hash' }, { status: 400 });
  }
  const receipt = `rcpt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  
  try {
    const order = await createOrder(receipt, env);
    
    // Persist the local order for atomic validation in the webhook
    const insertStmt = env.DB.prepare(`
      INSERT INTO payment_orders (order_id, amount, currency, pass_hash)
      VALUES (?, ?, ?, ?)
    `);
    await insertStmt.bind(order.id, order.amount, order.currency, hash).run();
    
    return new Response(JSON.stringify({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Order creation failed:', error);
    return new Response(JSON.stringify({ error: 'Failed to create order' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
