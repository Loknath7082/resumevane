import type { TailoredBullet } from './tailorSchema';

// Fail closed on unfamiliar content words, including unknown products and employers.
// Scoring aliases such as "containers" -> "Docker" are too broad for evidence.
const connectors = new Set('a an the and or by at for from in of on to through using via with across into as while that which resulting'.split(' '));
const verbs = new Set('built developed created implemented designed delivered improved reduced increased cut saved supported helped maintained collaborated contributed managed automated optimized tested deployed analyzed wrote updated streamlined'.split(' '));
function words(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\breact\.?js\b/g, 'react')
    .match(/\.?[\p{L}\p{N}_+#]+(?:\.[\p{L}\p{N}_+#]+)*/gu) ?? [];
}

function numbers(text: string) {
  return (text.normalize('NFKC').match(/(?:(?:\p{Sc}|USD|INR|GBP|EUR|Rs\.?)\s*)?[+-]?\d+(?:[.,]\d+)*(?:\s*(?:%|percent\b|thousand\b|million\b|billion\b|lakhs?\b|crores?\b|[kmbx]\b|\+))?/giu) ?? [])
    .map(value => value.toLowerCase().replace(/\s/g, ''));
}

export function line(text: string) {
  return text.trim().replace(/^(?:[-*•▪–]|\d+[.)])\s+/, '').replace(/\s+/g, ' ').replace(/\.$/, '');
}

export function checkBullet(resume: string, confirmed: string[], original: string, tailored: string) {
  const issues: string[] = [];
  if (!line(original) || !line(tailored) || !resume.split('\n').some(s => line(s) === line(original))) {
    issues.push('source');
  }
  const evidence = [resume, ...confirmed].join('\n');
  const allowed = new Set(words(evidence));
  const tokens = words(line(tailored));
  if (tokens.some((word, i) => !allowed.has(word) && !connectors.has(word)
    && !(verbs.has(word) && (!i || tokens[i - 1] === 'and')))) issues.push('unsupported term');

  const available = numbers(evidence);
  const remaining = numbers(line(tailored));
  for (const value of remaining) {
    const index = available.indexOf(value);
    if (index < 0) issues.push('unsupported number');
    else available.splice(index, 1);
  }
  for (const value of numbers(line(original))) {
    const index = remaining.indexOf(value);
    if (index < 0) issues.push('dropped number');
    else remaining.splice(index, 1);
  }
  return issues;
}

export class UnsupportedRewrite extends Error {}

export function verifyBullets(resume: string, confirmed: string[], bullets: TailoredBullet[]) {
  for (const b of bullets) {
    const fields = [b.actionVerb, b.metric, b.context, b.outcome];
    if (checkBullet(resume, confirmed, b.original, b.tailored).length ||
        fields.some(field => field && !b.tailored.toLowerCase().includes(field.toLowerCase()))) {
      throw new UnsupportedRewrite('Unsupported rewrite or lost evidence');
    }
  }
}
