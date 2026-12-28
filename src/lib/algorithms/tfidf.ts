/**
 * Zero-dependency TF-IDF implementation for keyword extraction.
 * Replaces the `natural` library which causes stack overflow in browsers.
 * 
 * Pure TypeScript implementation with:
 * - Tokenization with regex (handles "Node.js", "CI/CD", "React", "SQL", "AWS", multi-word skills)
 * - Stopword filtering
 * - Lightweight Porter stemmer
 * - TF-IDF calculation
 * - Skill canonicalization (variant spellings map to canonical forms)
 */

import { canonicalizeSkill, canonicalizeSkillText, SKILL_ALIASES } from '@/lib/analysis/skillCanonicalizer';

interface TokenizerOptions {
  stopwords?: Set<string>;
  stem?: boolean;
}

/**
 * Extended stopwords list for technical job descriptions
 */
const STOPWORDS = new Set<string>([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he', 'in',
  'is', 'it', 'its', 'of', 'on', 'that', 'the', 'to', 'was', 'were', 'will', 'with',
  'you', 'your', 'we', 'our', 'us', 'they', 'their', 'them', 'this', 'these', 'those',
  'i', 'me', 'my', 'mine', 'or', 'but', 'not', 'no', 'yes', 'if', 'then', 'else',
  'when', 'where', 'why', 'how', 'what', 'which', 'who', 'whom', 'whose',
  'can', 'could', 'should', 'would', 'may', 'might', 'must', 'shall',
  'do', 'does', 'did', 'done', 'doing', 'have', 'has', 'had', 'having',
  'am', 'is', 'are', 'was', 'were', 'been', 'being',
  'get', 'gets', 'got', 'gotten', 'getting',
  'make', 'makes', 'made', 'making',
  'take', 'takes', 'took', 'taken', 'taking',
  'use', 'uses', 'used', 'using',
  'need', 'needs', 'needed', 'needing',
  'want', 'wants', 'wanted', 'wanting',
  'like', 'likes', 'liked', 'liking',
  'know', 'knows', 'knew', 'known', 'knowing',
  'think', 'thinks', 'thought', 'thinking',
  'see', 'sees', 'saw', 'seen', 'seeing',
  'come', 'comes', 'came', 'coming',
  'goes', 'went', 'gone', 'going',
  'work', 'works', 'worked', 'working',
  'job', 'jobs', 'role', 'roles', 'position', 'positions',
  'experience', 'experienced', 'skill', 'skills', 'ability', 'abilities',
  'require', 'requires', 'required', 'requiring', 'requirement', 'requirements',
  'prefer', 'prefers', 'preferred', 'preferring', 'preference', 'preferences',
  'responsible', 'responsibility', 'responsibilities',
  'designs', 'designed', 'designing',
  'develop', 'develops', 'developed', 'developing',
  'build', 'builds', 'built', 'building',
  'maintain', 'maintains', 'maintained', 'maintaining',
  'manage', 'manages', 'managed', 'managing',
  'leads', 'led', 'leading',
  'collaborate', 'collaborates', 'collaborated', 'collaborating',
  'participate', 'participates', 'participated', 'participating',
  'review', 'reviews', 'reviewed', 'reviewing',
  'mentor', 'mentors', 'mentored',
  'optimize', 'optimizes', 'optimized', 'optimizing',
  'troubleshoot', 'troubleshoots', 'troubleshot',
  'strong', 'proven', 'track', 'record', 'demonstrated',
  'excellent', 'good', 'great', 'solid', 'strong',
  'team', 'player', 'self', 'starter', 'motivated',
  'fast', 'paced', 'environment', 'dynamic', 'innovative',
  'cutting', 'edge', 'state', 'art', 'best', 'practices',
  'plus', 'bonus', 'nice', 'have', 'plus',
  'years', 'year', 'month', 'months', 'experience',
  'level', 'qualifications', 'qualification',
]);

/**
 * Lightweight Porter Stemmer (simplified for English technical terms)
 */
