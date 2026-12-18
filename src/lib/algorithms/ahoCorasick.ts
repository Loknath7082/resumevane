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
  keywords.forEach((k) => ac.add(k.toLowerCase()));
  ac.build_fail();

  const matches = new Map<string, number>();
  const lowerText = text.toLowerCase();
  
  ac.search(lowerText, (keyword: string, _data: unknown, _offset: number) => {
    matches.set(keyword, (matches.get(keyword) || 0) + 1);
  });
  
  return matches;
}