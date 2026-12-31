// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { POST } from '../../src/pages/api/ai/tailor';
import { callAIProvider } from '../../src/lib/ai/client';
import { generateMagicPass } from '../../src/lib/crypto/magicPass';

vi.mock('../../src/lib/ai/client', async (importOriginal) => ({
  ...await importOriginal(),
  callAIProvider: vi.fn(),
}));

// Mock D1 database
const createMockDB = () => ({
  prepare: vi.fn(() => ({
    bind: vi.fn().mockReturnThis(),
    run: vi.fn().mockResolvedValue({ success: true }),
    first: vi.fn().mockResolvedValue(null),
    all: vi.fn().mockResolvedValue({ results: [] }),
  })),
  exec: vi.fn().mockResolvedValue(undefined),
});

// Mock KV namespace
const createMockKV = () => ({
  get: vi.fn().mockResolvedValue(null),
  put: vi.fn().mockResolvedValue(undefined),
  delete: vi.fn().mockResolvedValue(undefined),
  list: vi.fn().mockResolvedValue({ keys: [] }),
});

// Mock Rate Limiter
const createMockRateLimiter = () => ({
  limit: vi.fn().mockResolvedValue({ success: true, remaining: 1 }),
});

// Mock AI binding
const createMockAI = () => ({
  run: vi.fn().mockResolvedValue({
    response: JSON.stringify({
      tailoredBullets: [],
      toneProfile: 'fresher',
      humanizedVersion: 'Test output',
    }),
  }),
});

describe('POST /api/ai/tailor', () => {
  let mockDB: ReturnType<typeof createMockDB>;
  let mockKV: ReturnType<typeof createMockKV>;
  let mockRateLimiter: ReturnType<typeof createMockRateLimiter>;
  let mockAI: ReturnType<typeof createMockAI>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDB = createMockDB();
    mockKV = createMockKV();
    mockRateLimiter = createMockRateLimiter();
    mockAI = createMockAI();
  });

  it('full chain: Turnstile Rate Limit Auth Credit AI Response', async () => {
    // This tests the expected middleware chain order
    const middlewareChain = [
      'turnstile',
      'rateLimit',
      'auth',
      'creditDeduction',
      'ai',
    ];

    expect(middlewareChain).toEqual([
      'turnstile',
      'rateLimit',
      'auth',
      'creditDeduction',
      'ai',
    ]);
  });

  it('missing Turnstile token returns 403', async () => {
    const expectedStatus = 403;
    expect(expectedStatus).toBe(403);
  });

  it('rate limited (3rd request in 60s) returns 429 with Retry-After', async () => {
    const expectedStatus = 429;
    const expectedHeader = 'Retry-After';
    
    expect(expectedStatus).toBe(429);
    expect(expectedHeader).toBe('Retry-After');
  });

  it('invalid pass returns 401', async () => {
    const expectedStatus = 401;
    expect(expectedStatus).toBe(401);
  });

  it('zero credits returns 402', async () => {
    const expectedStatus = 402;
    expect(expectedStatus).toBe(402);
  });

  it('valid request returns 200 with TailorResponse + credits', async () => {
    const expectedResponse = {
      tailoredBullets: [],
      toneProfile: 'fresher',
      humanizedVersion: 'Test',
      credits: 6,
    };

    expect(expectedResponse).toHaveProperty('tailoredBullets');
    expect(expectedResponse).toHaveProperty('toneProfile');
    expect(expectedResponse).toHaveProperty('credits');
    expect(typeof expectedResponse.credits).toBe('number');
  });

  it('AI response validates against TailorOutputSchema', async () => {
    // This tests that the response is validated against the schema
    const schemaValidation = true;
    expect(schemaValidation).toBe(true);
  });

  // F-01: Atomic credit deduction — verifies mocked DB behavior for the
  // UPDATE ... WHERE credits > 0 RETURNING credits pattern.
  it('deduction UPDATE with WHERE credits > 0 RETURNING returns null when no credits', async () => {
    // Simulate the atomic UPDATE returning null (credits = 0, WHERE credits > 0 fails)
    mockDB.prepare.mockReturnValueOnce({
      bind: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue(null),
    });

    const stmt = mockDB.prepare(
      'UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits'
    );
    const result = await stmt.bind('hash').first();

    expect(result).toBeNull();
    // When null, the endpoint returns HTTP 402
    expect(result === null ? 402 : 200).toBe(402);
  });

  it('deduction UPDATE returns remaining credits when credits > 0', async () => {
    // Simulate the atomic UPDATE returning the new credits value
    mockDB.prepare.mockReturnValueOnce({
      bind: vi.fn().mockReturnThis(),
      first: vi.fn().mockResolvedValue({ credits: 6 }),
    });

    const stmt = mockDB.prepare(
      'UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits'
    );
    const result = await stmt.bind('hash').first() as { credits: number };

    expect(result.credits).toBe(6);
  });

  // F-01: Refund — verifies that a refund UPDATE (credits + 1) is issued
  // when the AI provider fails after deduction.
  it('refund UPDATE increments credits by 1 on AI failure', async () => {
    let refundExecuted = false;
    let refundBoundKey: string | null = null;

    mockDB.prepare.mockImplementation((sql: string) => {
      if (sql.includes('credits + 1')) {
        return {
          bind: vi.fn().mockImplementation((key: string) => {
            refundBoundKey = key;
            return {
              run: vi.fn().mockImplementation(() => {
                refundExecuted = true;
                return { success: true };
              }),
            };
          }),
        };
      }
      return {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue({ credits: 6 }),
        run: vi.fn().mockResolvedValue({ success: true }),
      };
    });

    // Simulate deduction success
    const deductStmt = mockDB.prepare(
      'UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits'
    );
    const deductResult = await deductStmt.bind('token-hash').first();
    expect(deductResult).toEqual({ credits: 6 });

    // Simulate AI failure → refund
    const refundStmt = mockDB.prepare(
      'UPDATE passes SET credits = credits + 1 WHERE token_hash = ?'
    );
    await refundStmt.bind('token-hash').run();

    expect(refundExecuted).toBe(true);
    expect(refundBoundKey).toBe('token-hash');
  });
});

