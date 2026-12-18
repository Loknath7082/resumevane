let naturalModule: unknown = null;

async function loadNatural() {
  if (naturalModule) return naturalModule;
  naturalModule = await import('natural');
  return naturalModule;
}

/**
 * Extracts top keywords from job description text using TF-IDF algorithm.
 * Uses the natural library's TfIdf implementation for term frequency-inverse document frequency calculation.
 * 
 * @param jdText - The job description text to extract keywords from
 * @param topN - Number of top keywords to return (default: 30)
 * @returns Array of top keywords sorted by TF-IDF score (highest first)
 */
export async function extractKeywords(jdText: string, topN = 30): Promise<string[]> {
  const { TfIdf } = await loadNatural() as { TfIdf: new () => { addDocument: (text: string) => void; listTerms: (docIndex: number) => Array<{ term: string }> } };
  const tfidf = new TfIdf();
  tfidf.addDocument(jdText);
  const terms = tfidf.listTerms(0).slice(0, topN).map((t) => t.term);
  return terms;
}