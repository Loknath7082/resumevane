/// <reference types="astro/client" />
import { defineMiddleware, sequence } from 'astro:middleware';
import type { APIContext, MiddlewareNext } from 'astro';
import { onRequest as securityHeaders } from './securityHeaders.js';
import { authenticatePass, type AuthResult } from './auth.js';
import { isAuthExemptRoute } from '../lib/auth-exempt.js';

/**
 * Auth middleware that only runs on /api/* routes
 * Extracts and validates Magic Pass from Authorization header
 */
const auth = defineMiddleware(async (context: APIContext, next: MiddlewareNext) => {
  // Only run on API routes
  if (!context.url.pathname.startsWith('/api/')) {
    return next();
  }

  // Skip auth for exempt routes (webhook HMAC-protected; create-order public)
  if (isAuthExemptRoute(context.url.pathname)) {
    return next();
  }

  const env = context.locals.runtime?.env;
  if (!env?.DB) {
    // H-4: fail-CLOSED when DB binding is missing on auth-protected routes.
    return new Response(JSON.stringify({ error: 'Service unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // F-06: Same-Origin check for state-changing requests
  const method = context.request.method;
  const isStateChanging = method === 'POST' || method === 'PUT' || method === 'DELETE';
  if (isStateChanging) {
    const secFetchSite = context.request.headers.get('Sec-Fetch-Site');
    const originHeader = context.request.headers.get('Origin');
    const refererHeader = context.request.headers.get('Referer');
    const requestUrl = context.url;

    // Reject cross-site navigations
    if (secFetchSite === 'cross-site') {
      return new Response(JSON.stringify({ error: 'Cross-origin request blocked' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Reject if BOTH Origin and Referer are missing
    if (!originHeader && !refererHeader) {
      return new Response(JSON.stringify({ error: 'Origin or Referer header required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate Origin against request origin
    if (originHeader) {
      try {
        const originUrl = new URL(originHeader);
        if (originUrl.origin !== requestUrl.origin) {
          return new Response(JSON.stringify({ error: 'Cross-origin request blocked' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid Origin header' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    // Validate Referer against request origin
    if (refererHeader) {
      try {
        const refererUrl = new URL(refererHeader);
        if (refererUrl.origin !== requestUrl.origin) {
          return new Response(JSON.stringify({ error: 'Cross-origin request blocked' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid Referer header' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
  }

  const authResult = await authenticatePass(context.request, { DB: env.DB });
  
  if (!authResult.success) {
    return new Response(JSON.stringify({ error: authResult.error }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Store auth result for downstream middleware/endpoints
  // Use tokenHash for rate limiting key
  const tokenHash = authResult.tokenHash || 'unknown';
  context.locals.passHash = tokenHash;
  context.locals.authResult = authResult;
  
  return next();
});

/**
 * Turnstile middleware - only for /api/* routes (except webhooks)
 */
const turnstile = defineMiddleware(async (context: APIContext, next: MiddlewareNext) => {
  // Only run on API routes
  if (!context.url.pathname.startsWith('/api/')) {
    return next();
  }

  // Skip turnstile for webhook endpoints
  if (context.url.pathname.startsWith('/api/payment/webhook')) {
    return next();
  }

  // Extract Turnstile token from header
  const turnstileToken = context.request.headers.get('cf-turnstile-response');
  
  if (!turnstileToken) {
    return new Response(JSON.stringify({ error: 'Turnstile token required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify with Cloudflare Siteverify API
  const env = context.locals.runtime?.env;
  const secret = env?.TURNSTILE_SECRET;
  
  if (!secret) {
    console.error('TURNSTILE_SECRET not configured');
    return new Response(JSON.stringify({ error: 'Turnstile not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const remoteip = context.request.headers.get('CF-Connecting-IP') || 
                   context.request.headers.get('X-Forwarded-For') || 
                   'unknown';

  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', turnstileToken);
  formData.append('remoteip', remoteip);

  // 10 second timeout for siteverify call
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const verificationResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    interface TurnstileVerificationResult {
      success: boolean;
      'error-codes'?: string[];
    }

    const verification: TurnstileVerificationResult = await verificationResponse.json();

    if (!verification.success) {
      return new Response(JSON.stringify({ 
        error: 'Turnstile verification failed', 
        codes: verification['error-codes'] 
      }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Mark as verified for downstream middleware/endpoints
    context.locals.turnstileVerified = true;
    return next();
  } catch (error) {
    clearTimeout(timeoutId);
    console.error('Turnstile verification error:', error);
    return new Response(JSON.stringify({ error: 'Turnstile verification failed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});

/**
 * Rate limit middleware - only for /api/* routes (except webhooks)
 */
const rateLimit = defineMiddleware(async (context: APIContext, next: MiddlewareNext) => {
  // Only run on API routes
  if (!context.url.pathname.startsWith('/api/')) {
    return next();
  }

  // Skip rate limit for webhook endpoints
  if (context.url.pathname.startsWith('/api/payment/webhook')) {
    return next();
  }

  // Read passHash from locals (set by auth middleware)
  const passHash = context.locals.passHash;

  const env = context.locals.runtime?.env;
  const rateLimiter = env?.RATE_LIMITER;
  
  if (!rateLimiter) {
    console.warn('RATE_LIMITER binding not configured, skipping rate limit');
    return next();
  }

  // F-04: Use pass hash as rate limit key, fall back to IP for unauthenticated requests
  const cfConnectingIp = context.request.headers.get('CF-Connecting-IP');
  const xForwardedFor = context.request.headers.get('X-Forwarded-For');
  const remoteIp = cfConnectingIp || xForwardedFor || 'unknown';
  const rateLimitKey = passHash ? `pass:${passHash}` : `ip:${remoteIp}`;

  const { success } = await rateLimiter.limit({ 
    key: rateLimitKey 
  });
  
  if (!success) {
    return new Response(JSON.stringify({ 
      error: 'Rate limited', 
      retry_after: 60 
    }), {
      status: 429,
      headers: { 
        'Content-Type': 'application/json', 
        'Retry-After': '60' 
      },
    });
  }
  
  return next();
});

// Security headers run on all responses
// Turnstile, auth, and rateLimit only run on /api/* routes
// Order matters: rateLimit (IP-based) runs BEFORE turnstile verification so
// invalid Turnstile floods cannot abuse the Turnstile siteverify API quota.
// Auth runs first so passHash is available for pass-based rate limiting.
export const onRequest = sequence(
  securityHeaders,
  auth,
  rateLimit,
  turnstile
);