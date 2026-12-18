/**
 * GET /api/pass/status
 * Returns remaining credits and expiry for a valid Magic Pass
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { authenticatePass } from '../../../middleware/auth.js';

export const GET: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime?.env || {};
  
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'Database not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const authResult = await authenticatePass(request, env);
  
  if (!authResult.success) {
    return new Response(JSON.stringify({ error: authResult.error }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  return new Response(JSON.stringify({
    credits: authResult.credits,
    expiresAt: authResult.expiresAt,
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};