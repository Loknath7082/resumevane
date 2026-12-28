import { findMatches } from '../algorithms/ahoCorasick';
import { extractJobSkills } from '../algorithms/tfidf';
import { BUZZWORDS, AI_CLICHE_REPLACEMENTS, INFLATED_VERB_REPLACEMENTS, PASSIVE_DUTY_REPLACEMENTS } from '../algorithms/slopRules';
import type { validateResume } from './resumeValidator';

const soft = new Set(['communication', 'collaboration', 'leadership', 'teamwork', 'adaptability',
  'problem solving', 'problem-solving', 'time management', 'critical thinking', 'mentoring',
  'negotiation', 'creativity', 'empathy', 'attention to detail', 'presentation skills', 'conflict resolution']);
const business = ['budgeting', 'inventory management', 'procurement', 'salesforce', 'digital marketing',
  'crm', 'seo', 'google analytics', 'forecasting', 'customer service', 'project management'];

export async function compareSkills(resume: string, jd: string) {
  const skills = extractJobSkills(jd);
  const terms = [...new Set([...soft, ...business, ...skills.required_skills, ...skills.preferred_skills])];
  const [job, source] = await Promise.all([findMatches(jd, terms), findMatches(resume, terms)]);
  return terms.filter(term => job.has(term) && (soft.has(term) || ![...soft].some(s => term.split(' ').includes(s))))
    .map(keyword => ({ keyword, jd: job.get(keyword)!, resume: source.get(keyword) ?? 0, soft: soft.has(keyword) }));
}

const alternatives: Record<string, string> = {
  ...AI_CLICHE_REPLACEMENTS, ...INFLATED_VERB_REPLACEMENTS, ...PASSIVE_DUTY_REPLACEMENTS,
  'responsible for': 'Managed', 'helped with': 'Supported', 'worked on': 'Built',
  'team player': 'Collaborated', 'results-driven': 'Improved', 'leveraged': 'Used',
  'tasked with': 'Delivered', 'utilized': 'Used',
};
const weak = new RegExp(`\\b(${[...new Set([...Object.keys(alternatives), ...BUZZWORDS])].join('|')})\\b`, 'gi');

export function phraseFixes(text: string) {
  return text.split('\n').flatMap(sentence => Array.from(sentence.matchAll(weak), match => {
    const phrase = match[0];
    const verb = alternatives[phrase.toLowerCase()]?.split(/ \(| \//)[0] ?? 'Describe the action';
    return { sentence, phrase, index: match.index, verb: verb[0]!.toUpperCase() + verb.slice(1) };
  }));
}

export type PriorityTab = 'readability' | 'keywords' | 'phrases' | 'extra' | 'ai-tailor';

export type PriorityItem = {
  level: 'Critical' | 'Improve' | 'Good';
  action: string;
  tab: PriorityTab;
  snippet?: string; // short quoted snippet of an actual unquantified bullet
};

function tabFor(action: string): PriorityTab {
  if (/keyword|skill/i.test(action)) return 'keywords';
  if (/replace|weak|action|verb|wording/i.test(action)) return 'phrases';
  return 'readability';
}

export function priorities(
  validation: ReturnType<typeof validateResume>,
  missing: string[],
  weakPhrase?: string,
  stats?: { bulletCount: number; bulletsWithMetrics: number },
  unquantifiedBullets: string[] = []
) {
  const { hasContactInfo, hasExperience, hasEducation, hasSkills } = validation;
  const items: PriorityItem[] = [];
  if (!hasContactInfo) items.push({ level: 'Critical', action: 'Add an email or phone number so recruiters can reach you.', tab: 'readability' });
  if (!hasExperience) items.push({ level: 'Critical', action: 'Label your work history “Experience”, or describe a real project if you are starting out.', tab: 'readability' });
  if (missing.length) items.push({ level: 'Improve', action: `Check ${missing.slice(0, 3).join(', ')} under Keywords & Match. Confirm only skills you can demonstrate.`, tab: 'keywords' });
  if (weakPhrase) items.push({ level: 'Improve', action: `Replace “${weakPhrase}” with a specific action. See Weak & Robotic Phrases.`, tab: 'phrases' });
  if (!stats?.bulletCount) items.push({ level: 'Improve', action: 'Break long descriptions into bullets, one result per line.', tab: 'readability' });
  else if (stats.bulletsWithMetrics < stats.bulletCount) {
    const snippet = unquantifiedBullets[0] ?? '';
    items.push({
      level: 'Improve',
      action: 'What changed in cost, time or volume? Include a number only if you can verify it.',
      tab: 'readability',
      snippet,
    });
  }
  if (!hasSkills) items.push({ level: 'Improve', action: 'Group the tools and skills you use under a Skills heading.', tab: 'readability' });
  if (!hasEducation) items.push({ level: 'Improve', action: 'Check that your qualifications appear under Education, if applicable.', tab: 'readability' });
  if (hasContactInfo) items.push({ level: 'Good', action: 'Contact details found. Check that they are current.', tab: 'readability' });
  if (hasExperience) items.push({ level: 'Good', action: 'Experience found. Keep your most relevant accomplishments first.', tab: 'readability' });
  if (hasSkills) items.push({ level: 'Good', action: 'Skills found. Keep examples of how you used them in your bullets.', tab: 'readability' });
  return items.slice(0, 5);
}
