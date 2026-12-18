/// <reference types="astro/client" />
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  // Read passHash from locals (set by auth middleware)
  const passHash = context.locals.passHash;
  
  // Free mode endpoints skip rate limiting
  if (!passHash) {
    return next();
  }

  const env = context.locals.runtime?.env;
  const rateLimiter = env?.RATE_LIMITER;
  
  if (!rateLimiter) {
    console.warn('RATE_LIMITER binding not configured, skipping rate limit');
    return next();
  }

  // Use pass hash as rate limit key: pass:${passHash}
  const { success } = await rateLimiter.limit({ 
    key: `pass:${passHash}` 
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