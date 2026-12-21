// 7-Signal AI-Slop Detection Rules + Extended Resume Worded/Enhancv-style checks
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
  "in today's competitive market",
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

// Replacements must NEVER map a word to itself (case-insensitive check enforced in tests)
// Each replacement provides a genuinely stronger, more concrete alternative
export const INFLATED_VERB_REPLACEMENTS: Record<string, string> = {
  'single-handedly': 'led (add team size)',
  'revolutionized': 'transformed (add measurable outcome)',
  'pioneered': 'introduced (add what and impact)',
  'transformed': 'changed (add from/to metrics)',
  'spearheaded': 'led (add team size and result)',
  'orchestrated': 'coordinated (add scope and outcome)',
  'masterminded': 'planned (add scope and result)',
  'architected': 'designed (add system scale)',
  'engineered': 'built (add tech stack and scale)',
  'crafted': 'created (add what and for whom)',
  'curated': 'selected (add criteria and count)',
  'delivered': 'completed (add on-time/quality metrics)',
  'executed': 'ran (add scope and result)',
  'implemented': 'put in place (add what and impact)',
  'deployed': 'released (add environment and users)',
  'launched': 'started (add product and adoption)',
  'drove': 'led (add initiative and outcome)',
  'led': 'directed (add team size and result)',
  'managed': 'oversaw (add team size, budget, or scope)',
  'oversaw': 'supervised (add team count and outcomes)',
  'directed': 'guided (add team and deliverables)',
  'guided': 'mentored (add people count and growth)',
  'steered': 'navigated (add complexity and result)',
};

// New: Passive duty phrases (Resume Worded style)
export const PASSIVE_DUTY_PHRASES = [
  'handled',
  'worked on',
  'responsible for',
  'assisted with',
  'helped with',
  'involved in',
  'duties included',
  'tasked with',
  'participated in',
];

// Replacements must NEVER map a phrase to itself
export const PASSIVE_DUTY_REPLACEMENTS: Record<string, string> = {
  'handled': 'processed (add volume) / resolved (add outcome)',
  'worked on': 'built / implemented / improved (add what and result)',
  'responsible for': 'owned (add scope and metrics)',
  'assisted with': 'supported (add how and outcome)',
  'helped with': 'enabled (add who and result)',
  'involved in': 'contributed to (add specific contribution)',
  'duties included': 'delivered (add key achievements)',
  'tasked with': 'assigned to (add mission and outcome)',
  'participated in': 'collaborated on (add role and result)',
};

// New: AI clichés / Inflated adjectives
export const AI_CLICHES = [
  'synergy',
  'results-driven',
  'detail-oriented',
  'dynamic',
  'passionate',
  'proven track record',
  'hardworking',
  'team player',
  'fast learner',
  'utilize',
  'cutting-edge',
  'seamless',
  'robust',
  'streamlined',
  'delve',
  'tapestry',
];

// Replacements must NEVER map a word to itself
export const AI_CLICHE_REPLACEMENTS: Record<string, string> = {
  'synergy': 'collaboration (add cross-functional detail)',
  'results-driven': 'focused on outcomes (add specific results)',
  'detail-oriented': 'precise (add example of precision)',
  'dynamic': 'adaptable (add situation and response)',
  'passionate': 'committed (add evidence of commitment)',
  'proven track record': 'demonstrated results (add metrics)',
  'hardworking': 'dedicated (add hours, scope, or persistence)',
  'team player': 'collaborative (add team size and outcome)',
  'fast learner': 'quick to adapt (add example)',
  'utilize': 'use',
  'cutting-edge': 'modern (add specific tech)',
  'seamless': 'smooth (add what was integrated)',
  'robust': 'reliable (add uptime or error rate)',
  'streamlined': 'simplified (add time/cost saved)',
  'delve': 'explore (add depth and finding)',
  'tapestry': 'mix (add components)',
};