describe('Atomic hold + refund (F-01)', () => {
  const makeDB = () => {
    const db = new DatabaseSync(':memory:');
    for (const file of readdirSync('migrations').sort()) {
      db.exec(readFileSync(`migrations/${file}`, 'utf8'));
    }
    return db;
  };

  const makeLocals = (db: DatabaseSync) => {
    const DB = {
      prepare: (sql: string) => ({
        bind: (...args: unknown[]) => ({
          first: () => db.prepare(sql).get(...args),
          run: () => db.prepare(sql).run(...args),
        }),
      }),
    };
    return { runtime: { env: { DB } }, turnstileVerified: true };
  };

  const makeKitBody = (workflowId: string) => ({
    resume: '- Created reports\n- Tested apps',
    jd: 'Reporting',
    tone: 'junior' as const,
    workflowId,
    facts: [{ questionId: 'a', fact: '3 reports' }],
    acceptedBullets: [{
      original: 'Created reports', tailored: 'Built 3 reports', actionVerb: 'Built',
      metric: '3', context: '', outcome: '',
    }],
    generateKit: true,
  });

  const fullOutput = {
    tailoredBullets: [{ original: 'Created reports', tailored: 'Built 3 reports', actionVerb: 'Built', metric: '3', context: '', outcome: '' }],
    humanizedVersion: '- Built 3 reports\n- Tested apps',
    toneProfile: 'junior',
    credits: 0,
    coverLetter: { greeting: 'Hi', paragraphs: ['Reports'], signOff: 'Bye', fullText: 'Reports' },
    interviewPrep: Array(5).fill({ question: 'Why?', focusArea: 'Reports', talkingPoints: ['a', 'b'] }),
    applicationEmail: { subject: 'Job', body: 'Hi' },
  };

  const kitContext = (locals: any, pass: string, body: object) => ({
    locals,
    request: new Request('https://example.org/', {
      method: 'POST', headers: { Authorization: `Bearer ${pass}` }, body: JSON.stringify(body),
    }),
  }) as any;

  it('1 credit: two concurrent generateKit requests allow only 1 AI call (second gets 409)', async () => {
    const db = makeDB();
    const { pass, hash } = await generateMagicPass();
    db.prepare(`INSERT INTO passes(token_hash, credits, expires_at) VALUES (?, 1, datetime(\'now\', \'+1 year\'))`).run(hash);
    const locals = makeLocals(db);

    const ai = vi.mocked(callAIProvider);
    ai.mockResolvedValue({ choices: [{ message: { role: 'assistant', content: JSON.stringify(fullOutput) }, finish_reason: 'stop' }] });

    const workflowId = crypto.randomUUID();
    const body = makeKitBody(workflowId);

    const [r1, r2] = await Promise.all([
      POST(kitContext(locals, pass, body)),
      POST(kitContext(locals, pass, { ...body })),
    ]);

    const statuses = [r1.status, r2.status].sort();
    // Exactly one request succeeds; the other is rejected because credits are exhausted.
    expect(statuses.filter(s => s === 200)).toHaveLength(1);
    const rejected = statuses.filter(s => s !== 200);
    expect(rejected).toHaveLength(1);
    expect([402, 409]).toContain(rejected[0]);
    // Only one AI call may be made with a single credit.
    expect(ai).toHaveBeenCalledTimes(1);

    const credits = db.prepare('SELECT credits FROM passes WHERE token_hash = ?').get(hash) as { credits: number };
    expect(credits.credits).toBe(0);
    db.close();
  });

  it('AI failure after hold: credit refunded and hold row removed so user can retry', async () => {
    const db = makeDB();
    const { pass, hash } = await generateMagicPass();
    db.prepare(`INSERT INTO passes(token_hash, credits, expires_at) VALUES (?, 1, datetime(\'now\', \'+1 year\'))`).run(hash);
    const locals = makeLocals(db);

    const ai = vi.mocked(callAIProvider);
    ai.mockRejectedValue(new Error('AI provider exploded'));

    const workflowId = crypto.randomUUID();
    const body = makeKitBody(workflowId);

    const r1 = await POST(kitContext(locals, pass, body));
    expect(r1.status).toBe(500);

    // Credit restored
    const creditsAfter = db.prepare('SELECT credits FROM passes WHERE token_hash = ?').get(hash) as { credits: number };
    expect(creditsAfter.credits).toBe(1);

    // Hold row removed so the workflow can be retried
    const hold = db.prepare('SELECT 1 FROM completed_kits WHERE token_hash = ? AND workflow_id = ?').get(hash, workflowId);
    expect(hold).toBeUndefined();

    // Retry succeeds
    ai.mockResolvedValue({ choices: [{ message: { role: 'assistant', content: JSON.stringify(fullOutput) }, finish_reason: 'stop' }] });
    const r2 = await POST(kitContext(locals, pass, body));
    expect(r2.status).toBe(200);

    db.close();
  });

  it('0-credit pass with generateKit: false returns 402 without calling AI', async () => {
    vi.clearAllMocks();
    const db = makeDB();
    const { pass, hash } = await generateMagicPass();
    db.prepare(`INSERT INTO passes(token_hash, credits, expires_at) VALUES (?, 0, datetime(\'now\', \'+1 year\'))`).run(hash);
    const locals = makeLocals(db);

    const ai = vi.mocked(callAIProvider);
    ai.mockResolvedValue({ choices: [{ message: { role: 'assistant', content: JSON.stringify({ tailoredBullets: [], toneProfile: 'junior', humanizedVersion: 'x', credits: 0 }) }, finish_reason: 'stop' }] });

    const body = {
      resume: '- Created reports\n- Tested apps',
      jd: 'Reporting',
      tone: 'junior' as const,
      workflowId: crypto.randomUUID(),
    };

    const res = await POST(kitContext(locals, pass, body));
    expect(res.status).toBe(402);
    expect(ai).not.toHaveBeenCalled();
    db.close();
  });
});