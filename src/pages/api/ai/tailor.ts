/**
 * POST /api/ai/tailor
 * Main AI tailoring endpoint with full middleware chain:
 * Turnstile -> Rate Limit -> Auth -> Credit Deduction -> AI -> Response
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { authenticatePass } from '../../../middleware/auth.js';

interface TailorRequest {
  resume: string;
  jd: string;
  tone: 'fresher' | 'junior' | 'senior';
  facts?: Array<{ questionId: string; fact: string }>;
  turnstileToken: string;
}

interface TailorResponse {
  tailoredBullets: Array<{
    original: string;
    tailored: string;
    actionVerb: string;
    metric: string;
    context: string;
    outcome: string;
  }>;
  toneProfile: 'fresher' | 'junior' | 'senior';
  interviewFacts?: Array<{ questionId: string; answer: string; extractedFact: string }>;
  humanizedVersion: string;
  applicationPack?: {
    tailoredResumeMarkdown: string;
    linkedInSync: { headline: string; about: string };
    coldDM: { subject: string; body: string; cta: string };
    interviewQA: Array<{ question: string; answer: string }>;
  };
  credits: number;
}

export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime?.env || {};
  
  if (!env.DB || !env.AI || !env.RATE_LIMITER) {
    return new Response(JSON.stringify({ error: 'Required bindings not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // 1. Payload size validation
  const contentLength = request.headers.get('content-length');
  if (contentLength && parseInt(contentLength) > 30 * 1024) {
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  let body: TailorRequest;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Validate individual field sizes
  const resumeSize = new TextEncoder().encode(body.resume).length;
  const jdSize = new TextEncoder().encode(body.jd).length;
  
  if (resumeSize > 15 * 1024) {
    return new Response(JSON.stringify({ error: 'Resume too large (max 15KB)' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  if (jdSize > 10 * 1024) {
    return new Response(JSON.stringify({ error: 'Job description too large (max 10KB)' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // 2. Turnstile verification
  if (!body.turnstileToken) {
    return new Response(JSON.stringify({ error: 'Missing Turnstile token' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const turnstileResponse = await fetch(
    `https://challenges.cloudflare.com/turnstile/v0/siteverify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET || '',
        response: body.turnstileToken,
      }),
    }
  );
  
  const turnstileResult: { success: boolean } = await turnstileResponse.json();
  if (!turnstileResult.success) {
    return new Response(JSON.stringify({ error: 'Turnstile verification failed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // 3. Rate limiting (2 req/min per pass)
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const token = authHeader.slice(7).trim();
  const rateLimitKey = `tailor:${token}`;
  
  const rateLimitResult = await env.RATE_LIMITER.limit({ key: rateLimitKey });
  if (!rateLimitResult.success) {
    return new Response(JSON.stringify({ error: 'Rate limited' }), {
      status: 429,
      headers: { 
        'Content-Type': 'application/json',
        'Retry-After': '60',
      },
    });
  }
  
  // 4. Auth & Credit Deduction (atomic)
  const authResult = await authenticatePass(request, env);
  if (!authResult.success) {
    return new Response(JSON.stringify({ error: authResult.error }), {
      status: authResult.error === 'Invalid or expired pass' ? 401 : 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  if (authResult.credits! <= 0) {
    return new Response(JSON.stringify({ error: 'No credits remaining' }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Atomic credit deduction
  const deductStmt = env.DB.prepare(`
    UPDATE passes 
    SET credits = credits - 1 
    WHERE token_hash = (SELECT token_hash FROM passes WHERE token_hash = ? AND credits > 0)
    RETURNING credits
  `);
  
  // We need to get the token hash first
  const { hashPass } = await import('../../../lib/crypto/magicPass.js');
  const tokenHash = await hashPass(token);
  
  const deductResult = await env.DB.prepare(`
    UPDATE passes 
    SET credits = credits - 1 
    WHERE token_hash = ? AND credits > 0
    RETURNING credits
  `).bind(tokenHash).first() as { credits: number } | null;
  
  if (!deductResult) {
    return new Response(JSON.stringify({ error: 'Credit deduction failed' }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const remainingCredits = deductResult.credits;
  
  // 5. AI Tailoring (simplified for now)
  // In production, this would call the AI provider with structured output
  const tailoredResponse: TailorResponse = {
    tailoredBullets: [
      {
        original: 'Sample bullet point',
        tailored: 'Tailored bullet point with metrics',
        actionVerb: 'Led',
        metric: '50%',
        context: 'team of 5',
        outcome: 'increased efficiency',
      },
    ],
    toneProfile: body.tone,
    interviewFacts: body.facts?.map(f => ({ 
      questionId: f.questionId, 
      answer: 'Sample answer', 
      extractedFact: f.fact 
    })),
    humanizedVersion: 'Humanized version of the tailored content',
    credits: remainingCredits,
  };
  
  return new Response(JSON.stringify(tailoredResponse), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};