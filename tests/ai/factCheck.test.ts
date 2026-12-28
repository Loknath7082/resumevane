import { expect, it } from 'vitest';
import { checkBullet, verifyBullets } from '../../src/lib/ai/factCheck';

const original = 'Built React dashboards for 20 users at Acme';
const resume = `Skills: JavaScript\n- ${original}\n- Saved $2,500 and reduced costs by 12.5%`;
it.each(['Java', 'Kubernetes', 'Snowflake', 'leadership', 'at Globex', 'for xyzcorp',
  '30', '$20', '20%', '20k', '₹2,500', 'USD 20', 'three', '12.6%', '2x'])('blocks unsupported %s', addition => {
  expect(checkBullet(resume, [], original, `${original} ${addition}`)).not.toEqual([]);
});
it('accepts rephrasing, aliases and user evidence', () => {
  expect(checkBullet(resume, ['Docker'], original, 'Developed React.js dashboards with Docker at Acme for 20 users')).toEqual([]);
});
it('checks the source line and preserves amounts and percentages', () => {
  expect(checkBullet(resume, [], 'Built React dashboards', 'Built React dashboards')).toContain('source');
  expect(checkBullet(resume, [], original, 'Built React dashboards')).toContain('dropped number');
  const savings = 'Saved $2,500 and reduced costs by 12.5%';
  expect(checkBullet(resume, [], savings, 'Reduced costs by 12.5%')).toContain('dropped number');
  expect(checkBullet(resume, [], savings, savings)).toEqual([]);
});
it('blocks claims hidden in fields displayed alongside the bullet', () => {
  expect(() => verifyBullets(resume, [], [{ original, tailored: original, actionVerb: 'Built',
    metric: '80%', context: '', outcome: '' }])).toThrow(/unsupported/i);
});
