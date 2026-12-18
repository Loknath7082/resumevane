/// <reference types="astro/client" />
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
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