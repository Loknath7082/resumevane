import AhoCorasick from 'aho-corasick';

/**
 * Finds exact phrase matches in text using Aho-Corasick multi-pattern search algorithm.
 * Runs in O(n+m) time where n is text length and m is total keyword length.
 * Case-insensitive matching for better coverage.
 * 
 * @param text - The text to search (e.g., resume text)
 * @param keywords - Array of keywords/phrases to search for
 * @returns Map of keyword -> count of occurrences
 */
export function findMatches(text: string, keywords: string[]): Map<string, number> {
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