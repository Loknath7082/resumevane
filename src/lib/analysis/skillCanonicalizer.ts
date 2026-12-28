/**
 * Skill Canonicalization for Resume-Vs-JD Matching
 *
 * Maps variant spellings/abbreviations of the same skill to a single canonical
 * form so that `React.js`, `ReactJS`, `react`, etc. all match during skills
 * coverage and JD keyword comparison.
 *
 * Canonical keys are lowercase, punctuation-normalized (e.g. `react`, `node.js`,
 * `ci/cd`). Lookup normalizes the input the same way before matching.
 */

// Map: normalized variant -> canonical skill name
const SKILL_ALIASES: Record<string, string> = {
  // JavaScript / TypeScript ecosystem
  'react.js': 'react',
  'reactjs': 'react',
  'react': 'react',
  'node.js': 'node.js',
  'nodejs': 'node.js',
  'node': 'node.js',
  'next.js': 'next.js',
  'nextjs': 'next.js',
  'next': 'next.js',
  'typescript': 'typescript',
  'ts': 'typescript',
  'javascript': 'javascript',
  'js': 'javascript',
  // Databases
  'postgresql': 'postgresql',
  'postgres': 'postgresql',
  'postgres sql': 'postgresql',
  'mongodb': 'mongodb',
  'mongo': 'mongodb',
  'mongo db': 'mongodb',
  // DevOps / Cloud / Containers
  'kubernetes': 'kubernetes',
  'k8s': 'kubernetes',
  'ci/cd': 'ci/cd',
  'cicd': 'ci/cd',
  'ci cd': 'ci/cd',
  'tailwindcss': 'tailwindcss',
  'tailwind css': 'tailwindcss',
  'tailwind': 'tailwindcss',
  'aws': 'aws',
  'amazon web services': 'aws',
  'docker': 'docker',
  'containers': 'docker',
  'containerization': 'docker',
  'python 3': 'python',
  'python3': 'python',
  'python': 'python',
  // Web / API
  'restful': 'rest api',
  'rest api': 'rest api',
  'rest': 'rest api',
};

// Normalize a skill string for lookup: lowercase, collapse whitespace,
// strip trailing punctuation, normalize common separators.
function normalizeSkill(skill: string): string {
  return skill
    .toLowerCase()
    .trim()
    .replace(/\.$/, '')
    .replace(/\s+/g, ' ')
    .replace(/[,\-]/g, ' ') // commas/hyphens become spaces
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns the canonical form of a skill, or the normalized input if no alias
 * exists. Pure and side-effect free.
 */
export function canonicalizeSkill(skill: string): string {
  const normalized = normalizeSkill(skill);
  return Object.prototype.hasOwnProperty.call(SKILL_ALIASES, normalized) ? SKILL_ALIASES[normalized]! : normalized;
}

// Match longer aliases first so "REST API" is consumed before "REST".
const phrases = Object.keys(SKILL_ALIASES).filter(key => key.includes(' '));
const skillToken = new RegExp(`\\b(?:${phrases.join('|')}|ci/cd)\\b|\\.?[a-z0-9_+#]+(?:\\.[a-z0-9_+#]+)*`, 'gi');

export function canonicalizeSkillText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').replace(skillToken, token => canonicalizeSkill(token));
}

export function isSkillBoundary(text: string, start: number, length: number): boolean {
  const end = start + length;
  return !/[\p{L}\p{N}_+#.]/u.test(text[start - 1] ?? '')
    && !/[\p{L}\p{N}_+#]/u.test(text[end] ?? '')
    && !(text[end] === '.' && /\w/.test(text[end + 1] ?? ''))
    && !(text[start - 1] === '/' && text.slice(start - 3, start) === 'ci/')
    && !(text[end] === '/' && text.slice(end, end + 3) === '/cd');
}

/**
 * Canonicalizes an array of skills, deduplicating by canonical form.
 * Returns a sorted array of unique canonical skill names.
 */
export function canonicalizeSkills(skills: string[]): string[] {
  const canonicalSet = new Set<string>();
  for (const skill of skills) {
    if (!skill || !skill.trim()) continue;
    canonicalSet.add(canonicalizeSkill(skill));
  }
  return Array.from(canonicalSet).sort();
}

/**
 * Checks whether two skills refer to the same canonical skill.
 */
export function skillsMatch(a: string, b: string): boolean {
  return canonicalizeSkill(a) === canonicalizeSkill(b);
}

export { SKILL_ALIASES };
