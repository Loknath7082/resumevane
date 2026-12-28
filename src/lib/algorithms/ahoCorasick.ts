import { canonicalizeSkillText, isSkillBoundary } from '../analysis/skillCanonicalizer';

let ahoCorasickModule: unknown = null;

async function loadAhoCorasick() {
  if (ahoCorasickModule) return ahoCorasickModule;
  ahoCorasickModule = await import('aho-corasick');
  return ahoCorasickModule;
}

/**
 * Finds exact phrase matches in text using Aho-Corasick multi-pattern search algorithm.
 * Runs in O(n+m) time where n is text length and m is total keyword length.
 * Case-insensitive matching for better coverage.
 * 
 * @param text - The text to search (e.g., resume text)
 * @param keywords - Array of keywords/phrases to search for
 * @returns Map of keyword -> count of occurrences
 */
export async function findMatches(text: string, keywords: string[]): Promise<Map<string, number>> {
  const AhoCorasick = (await loadAhoCorasick() as { default: new () => { add: (keyword: string) => void; build_fail: () => void; search: (text: string, callback: (keyword: string, data: unknown, offset: number) => void) => void } }).default;
  const ac = new AhoCorasick();
  const keys = new Map<string, Set<string>>();
  for (const keyword of keywords) {
    const key = keyword.trim().toLowerCase();
    if (!key) continue;
    const canonical = canonicalizeSkillText(key);
    if (!keys.has(canonical)) keys.set(canonical, new Set());
    keys.get(canonical)!.add(key);
  }
  for (const keyword of keys.keys()) ac.add(keyword);
  ac.build_fail();

  const matches = new Map<string, number>();
  const lowerText = canonicalizeSkillText(text);
  
  ac.search(lowerText, (keyword: string, _data: unknown, offset: number) => {
    if (!isSkillBoundary(lowerText, offset, keyword.length)) return;
    for (const key of keys.get(keyword)!) {
      matches.set(key, (matches.get(key) || 0) + 1);
    }
  });
  
  return matches;
}
