import type { APIRoute } from 'astro';
import { z } from 'zod';
import { authenticatePass } from '../../../middleware/auth';
import { UnsupportedRewrite } from '../../../lib/ai/factCheck';
import { TailoredBulletSchema } from '../../../lib/ai/tailorSchema';
import { orchestrateTailor } from '../../../lib/ai/tailor';

export const prerender = false;

const payload = z.object({
  resume: z.string().min(1), jd: z.string(), tone: z.enum(['fresher', 'junior', 'senior']),
  facts: z.array(z.object({ questionId: z.string(), fact: z.string().max(500) })).max(3).optional(),
  generateKit: z.boolean().optional(), acceptedBullets: z.array(TailoredBulletSchema).max(100).optional(),
  workflowId: z.string().optional(),
});

const fail = (status: number, error: string) => Response.json({ error }, { status });

export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime?.env;
  if (!env?.DB) return fail(500, 'Database not configured');
  const size = (value: string) => new TextEncoder().encode(value).length;
  if (Number(request.headers.get('content-length')) > 30 * 1024) return fail(413, 'Payload too large');
  const raw = await request.text();
  if (size(raw) > 30 * 1024) return fail(413, 'Payload too large');
  let body;
  try {
    body = payload.parse(JSON.parse(raw));
  } catch {
    return fail(400, 'Invalid tailoring request');
  }
  if (size(body.resume) > 15 * 1024 || size(body.jd) > 10 * 1024) return fail(413, 'Resume or job description too large');
  if (!locals.turnstileVerified) return fail(403, 'Turnstile verification required');
  const auth = locals.authResult ?? await authenticatePass(request, env);
  if (!auth.success || !auth.tokenHash) return fail(401, 'Invalid or expired pass');
  if (!auth.credits) return fail(402, 'No credits remaining');
  const id = body.workflowId;
  let holdPlaced = false;
  if (body.generateKit) {
    if (!id || !/^[a-f0-9-]{36}$/i.test(id) || !body.acceptedBullets) return fail(400, 'Missing workflow or choices');
    // Idempotency: a completed kit for this workflow cannot be regenerated.
    if (await env.DB.prepare('SELECT 1 FROM completed_kits WHERE token_hash = ? AND workflow_id = ?')
      .bind(auth.tokenHash, id).first()) return fail(409, 'Kit already completed');
    // Reserve 1 credit BEFORE calling the AI provider (chargeable final stage only).
    // The INSERT ... SELECT ... WHERE credits > 0 is atomic; the charge_kit trigger
    // performs the deduction, so there is no separate UPDATE that could double-charge.
    // Non-chargeable stages (interview/diff) are not deducted here.
    const hold = await env.DB.prepare(`
      INSERT INTO completed_kits(token_hash, workflow_id)
      SELECT token_hash, ? FROM passes
      WHERE token_hash = ? AND credits > 0 AND datetime(expires_at) > datetime('now')
      ON CONFLICT DO NOTHING RETURNING workflow_id
    `).bind(id, auth.tokenHash).first<{ workflow_id: string }>();
    if (!hold) return fail(409, 'Already completed or no credits remaining');
    holdPlaced = true;
  }

  // Refund the held credit and remove the hold row so the user can retry without losing credit.
  const refundHold = async () => {
    if (!holdPlaced) return;
    await env.DB.prepare(`UPDATE passes SET credits = credits + 1 WHERE token_hash = ?`).bind(auth.tokenHash).run();
    await env.DB.prepare(`DELETE FROM completed_kits WHERE token_hash = ? AND workflow_id = ?`)
      .bind(auth.tokenHash, id).run();
  };

  try {
    const result = await orchestrateTailor(env, body);
    if (result.stage !== 'complete') {
      await refundHold();
      return Response.json({ ...result, credits: auth.credits });
    }
    const pass = await env.DB.prepare('SELECT credits FROM passes WHERE token_hash = ?')
      .bind(auth.tokenHash).first<{ credits: number }>();
    return Response.json({ ...result, credits: pass?.credits });
  } catch (error) {
    await refundHold();
    if (error instanceof UnsupportedRewrite) return fail(422, 'Rewrite rejected: unsupported claims or missing evidence.');
    return fail(500, 'AI tailoring service is temporarily unavailable. Please try again.');
  }
};