function stemWord(word: string): string {
  if (word.length <= 2) return word;
  
  let stemmed = word.toLowerCase();
  
  // Special case: "ing" with double consonant (running -> run, sitting -> sit)
  if (stemmed.endsWith('ing') && stemmed.length > 4) {
    const beforeIng = stemmed.slice(0, -3);
    // Check for double consonant at end
    if (beforeIng.length >= 2) {
      const lastChar = beforeIng[beforeIng.length - 1];
      const secondLastChar = beforeIng[beforeIng.length - 2];
      if (
        lastChar !== undefined &&
        secondLastChar !== undefined &&
        lastChar === secondLastChar &&
        /[bcdfghjklmnpqrstvwxz]/.test(lastChar)
      ) {
        stemmed = beforeIng.slice(0, -1); // Remove one of the double consonants
      } else {
        stemmed = beforeIng;
      }
    } else {
      stemmed = beforeIng;
    }
  }
  
  // Handle common technical suffixes - apply multiple passes for chained suffixes
  const suffixes = [
    { suffix: 'ational', replacement: 'ate' },
    { suffix: 'tional', replacement: 'tion' },
    { suffix: 'enci', replacement: 'ence' },
    { suffix: 'anci', replacement: 'ance' },
    { suffix: 'izer', replacement: 'ize' },
    { suffix: 'abli', replacement: 'able' },
    { suffix: 'alli', replacement: 'al' },
    { suffix: 'entli', replacement: 'ent' },
    { suffix: 'eli', replacement: 'e' },
    { suffix: 'ousli', replacement: 'ous' },
    { suffix: 'ization', replacement: 'ize' },
    { suffix: 'ation', replacement: 'ate' },
    { suffix: 'ator', replacement: 'ate' },
    { suffix: 'alism', replacement: 'al' },
    { suffix: 'iveness', replacement: 'ive' },
    { suffix: 'fulness', replacement: 'ful' },
    { suffix: 'ousness', replacement: 'ous' },
    { suffix: 'aliti', replacement: 'al' },
    { suffix: 'iviti', replacement: 'ive' },
    { suffix: 'biliti', replacement: 'ble' },
    { suffix: 'logi', replacement: 'log' },
    { suffix: 'ful', replacement: '' },
    { suffix: 'ness', replacement: '' },
    { suffix: 'less', replacement: '' },
    { suffix: 'ment', replacement: '' },
    { suffix: 'ant', replacement: '' },
    { suffix: 'ent', replacement: '' },
    { suffix: 'ism', replacement: '' },
    { suffix: 'ate', replacement: '' },
    { suffix: 'iti', replacement: '' },
    { suffix: 'ous', replacement: '' },
    { suffix: 'ive', replacement: '' },
    { suffix: 'ize', replacement: '' },
    { suffix: 'ise', replacement: '' },
    { suffix: 'ship', replacement: '' }, // leadership -> leader
    { suffix: 'ble', replacement: '' },
    { suffix: 'al', replacement: '' },
    { suffix: 'ic', replacement: '' },
    { suffix: 'er', replacement: '' },
    { suffix: 'or', replacement: '' },
    { suffix: 'ly', replacement: '' },
    { suffix: 'ed', replacement: '' },
    { suffix: 's', replacement: '' },
    { suffix: 'es', replacement: '' },
  ];
  
  // Multiple passes to handle chained suffixes (e.g., optimization -> optimize -> optim)
  let changed = true;
  let passes = 0;
  while (changed && passes < 3) {
    changed = false;
    for (const { suffix, replacement } of suffixes) {
      if (stemmed.endsWith(suffix) && stemmed.length > suffix.length + 1) {
        stemmed = stemmed.slice(0, -suffix.length) + replacement;
        changed = true;
        break; // One suffix per pass
      }
    }
    passes++;
  }
  
  return stemmed;
}

/**
 * Tokenizes text into words, preserving technical terms like "Node.js", "CI/CD", "C++", "C#"
 */
