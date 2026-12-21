/**
 * POST /api/ai/tailor
 * Main AI tailoring endpoint with full middleware chain:
 * Turnstile -> Rate Limit -> Auth -> Credit Deduction -> AI -> Response
 * Supports multi-stage flow and single-call Full Application Kit generation
 */

export const prerender = false;

import type { APIRoute } from 'astro';
import { authenticatePass } from '../../../middleware/auth.js';
import { hashPass } from '../../../lib/crypto/magicPass.js';
import { TailorOutputSchema, type TailorOutput, getProviderSchema } from '../../../lib/ai/tailorSchema.js';
import { buildTailorPrompt, type ToneProfile } from '../../../lib/ai/promptTemplates.js';
import { callAIProvider, parseAIResponse } from '../../../lib/ai/client.js';

interface TailorRequest {
  resume: string;
  jd: string;
  tone: ToneProfile;
  facts?: Array<{ questionId: string; fact: string }>;
  turnstileToken: string;
  // New fields for Full Application Kit generation
  acceptedBullets?: Array<{
    original: string;
    tailored: string;
    actionVerb: string;
    metric: string;
    context: string;
    outcome: string;
  }>;
  generateKit?: boolean;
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
  toneProfile: ToneProfile;
  interviewFacts?: Array<{ questionId: string; answer: string; extractedFact: string }>;
  humanizedVersion: string;
  applicationPack?: {
    tailoredResumeMarkdown: string;
    linkedInSync: { headline: string; about: string };
    coldDM: { subject: string; body: string; cta: string };
    interviewQA: Array<{ question: string; answer: string }>;
  };
  credits: number;
  // New fields for Full Application Kit (single-call response)
  coverLetter?: {
    greeting: string;
    paragraphs: string[];
    signOff: string;
    fullText: string;
  };
  interviewPrep?: Array<{
    question: string;
    focusArea: string;
    talkingPoints: string[];
  }>;
  applicationEmail?: {
    subject: string;
    body: string;
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime?.env || {};
  
  // Check required bindings
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'Database not configured' }), {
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
  
  // 2. Turnstile verification (handled by middleware, but verify flag is set)
  if (!locals.turnstileVerified) {
    return new Response(JSON.stringify({ error: 'Turnstile verification required' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // 3. Rate limiting (handled by middleware)
  // 4. Auth & Credit Deduction (atomic)
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const token = authHeader.slice(7).trim();
  const authResult = await authenticatePass(request, env);
  
  if (!authResult.success) {
    return new Response(JSON.stringify({ error: authResult.error }), {
      status: authResult.error === 'Invalid or expired pass' ? 401 : 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  // Atomic credit deduction — single UPDATE with WHERE credits > 0 and RETURNING.
  // No stale pre-check (TOCTOU); rely on the atomic condition and reject when null.
  const tokenHash = await hashPass(token);
  const deductResult = await env.DB.prepare(`
    UPDATE passes 
    SET credits = credits - 1 
    WHERE token_hash = ? AND credits > 0
    RETURNING credits
  `).bind(tokenHash).first() as { credits: number } | null;
  
  if (!deductResult) {
    return new Response(JSON.stringify({ error: 'No credits remaining or pass invalid' }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  const remainingCredits = deductResult.credits;
  
  // 5. AI Tailoring
  try {
    // Build prompt with XML delimiters - includes jdMetadata if available
    // For the kit generation stage, pass acceptedBullets as context
    const prompt = buildTailorPrompt(
      body.resume, 
      body.jd, 
      body.tone, 
      body.facts,
      // jdMetadata could be extracted from JD if needed
      undefined
    );
    
    // Get JSON Schema for strict output
    const responseFormat = getProviderSchema('openai'); // Works with OpenAI-compatible APIs
    
    // Adjust max_tokens for kit generation (needs more tokens for 4 artifacts)
    const maxTokens = body.generateKit ? 6000 : 3000;
    
    // Call AI provider (provider-agnostic via AI_BASE_URL, AI_API_KEY, AI_MODEL)
    const aiResponse = await callAIProvider(env, {
      messages: [
        { role: 'user', content: prompt },
      ],
      response_format: responseFormat as any,
      temperature: 0.1,
      max_tokens: maxTokens,
    });
    
    // Parse and validate response
    const aiOutput = await parseAIResponse(aiResponse, TailorOutputSchema);
    
    // Build response with all kit artifacts
    const tailoredResponse: TailorResponse = {
      tailoredBullets: aiOutput.tailoredBullets,
      toneProfile: aiOutput.toneProfile,
      interviewFacts: aiOutput.interviewFacts,
      humanizedVersion: aiOutput.humanizedVersion,
      applicationPack: aiOutput.applicationPack,
      credits: remainingCredits,
      // New fields for Full Application Kit
      coverLetter: aiOutput.coverLetter,
      interviewPrep: aiOutput.interviewPrep,
      applicationEmail: aiOutput.applicationEmail,
    };
    
    return new Response(JSON.stringify(tailoredResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    // F-01: Refund 1 credit if AI call fails after deduction
    try {
      const tokenHash = await hashPass(token);
      await env.DB.prepare(`
        UPDATE passes 
        SET credits = credits + 1 
        WHERE token_hash = ?
      `).bind(tokenHash).run();
    } catch (refundError) {
      console.error('Credit refund failed:', refundError);
    }
    console.error('AI Tailoring error:', error);
    return new Response(JSON.stringify({ error: 'AI tailoring service is temporarily unavailable. Please try again.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};