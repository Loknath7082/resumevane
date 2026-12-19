// 7-Signal AI-Slop Detection Rules
// Shared constants for both detection and humanization

export const BUZZWORDS = [
  'spearheaded',
  'leveraged',
  'synergized',
  'orchestrated',
  'delve',
  'tapestry',
  'realm',
  'unlock',
  'seamless',
  'holistic',
  'paradigm',
  'transformative',
  'synergy',
  'disrupt',
  'game-changer',
  'move the needle',
  'best-in-class',
  'cutting-edge',
  'bleeding-edge',
  'world-class',
  'rockstar',
  'ninja',
  'guru',
  'thought leader',
  'visionary',
  'strategic',
  'dynamic',
  'proactive',
  'results-driven',
  'go-getter',
  'self-starter',
  'detail-oriented',
  'team player',
  'fast-paced',
];

export const REVEAL_BRIDGES = [
  /not just \w+ but \w+/gi,
  /it's not \w+, it's \w+/gi,
  /no \w+, no \w+, no \w+/gi,
];

export const STAGED_OPENERS = [
  "in today's fast-paced world",
  'in the realm of',
  'delving into',
  'navigating the landscape',
  'in the ever-evolving landscape',
  'in the modern era',
  'in today\'s competitive market',
  'in the digital age',
  'as we navigate',
  'it is important to note that',
];

export const FORCED_TRIADS = /([\w-]+),\s+([\w-]+),\s+and\s+([\w-]+)/g;

export const INFLATED_VERBS = [
  'single-handedly',
  'revolutionized',
  'pioneered',
  'transformed',
  'spearheaded',
  'orchestrated',
  'masterminded',
  'architected',
  'engineered',
  'crafted',
  'curated',
  'delivered',
  'executed',
  'implemented',
  'deployed',
  'launched',
  'drove',
  'led',
  'managed',
  'oversaw',
  'directed',
  'guided',
  'steered',
];

export const INFLATED_VERB_REPLACEMENTS: Record<string, string> = {
  'single-handedly': 'led',
  'revolutionized': 'led',
  'pioneered': 'led',
  'transformed': 'changed',
  'spearheaded': 'led',
  'orchestrated': 'coordinated',
  'masterminded': 'planned',
  'architected': 'designed',
  'engineered': 'built',
  'crafted': 'created',
  'curated': 'selected',
  'delivered': 'completed',
  'executed': 'did',
  'implemented': 'put in place',
  'deployed': 'released',
  'launched': 'started',
  'drove': 'led',
  'led': 'led',
  'managed': 'managed',
  'oversaw': 'supervised',
  'directed': 'directed',
  'guided': 'guided',
  'steered': 'guided',
};

export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure';
  message: string;
  count: number;
  locations: number[];
}