export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure' | 'passive-duty' | 'ai-cliche' | 'missing-metrics' | 'repeated-verbs';
  message: string;
  count: number;
  locations: number[];
  // Extended fields for richer UI
  matchedPhrases?: string[];
  strongerAlternatives?: string[];
  // New: exact matching source line/sentence from user's resume
  contextLines?: string[];
}

/**
 * Simple stemmer for English words (Porter-like, minimal)
 * Used for self-replacement guard to catch "managed" vs "management" etc.
 */
function simpleStem(word: string): string {
  const lower = word.toLowerCase().trim();
  // Handle common suffixes
  if (lower.endsWith('ies')) return lower.slice(0, -3) + 'y';
  if (lower.endsWith('ied')) return lower.slice(0, -3) + 'y';
  if (lower.endsWith('ing') && lower.length > 4) {
    const withoutIng = lower.slice(0, -3);
    // Double consonant check: running -> run, but singing -> sing
    if (withoutIng.length > 2 && withoutIng[withoutIng.length - 1] === withoutIng[withoutIng.length - 2]) {
      return withoutIng.slice(0, -1);
    }
    return withoutIng;
  }
  if (lower.endsWith('ed') && lower.length > 3) {
    const withoutEd = lower.slice(0, -2);
    if (withoutEd.length > 2 && withoutEd[withoutEd.length - 1] === withoutEd[withoutEd.length - 2]) {
      return withoutEd.slice(0, -1);
    }
    return withoutEd;
  }
  if (lower.endsWith('es') && lower.length > 3) return lower.slice(0, -2);
  if (lower.endsWith('s') && lower.length > 2) return lower.slice(0, -1);
  if (lower.endsWith('er') && lower.length > 3) return lower.slice(0, -2);
  if (lower.endsWith('est') && lower.length > 4) return lower.slice(0, -3);
  if (lower.endsWith('ly') && lower.length > 3) return lower.slice(0, -2);
  if (lower.endsWith('tion') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('sion') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('ment') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('ness') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('able') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('ible') && lower.length > 5) return lower.slice(0, -4);
  if (lower.endsWith('al') && lower.length > 3) return lower.slice(0, -2);
  if (lower.endsWith('ive') && lower.length > 4) return lower.slice(0, -3);
  if (lower.endsWith('ous') && lower.length > 4) return lower.slice(0, -3);
  if (lower.endsWith('ful') && lower.length > 4) return lower.slice(0, -3);
  if (lower.endsWith('less') && lower.length > 5) return lower.slice(0, -4);
  return lower;
}

/**
 * Check if a replacement is a self-replacement (case-insensitive + stemmed)
 * Returns true if the replacement would map to the same word/phrase
 */
function isSelfReplacement(key: string, value: string): boolean {
  const keyLower = key.toLowerCase().trim();
  const valueLower = value.toLowerCase().trim();
  
  // Direct equality
  if (keyLower === valueLower) return true;
  
  // Value is just key with punctuation
  if (valueLower === keyLower + '.' || valueLower === keyLower + ',' || valueLower === keyLower + ';') return true;
  
  // Check stemmed equality for single words
  const keyWords = keyLower.split(/\s+/);
  const valueWords = valueLower.split(/\s+/);
  
  if (keyWords.length === 1 && valueWords.length === 1) {
    const keyFirst = keyWords[0];
    const valueFirst = valueWords[0];
    if (!keyFirst || !valueFirst) return false;
    const keyStem = simpleStem(keyFirst);
    const valueStem = simpleStem(valueFirst);
    if (keyStem === valueStem) return true;
  }
  
  // Check if value starts with key (e.g., "led" -> "led (add team size)")
  // This is actually OK - it's a more specific form
  // But we should flag if value is just key with parenthetical that doesn't add meaning
  
  return false;
}

export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure' | 'passive-duty' | 'ai-cliche' | 'missing-metrics' | 'repeated-verbs';
  message: string;
  count: number;
  locations: number[];
  // Extended fields for richer UI
  matchedPhrases?: string[];
  strongerAlternatives?: string[];
  // New: exact matching source line/sentence from user's resume
  contextLines?: string[];
}

