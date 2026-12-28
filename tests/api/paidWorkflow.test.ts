// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { POST } from '../../src/pages/api/ai/tailor';
import { POST as order } from '../../src/pages/api/payment/create-order';
import { handleWebhook } from '../../src/pages/api/payment/webhook';
import { generateMagicPass } from '../../src/lib/crypto/magicPass';
import { callAIProvider } from '../../src/lib/ai/client';

vi.mock('../../src/lib/ai/client', async importOriginal => ({ ...await importOriginal(), callAIProvider: vi.fn() }));
vi.mock('../../src/lib/payments/razorpay', () => ({ createOrder: async () => ({ id: 'ord', currency: 'INR', amount: 4900 }) }));
vi.mock('../../src/lib/payments/webhookUtils', async importOriginal => ({ ...await importOriginal(), verifyWebhook: async () => true }));

it('activates the browser pass on capture and charges only once across interview, review and kit retries', async () => {
  const db = new DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').sort()) db.exec(readFileSync(`migrations/${file}`, 'utf8'));
  const DB = { prepare: (sql: string) => ({ bind: (...args: string[]) => ({
    first: () => db.prepare(sql).get(...args), run: () => db.prepare(sql).run(...args),
  }) }) };
  const locals = { runtime: { env: { DB, RAZORPAY_KEY_ID: 'test', RAZORPAY_KEY_SECRET: 'test', RAZORPAY_WEBHOOK_SECRET: 'test' } }, turnstileVerified: true };
  const { pass, hash } = await generateMagicPass();
  const context = (body: object) => ({ locals, request: new Request('https://example.org/', {
    method: 'POST', headers: { Authorization: `Bearer ${pass}` }, body: JSON.stringify(body),
  }) }) as any;
  expect((await order(context({ passHash: hash }))).status).toBe(200);
  const balance = () => db.prepare('SELECT credits FROM passes WHERE token_hash = ?').get(hash)?.credits;
  expect(balance()).toBeUndefined();
  for (const status of ['pending', 'captured', 'captured']) {
    const entity = { id: 'pay', order_id: 'ord', amount: 4900, currency: 'INR', status };
    const response = await handleWebhook(context({ payload: { payment: { entity } } }).request, locals);
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain(pass);
    expect(balance()).toBe(status === 'pending' ? undefined : 7);
  }
  const ai = (value: object) => vi.mocked(callAIProvider).mockResolvedValueOnce({
    choices: [{ message: { role: 'assistant', content: JSON.stringify(value) }, finish_reason: 'stop' }],
  });
  const questions = ['a', 'b'].map(id => ({ id, question: 'How many?', context: 'scope', field: 'metric' }));
  const resume = '- Created reports\n- Tested apps';
  const base = { resume, jd: 'Reporting', tone: 'junior', workflowId: crypto.randomUUID() };
  ai({ questions });
  expect(await (await POST(context(base))).json()).toMatchObject({ interviewQuestions: questions, credits: 7 });
  const bullet = { original: 'Created reports', tailored: 'Built 3 reports', actionVerb: 'Built', metric: '3', context: '', outcome: '' };
  const facts = [{ questionId: 'a', fact: '3 reports' }];
  const output = { tailoredBullets: [bullet], humanizedVersion: '', toneProfile: 'junior', credits: 7 };
  ai(output);
  expect((await POST(context({ ...base, facts: [] }))).status).toBe(422);
  ai(output);
  expect(await (await POST(context({ ...base, facts }))).json()).toMatchObject({ diffs: [expect.objectContaining({ tailored: bullet.tailored })] });
  expect(balance()).toBe(7);
  const kit = context({ ...base, facts, acceptedBullets: [bullet], generateKit: true });
  ai({ ...output, coverLetter: { greeting: 'Hi', paragraphs: ['Reports'], signOff: 'Bye', fullText: 'Reports' },
    interviewPrep: Array(5).fill({ question: 'Why?', focusArea: 'Reports', talkingPoints: ['a','b'] }),
    applicationEmail: { subject: 'Job', body: 'Hi' } });
  const retry = { ...kit, request: kit.request.clone() };
  expect(await (await POST(kit)).json()).toMatchObject({ credits: 6, humanizedVersion: '- Built 3 reports\n- Tested apps' });
  expect(vi.mocked(callAIProvider).mock.calls.at(-1)?.[1].messages[0]?.content).toContain(bullet.tailored);
  expect((await POST(retry)).status).toBe(409);
  expect(balance()).toBe(6);
  db.close();
});