export function detectSlop(text: string): SlopSignal[] {
  const signals: SlopSignal[] = [];

  // 1. Em-dash overuse
  const emDashes = (text.match(/—/g) || []).length;
  if (emDashes > 2) {
    const locations: number[] = [];
    let match;
    const regex = /—/g;
    while ((match = regex.exec(text)) !== null) {
      locations.push(match.index);
    }
    signals.push({ type: 'em-dash', message: `${emDashes} em-dashes (limit: 2)`, count: emDashes, locations });
  }

  // 2. Buzzword clusters
  const buzzwordHits = BUZZWORDS.filter((w) => new RegExp(`\\b${w}\\b`, 'gi').test(text));
  if (buzzwordHits.length > 0) {
    const locations: number[] = [];
    buzzwordHits.forEach((word) => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
      }
    });
    signals.push({ type: 'buzzword', message: `Buzzwords: ${buzzwordHits.join(', ')}`, count: buzzwordHits.length, locations });
  }

  // 3. Reveal bridges
  const revealBridgeMatches: RegExpMatchArray[] = [];
  REVEAL_BRIDGES.forEach((pattern) => {
    const matches = [...text.matchAll(pattern)];
    revealBridgeMatches.push(...matches);
  });
  if (revealBridgeMatches.length > 0) {
    signals.push({
      type: 'reveal-bridge',
      message: `${revealBridgeMatches.length} reveal bridge patterns`,
      count: revealBridgeMatches.length,
      locations: revealBridgeMatches.map((m) => m.index!),
    });
  }

  // 4. Staged openers - check at start of text or after newline
  const openerHits = STAGED_OPENERS.filter((o) => {
    const lowerText = text.toLowerCase();
    const lowerOpener = o.toLowerCase();
    return lowerText.startsWith(lowerOpener) || lowerText.includes('\n' + lowerOpener) || lowerText.includes('\r\n' + lowerOpener);
  });
  if (openerHits.length > 0) {
    signals.push({ type: 'staged-opener', message: `Staged opener: "${openerHits[0]}"`, count: openerHits.length, locations: [0] });
  }

  // 5. Forced triads
  const triadMatches = [...text.matchAll(FORCED_TRIADS)];
  if (triadMatches.length > 2) {
    signals.push({
      type: 'forced-triad',
      message: `${triadMatches.length} forced triad patterns`,
      count: triadMatches.length,
      locations: triadMatches.map((m) => m.index!),
    });
  }

  // 6. Inflated verbs
  const inflatedHits = INFLATED_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, 'gi').test(text));
  if (inflatedHits.length > 0) {
    const locations: number[] = [];
    inflatedHits.forEach((word) => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
      }
    });
    signals.push({ type: 'inflated-verb', message: `Inflated verbs: ${inflatedHits.join(', ')}`, count: inflatedHits.length, locations });
  }

  // 7. Sentence structure metrics
  // Protect email addresses, URLs, percentages, and abbreviations from being split
  const protectedText = text
    .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, (m) => m.replace(/\./g, '\u0001')) // emails
    .replace(/(https?:\/\/[^\s]+)/g, (m) => m.replace(/\./g, '\u0001')) // URLs with protocol
    .replace(/\b([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)\b/g, (m) => m.replace(/\./g, '\u0001')) // bare domains like linkedin.com
    .replace(/\b(\d+\.\d+)%/g, (m) => m.replace(/\./g, '\u0001')) // percentages like 99.9%
    .replace(/\b([A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, '\u0001')) // abbreviations like U.S.A.
    .replace(/\b(\d+\.\d+)\b/g, (m) => m.replace(/\./g, '\u0001')); // version numbers like 3.14

  const sentences = protectedText.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  if (sentences.length > 0) {
    const avgLen = sentences.reduce((a, s) => a + s.trim().split(/\s+/).length, 0) / sentences.length;
    const passiveRatio =
      sentences.filter((s) => /\b(was|were|been|being|is|are|am)\s+\w+ed\b/i.test(s)).length / sentences.length;

    if (avgLen > 25) {
      signals.push({
        type: 'sentence-structure',
        message: `Avg sentence length ${avgLen.toFixed(1)} words (max: 25)`,
        count: Math.round(avgLen),
        locations: [],
      });
    }
    if (passiveRatio > 0.3) {
      signals.push({
        type: 'sentence-structure',
        message: `${(passiveRatio * 100).toFixed(0)}% passive voice (max: 30%)`,
        count: Math.round(passiveRatio * 100),
        locations: [],
      });
    }
  }

  return signals;
}

/**
 * Humanize text by removing buzzword & cliché patterns (Zero-Jargon Humanizer)
 * Implements all 7-signal transformations
 * Reuses Phase 1 constants (BUZZWORDS, REVEAL_BRIDGES, STAGED_OPENERS, FORCED_TRIADS, INFLATED_VERBS)
 * 
 * @param text - Input text to humanize
 * @returns Humanized text
 */
export function humanizeText(text: string): string {
  let result = text;
  
  // 1. Replace em-dashes (—) with commas
  result = result.replace(/—/g, ', ');
  
  // 2. Remove buzzwords (replace with empty string, then clean up spaces)
  for (const buzzword of BUZZWORDS) {
    const regex = new RegExp(`\\b${buzzword}\\b`, 'gi');
    result = result.replace(regex, '');
  }
  
  // 3. Fix reveal bridges
  // "not just X but Y" -> "X and Y"
  result = result.replace(/not just (\w+) but (\w+)/gi, '$1 and $2');
  // "it's not X, it's Y" -> "X and Y"
  result = result.replace(/it's not (\w+), it's (\w+)/gi, '$1 and $2');
  // "no X, no Y, no Z" -> "X, Y, and Z"
  result = result.replace(/no (\w+), no (\w+), no (\w+)/gi, '$1, $2, and $3');
  
  // 4. Remove staged openers (case-insensitive, at start or after newline)
  for (const opener of STAGED_OPENERS) {
    const regex = new RegExp(`(^|\\n)\\s*${opener}[,.]?\\s*`, 'gi');
    result = result.replace(regex, '$1');
  }
  
  // 5. Break forced triads: "A, B, and C" -> "A. B. C."
  // Only break when there are 3+ items in a series
  result = result.replace(/(\w+(?:\s+\w+)*),\s+(\w+(?:\s+\w+)*),\s+and\s+(\w+(?:\s+\w+)*)/g, '$1. $2. $3');
  
  // 6. Deflate inflated verbs
  for (const [inflated, replacement] of Object.entries(INFLATED_VERB_REPLACEMENTS)) {
    const regex = new RegExp(`\\b${inflated}\\b`, 'gi');
    result = result.replace(regex, replacement);
  }
  
  // 7. Fix sentence structure: split long sentences, convert to active voice
  // First, protect special patterns
  const protectedText = result
    .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/(https?:\/\/[^\s]+)/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)\b/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b(\d+\.\d+)%/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b([A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b(\d+\.\d+)\b/g, (m) => m.replace(/\./g, '\u0001'));
  
  // Split into sentences
  const sentences = protectedText.split(/([.!?]+)/).filter((s) => s.trim().length > 0);
  
  // Process each sentence
  const processedSentences: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const sentence = sentences[i]?.trim() ?? '';
    const punctuation = (sentences[i + 1]?.trim() ?? '.') || '.';
    
    if (sentence.length === 0) continue;
    
    // Split long sentences (>25 words) at conjunctions
    const words = sentence.split(/\s+/);
    if (words.length > 25) {
      // Find conjunctions to split on
      const conjunctions = ['and', 'but', 'or', 'so', 'yet', 'because', 'since', 'while', 'although', 'however', 'therefore', 'moreover', 'furthermore'];
      let splitIndex = -1;
      for (let j = Math.floor(words.length / 2); j < words.length - 2; j++) {
        const word = words[j];
        if (word && conjunctions.includes(word.toLowerCase().replace(/[.,;:]$/, ''))) {
          splitIndex = j;
          break;
        }
      }
      if (splitIndex > 0) {
        const part1 = words.slice(0, splitIndex).join(' ');
        const part2 = words.slice(splitIndex + 1).join(' ');
        processedSentences.push(part1 + punctuation);
        processedSentences.push(part2 + (punctuation === '.' ? '.' : ''));
        continue;
      }
    }
    
    // Convert passive to active (basic patterns)
    let activeSentence = sentence
      .replace(/\b(was|were|been|being|is|are|am)\s+(\w+ed)\s+by\s+(\w+)/gi, '$3 $2 $1')
      .replace(/\b(has|have|had)\s+been\s+(\w+ed)\s+by\s+(\w+)/gi, '$3 $1 $2');
    
    processedSentences.push(activeSentence + punctuation);
  }
  
  result = processedSentences.join(' ');
  
  // Restore protected patterns
  result = result.replace(/\u0001/g, '.');
  
  // Clean up extra whitespace and punctuation
  result = result.replace(/\s+/g, ' ');
  result = result.replace(/\s+([,.])/g, '$1');
  result = result.replace(/([.!?])\s*([.!?])/g, '$1');
  result = result.trim();
  
  return result;
}