/**
 * Extract the source line/sentence containing the match at the given index
 */
function extractContextLine(text: string, matchIndex: number, matchLength: number): string {
  // Find the start of the line (previous newline or start of text)
  let lineStart = text.lastIndexOf('\n', matchIndex);
  if (lineStart === -1) lineStart = 0;
  else lineStart += 1; // Move past the newline
  
  // Find the end of the line (next newline or end of text)
  let lineEnd = text.indexOf('\n', matchIndex + matchLength);
  if (lineEnd === -1) lineEnd = text.length;
  
  const line = text.slice(lineStart, lineEnd).trim();
  
  // If line is very long, try to extract just the sentence containing the match
  if (line.length > 200) {
    // Find sentence boundaries
    const beforeMatch = text.slice(lineStart, matchIndex);
    const afterMatch = text.slice(matchIndex + matchLength, lineEnd);
    
    const sentenceStart = Math.max(
      beforeMatch.lastIndexOf('. '),
      beforeMatch.lastIndexOf('! '),
      beforeMatch.lastIndexOf('? ')
    );
    const sentenceEnd = Math.min(
      afterMatch.indexOf('. ') >= 0 ? afterMatch.indexOf('. ') + 2 : Infinity,
      afterMatch.indexOf('! ') >= 0 ? afterMatch.indexOf('! ') + 2 : Infinity,
      afterMatch.indexOf('? ') >= 0 ? afterMatch.indexOf('? ') + 2 : Infinity,
      afterMatch.length
    );
    
    if (sentenceStart >= 0 && sentenceEnd < Infinity) {
      const sentence = beforeMatch.slice(sentenceStart + 2) + text.slice(matchIndex, matchIndex + matchLength) + afterMatch.slice(0, sentenceEnd);
      return sentence.trim();
    }
  }
  
  return line.length > 200 ? line.slice(0, 200) + '…' : line;
}

/**
 * Extract context lines for all matches of a pattern
 */
function extractContextLines(text: string, matches: RegExpMatchArray[]): string[] {
  return matches.map(match => extractContextLine(text, match.index!, match[0].length));
}