function tokenize(text: string, options: TokenizerOptions = {}): string[] {
  const { stopwords = STOPWORDS, stem = true } = options;
  
  // Keep CI/CD intact while splitting alternatives like React/TypeScript.
  const tokenRegex = /[a-z]+'[a-z]+|ci\/cd|\.?[a-z][a-z0-9_+#]*(?:\.[a-z0-9_+#]+)*/gi;
  
  // Known technical acronyms that should not be stemmed
  const TECH_ACRONYMS = new Set([
    'aws', 'gcp', 'api', 'sdk', 'cli', 'ide', 'orm', 'sql', 'nosql',
    'ci', 'cd', 'cicd', 'ui', 'ux', 'ai', 'ml', 'dl', 'js', 'ts',
    'go', 'py', 'rb', 'cs', 'fs', 'db', 'http', 'https', 'rest',
    'graphql', 'grpc', 'tcp', 'udp', 'dns', 'ssh', 'ssl', 'tls',
    'jwt', 'oauth', 'sso', 'saml', 'ldap', 'rbac', 'acl', 'iam',
    'k8s', 'eks', 'aks', 'gke', 'ec2', 's3', 'rds', 'lambda',
    'ecs', 'ecr', 'efs', 'elb', 'alb', 'nlb', 'cfn', 'iam',
    'vpc', 'subnet', 'sg', 'nacl', 'rtb', 'igw', 'nat', 'eip',
    'cicd', 'jenkins', 'gitlab', 'github', 'bitbucket', 'jira',
    'confluence', 'slack', 'teams', 'zoom', 'webex', 'meet',
  ]);
  
  const tokens: string[] = [];
  let match;
  
  while ((match = tokenRegex.exec(text)) !== null) {
    const token = match[0].toLowerCase();
    
    // Skip stopwords
    if (stopwords.has(token)) continue;
    
    // Skip very short tokens (but keep known tech abbreviations)
    if (token.length <= 2 && !TECH_ACRONYMS.has(token) && !['c', 'c#', 'r', 'mq'].includes(token)) {
      continue;
    }
    
    // Skip pure numbers
    if (/^\d+$/.test(token)) continue;
    
    // Don't stem technical terms (contain dots, slashes, plus, hash, etc.) or known acronyms
    const isTechnicalTerm = /[./+#]/.test(token) || TECH_ACRONYMS.has(token) || knownSkills.has(token);
    const finalToken = stem && !isTechnicalTerm ? stemWord(token) : token;
    tokens.push(finalToken);
  }
  
  return tokens;
}

/**
 * Computes term frequency for a document
 */
function computeTF(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  const total = tokens.length;
  
  for (const token of tokens) {
    tf.set(token, (tf.get(token) || 0) + 1 / total);
  }
  
  return tf;
}

/**
 * Computes inverse document frequency across documents
 */
function computeIDF(documents: string[][]): Map<string, number> {
  const idf = new Map<string, number>();
  const docCount = documents.length;
  const termDocCount = new Map<string, number>();
  
  for (const doc of documents) {
    const uniqueTerms = new Set(doc);
    for (const term of uniqueTerms) {
      termDocCount.set(term, (termDocCount.get(term) || 0) + 1);
    }
  }
  
  for (const [term, count] of termDocCount) {
    idf.set(term, Math.log(docCount / count));
  }
  
  return idf;
}

/**
 * Extracts top keywords from text using TF-IDF
 * @param jdText - Job description text
 * @param topN - Number of top keywords to return
 * @returns Array of top keywords sorted by TF-IDF score
 */
export async function extractKeywords(jdText: string, topN = 30): Promise<string[]> {
  if (!jdText || jdText.trim().length === 0) {
    return [];
  }
  
  // Rank canonical spellings together without stemming technology names.
  const tokens = tokenize(canonicalizeSkillText(jdText), { stem: false }).map(canonicalizeSkill);
  
  if (tokens.length === 0) {
    return [];
  }
  
  // Compute TF
  const tf = computeTF(tokens);
  
  // For single document, IDF is 1 for all terms (simplified)
  // In multi-doc scenario, we'd compute across corpus
  const tfidfScores = new Map<string, number>();
  
  for (const [term, tfScore] of tf) {
    // Simplified IDF for single doc - use frequency-based scoring
    // Higher TF = more important, but cap very frequent terms
    const idfScore = Math.log(1 + 1 / tfScore); // Simplified
    tfidfScores.set(term, tfScore * idfScore);
  }
  
  // Sort by score descending and return top N
  return Array.from(tfidfScores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([term]) => term);
}

// Use section headings for lists; in unrestricted prose only count recognizable
// technologies, so company names and job-title words don't dilute coverage.
const knownSkills = new Set([
  ...Object.values(SKILL_ALIASES),
  'java', 'sql', 'nosql', 'mysql', 'redis', 'azure', 'gcp', 'git', 'terraform',
  'kafka', 'graphql', 'grpc', 'jenkins', 'gitlab', 'ansible', 'prometheus', 'grafana',
  'c', 'c++', 'c#', '.net', 'go', 'rust', 'ruby', 'php', 'html', 'css', 'angular',
  'vue', 'django', 'flask', 'spring boot', 'github actions', 'machine learning',
  'agile', 'scrum', 'kanban', 'excel', 'figma', 'power bi', 'tableau',
]);

export function extractJobSkills(jd: string) {
  const required = new Set<string>();
  const preferred = new Set<string>();
  let section: Set<string> | undefined;
  for (const raw of jd.split(/[\n;]+|\.\s+/)) {
    let line = raw.trim().replace(/^[-•*#]+\s*/, '');
    const heading = line.match(/^(required|minimum|essential|must[- ]have|preferred|optional|nice[- ]to[- ]have|bonus|technical|key)?\s*(skills?|requirements?|qualifications?|technologies|tech stack)?\s*(?::|$)/i);
    if (heading && (heading[1] || heading[2])) {
      section = /preferred|optional|nice|bonus/i.test(heading[0]) ? preferred : required;
      line = line.slice(heading[0].length);
    } else if (/^(responsibilities|benefits|about|duties|what you'll do|role|job title)\b/i.test(line)) {
      section = undefined;
      continue;
    }
    for (const part of line.split(/[,|()]|\b(?:and|or)\b/gi)) {
      const target = /\b(preferred|optional|bonus|nice to have|a plus)\b/i.test(part) ? preferred : section ?? required;
      const tokens = tokenize(canonicalizeSkillText(part), { stem: false });
      if (!tokens.length) continue;
      const phrase = tokens.join(' ');
      if (knownSkills.has(phrase)) {
        target.add(phrase);
      } else {
        const skills = tokens.map(canonicalizeSkill).filter(token => knownSkills.has(token));
        if (skills.length) skills.forEach(skill => target.add(skill));
        else if (section && tokens.length <= 3) target.add(phrase);
      }
    }
  }
  return { required_skills: [...required], preferred_skills: [...preferred] };
}

/**
 * Canonicalizes an array of extracted keywords (deduplicated, sorted).
 * Useful for JD keyword matching where variant spellings should match.
 */
export function canonicalizeKeywords(keywords: string[]): string[] {
  const canonicalSet = new Set<string>();
  for (const kw of keywords) {
    if (!kw || !kw.trim()) continue;
    canonicalSet.add(canonicalizeSkill(kw));
  }
  return Array.from(canonicalSet).sort();
}

/**
 * Extracts multi-word phrases (bigrams, trigrams) from text
 * Useful for skills like "machine learning", "data science", "cloud computing"
 */
export function extractPhrases(text: string, maxNgram = 3): string[] {
  const tokens = tokenize(text, { stem: false, stopwords: new Set() });
  const phrases: string[] = [];
  
  for (let n = 2; n <= maxNgram; n++) {
    for (let i = 0; i <= tokens.length - n; i++) {
      const phrase = tokens.slice(i, i + n).join(' ');
      // Filter out phrases that are mostly stopwords
      const phraseTokens = phrase.split(' ');
      const nonStopwordCount = phraseTokens.filter(t => !STOPWORDS.has(t)).length;
      if (nonStopwordCount >= Math.ceil(n * 0.5)) {
        phrases.push(phrase);
      }
    }
  }
  
  return phrases;
}

export { tokenize, STOPWORDS, stemWord };