export function detectSlop(text: string): SlopSignal[] {
  const signals: SlopSignal[] = [];

  // 1. Em-dash overuse
  const emDashes = (text.match(/—/g) || []).length;
  if (emDashes > 2) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    let match;
    const regex = /—/g;
    while ((match = regex.exec(text)) !== null) {
      locations.push(match.index);
      matches.push(match);
    }
    signals.push({ type: 'em-dash', message: `${emDashes} em-dashes (limit: 2)`, count: emDashes, locations, contextLines: extractContextLines(text, matches) });
  }

  // 2. Buzzword clusters
  const buzzwordHits = BUZZWORDS.filter((w) => new RegExp(`\\b${w}\\b`, 'gi').test(text));
  if (buzzwordHits.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    buzzwordHits.forEach((word) => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
        matches.push(match);
      }
    });
    signals.push({ type: 'buzzword', message: `Buzzwords: ${buzzwordHits.join(', ')}`, count: buzzwordHits.length, locations, matchedPhrases: buzzwordHits, contextLines: extractContextLines(text, matches) });
  }

  // 3. Reveal bridges
  const revealBridgeMatches: RegExpMatchArray[] = [];
  REVEAL_BRIDGES.forEach((pattern) => {
    const matches = [...text.matchAll(pattern)];
    revealBridgeMatches.push(...matches);
  });
  if (revealBridgeMatches.length > 0) {
    const locations = revealBridgeMatches.map((m) => m.index!);
    signals.push({
      type: 'reveal-bridge',
      message: `${revealBridgeMatches.length} reveal bridge patterns`,
      count: revealBridgeMatches.length,
      locations,
      contextLines: extractContextLines(text, revealBridgeMatches),
    });
  }

  // 4. Staged openers - check at start of text or after newline
  const openerHits = STAGED_OPENERS.filter((o) => {
    const lowerText = text.toLowerCase();
    const lowerOpener = o.toLowerCase();
    return lowerText.startsWith(lowerOpener) || lowerText.includes('\n' + lowerOpener) || lowerText.includes('\r\n' + lowerOpener);
  });
  if (openerHits.length > 0) {
    // Find location of first hit
    const firstHit = openerHits[0] ?? '';
    const index = text.toLowerCase().indexOf(firstHit.toLowerCase());
    signals.push({ type: 'staged-opener', message: `Staged opener: "${openerHits[0]}"`, count: openerHits.length, locations: [index], matchedPhrases: openerHits, contextLines: index >= 0 ? [extractContextLine(text, index, firstHit.length)] : [] });
  }

  // 5. Forced triads
  const triadMatches = [...text.matchAll(FORCED_TRIADS)];
  if (triadMatches.length > 2) {
    signals.push({
      type: 'forced-triad',
      message: `${triadMatches.length} forced triad patterns`,
      count: triadMatches.length,
      locations: triadMatches.map((m) => m.index!),
      contextLines: extractContextLines(text, triadMatches),
    });
  }

  // 6. Inflated verbs
  const inflatedHits = INFLATED_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, 'gi').test(text));
  if (inflatedHits.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    inflatedHits.forEach((word) => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
        matches.push(match);
      }
    });
    // Filter out self-replacements
    const replacements = inflatedHits
      .map(v => INFLATED_VERB_REPLACEMENTS[v] || '')
      .filter((replacement, i) => {
        const key = inflatedHits[i] ?? '';
        return replacement && !isSelfReplacement(key, replacement);
      });
    signals.push({ type: 'inflated-verb', message: `Inflated verbs: ${inflatedHits.join(', ')}`, count: inflatedHits.length, locations, matchedPhrases: inflatedHits, strongerAlternatives: replacements, contextLines: extractContextLines(text, matches) });
  }

  // 7. Sentence structure metrics
  const protectedText = text
    .replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/(https?:\/\/[^\s]+)/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?)\b/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b(\d+\.\d+)%/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b([A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, '\u0001'))
    .replace(/\b(\d+\.\d+)\b/g, (m) => m.replace(/\./g, '\u0001'));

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

  // 8. Passive duty phrases (Resume Worded style)
  const passiveDutyHits = PASSIVE_DUTY_PHRASES.filter((p) => new RegExp(`\\b${p.replace(/\s+/g, '\\s+')}\\b`, 'gi').test(text));
  if (passiveDutyHits.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    passiveDutyHits.forEach((phrase) => {
      const regex = new RegExp(`\\b${phrase.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
        matches.push(match);
      }
    });
    const replacements = passiveDutyHits
      .map(p => PASSIVE_DUTY_REPLACEMENTS[p] || '')
      .filter((replacement, i) => {
        const key = passiveDutyHits[i] ?? '';
        return replacement && !isSelfReplacement(key, replacement);
      });
    signals.push({ type: 'passive-duty', message: `Passive duty phrases: ${passiveDutyHits.join(', ')}`, count: passiveDutyHits.length, locations, matchedPhrases: passiveDutyHits, strongerAlternatives: replacements, contextLines: extractContextLines(text, matches) });
  }

  // 9. AI clichés / Inflated adjectives
  const aiClicheHits = AI_CLICHES.filter((c) => new RegExp(`\\b${c.replace(/\s+/g, '\\s+')}\\b`, 'gi').test(text));
  if (aiClicheHits.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    aiClicheHits.forEach((phrase) => {
      const regex = new RegExp(`\\b${phrase.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
        matches.push(match);
      }
    });
    const replacements = aiClicheHits
      .map(c => AI_CLICHE_REPLACEMENTS[c] || '')
      .filter((replacement, i) => {
        const key = aiClicheHits[i] ?? '';
        return replacement && !isSelfReplacement(key, replacement);
      });
    signals.push({ type: 'ai-cliche', message: `AI clichés / inflated adjectives: ${aiClicheHits.join(', ')}`, count: aiClicheHits.length, locations, matchedPhrases: aiClicheHits, strongerAlternatives: replacements, contextLines: extractContextLines(text, matches) });
  }

  // 10. Bullets missing numbers/metrics (flag genuine experience/achievement
  // bullets only). Excludes contact/address/header bullets (email, phone, URL,
  // city-state-country address) and short skill/metadata bullets (< 5 words
  // such as "• Word", "• Excel", "• Chhatarpur M.P. , India.").
  const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  const PHONE_RE = /(?:\+?91[\s-]?)?(?:\d{3}[\s-]?\d{3}[\s-]?\d{4}|\(\d{3}\)[\s-]?\d{3}[\s-]?\d{4}|\d{10})/;
  const INDIAN_PHONE_RE = /(?:\+?91[\s-]?)?[6-9]\d{9}/;
  // Tightened: require at least 2 word chars before the dot so short normal
  // words/abbreviations (e.g. "B.Tech", "M.P.", "Sr.No") don't falsely match
  // as URLs. Keeps http(s)://, www., and domain.tld[/path] forms.
  const URL_RE = /https?:\/\/\S+|www\.\S+|[\w-]{2,}\.\w{2,}(?:\/[^\s]*)?/;
  // Matches Indian/global city-state-country address bullets, including dotted
  // state abbreviations with optional spaces before commas (e.g.
  // "Chhatarpur M.P. , India.", "Chhatarpur M.P., India.").
  const ADDRESS_RE =
    /(?:[a-z]+,\s*[a-z]{2,})|(?:current\s*location\s*[:=]\s*\S)|(?:\b(?:m\.?p\.?|u\.?p\.?|a\.?p\.?|h\.?p\.?|t\.?n\.?|m\.?h\.?|k\.?a\.?)\b)|(?:\bIndia\.?\b)|(?:\b[A-Za-z][A-Za-z'-]*\s+(?:m\.?p\.?|u\.?p\.?|a\.?p\.?|h\.?p\.?|t\.?n\.?|m\.?h\.?|k\.?a\.?)[\s,.]*\s*india\.?)/i;

  const bulletLines = text.split('\n').filter(line => /^[\s]*[•\-\*]\s/.test(line.trim()) || /^[\s]*\d+\.\s/.test(line.trim()));
  const isContactOrAddressBullet = (line: string) => {
    const t = line.trim();
    return (
      EMAIL_RE.test(t) ||
      PHONE_RE.test(t) ||
      INDIAN_PHONE_RE.test(t) ||
      URL_RE.test(t) ||
      ADDRESS_RE.test(t)
    );
  };
  const isShortMetadataBullet = (line: string) => line.trim().split(/\s+/).filter(Boolean).length < 5;
  const bulletsWithoutMetrics = bulletLines.filter(
    (line) =>
      !/\d/.test(line) &&
      !/%/.test(line) &&
      !isContactOrAddressBullet(line) &&
      !isShortMetadataBullet(line)
  );
  if (bulletsWithoutMetrics.length > 0 && bulletLines.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    bulletsWithoutMetrics.forEach((bullet) => {
      const index = text.indexOf(bullet);
      if (index >= 0) {
        locations.push(index);
        // Create a fake match object for context extraction
        matches.push({ index, [0]: bullet, input: text, groups: undefined } as unknown as RegExpMatchArray);
      }
    });
    signals.push({ type: 'missing-metrics', message: `${bulletsWithoutMetrics.length} of ${bulletLines.length} bullets lack numbers/metrics`, count: bulletsWithoutMetrics.length, locations, matchedPhrases: bulletsWithoutMetrics.map(b => b.trim().slice(0, 80)), strongerAlternatives: ['Add percentages, dollar amounts, counts, or timeframes (e.g., "increased revenue by 23%", "managed team of 12", "reduced latency 40%")'], contextLines: extractContextLines(text, matches) });
  }

  // 11. Repeated opening action verbs (check first verb of each bullet).
  // Only lines that actually start a bullet marker (•, -, *) are inspected -
  // wrapped continuation lines (e.g. "project quality norms.") are never flagged.
  const verbBulletLines = text.split('\n').filter(line => /^[\s]*[•\-\*]\s/.test(line.trim()));
  const firstVerbs: string[] = [];
  const verbMatches: RegExpMatchArray[] = [];
  verbBulletLines.forEach((line) => {
    const trimmed = line.trim().replace(/^[•\-\*]\s*/, '');
    const firstWord = trimmed.split(/\s+/)[0]?.toLowerCase();
    if (firstWord && /^[a-z]+$/.test(firstWord)) {
      firstVerbs.push(firstWord);
      // Find the actual match location
      const regex = new RegExp(`(^|\\n)[•\\-*]\\s*${firstWord}\\b`, 'gi');
      const match = regex.exec(text);
      if (match) {
        verbMatches.push(match);
      }
    }
  });
  const verbCounts: Record<string, number> = {};
  firstVerbs.forEach(v => { verbCounts[v] = (verbCounts[v] || 0) + 1; });
  const repeatedVerbs = Object.entries(verbCounts).filter(([, count]) => count > 1).map(([verb]) => verb);
  if (repeatedVerbs.length > 0) {
    const locations: number[] = [];
    const matches: RegExpMatchArray[] = [];
    repeatedVerbs.forEach((verb) => {
      const regex = new RegExp(`(^|\\n)[•\\-*]?\\s*${verb}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        locations.push(match.index);
        matches.push(match);
      }
    });
    signals.push({ type: 'repeated-verbs', message: `Repeated opening verbs: ${repeatedVerbs.join(', ')}`, count: repeatedVerbs.length, locations, matchedPhrases: repeatedVerbs, strongerAlternatives: ['Vary your action verbs: led, built, created, improved, reduced, increased, delivered, launched, optimized, designed'], contextLines: extractContextLines(text, matches) });
  }

  return signals;
}

/**
 * Validate that no replacement maps a key to itself (case-insensitive + stemmed)
 * Throws if any self-replacement is found
 */
export function validateNoSelfReplacements(): void {
  const allReplacements = [
    { name: 'INFLATED_VERB_REPLACEMENTS', map: INFLATED_VERB_REPLACEMENTS },
    { name: 'PASSIVE_DUTY_REPLACEMENTS', map: PASSIVE_DUTY_REPLACEMENTS },
    { name: 'AI_CLICHE_REPLACEMENTS', map: AI_CLICHE_REPLACEMENTS },
  ];

  for (const { name, map } of allReplacements) {
    for (const [key, value] of Object.entries(map)) {
      if (isSelfReplacement(key, value)) {
        throw new Error(`Self-replacement detected in ${name}: "${key}" → "${value}"`);
      }
    }
  }
}

// Run validation on module load (will throw at build/test time if violated)
validateNoSelfReplacements();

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
  
  // 6. Deflate inflated verbs (skip self-replacements)
  for (const [inflated, replacement] of Object.entries(INFLATED_VERB_REPLACEMENTS)) {
    if (isSelfReplacement(inflated, replacement)) continue;
    const regex = new RegExp(`\\b${inflated}\\b`, 'gi');
    result = result.replace(regex, replacement);
  }
  
  // 6b. Replace passive duty phrases (skip self-replacements)
  for (const [passive, replacement] of Object.entries(PASSIVE_DUTY_REPLACEMENTS)) {
    if (isSelfReplacement(passive, replacement)) continue;
    const regex = new RegExp(`\\b${passive.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    result = result.replace(regex, replacement);
  }
  
  // 6c. Replace AI clichés (skip self-replacements)
  for (const [cliche, replacement] of Object.entries(AI_CLICHE_REPLACEMENTS)) {
    if (isSelfReplacement(cliche, replacement)) continue;
    const regex = new RegExp(`\\b${cliche.replace(/\s+/g, '\\s+')}\\b`, 'gi');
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