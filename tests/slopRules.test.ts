import { describe, it, expect } from 'vitest';
import { detectSlop, validateNoSelfReplacements, hasQuantifiedMetric, INFLATED_VERB_REPLACEMENTS, PASSIVE_DUTY_REPLACEMENTS, AI_CLICHE_REPLACEMENTS } from '../src/lib/algorithms/slopRules';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('slopRules - detectSlop', () => {
  const cleanResume = readFileSync(resolve(__dirname, 'fixtures/sampleResume.txt'), 'utf-8');
  const sloppyResume = readFileSync(resolve(__dirname, 'fixtures/sloppyResume.txt'), 'utf-8');

  it('detects multiple signals in sample resume fixture', () => {
    const signals = detectSlop(cleanResume);
    // ai-cliché (proven track record) and missing-metrics fire; standard strong
    // verbs (implemented/deployed) are no longer false-flagged as inflated verbs.
    const types = signals.map(s => s.type);
    expect(types).toContain('ai-cliche');
    expect(types).toContain('missing-metrics');
    expect(types).not.toContain('inflated-verb');
  });

  it('returns 7 signals for sloppy resume', () => {
    const signals = detectSlop(sloppyResume);

    // Check we have all 7 signal types
    const types = signals.map((s) => s.type);
    expect(types).toContain('em-dash');
    expect(types).toContain('buzzword');
    expect(types).toContain('reveal-bridge');
    expect(types).toContain('staged-opener');
    expect(types).toContain('forced-triad');
    expect(types).toContain('inflated-verb');
    expect(types).toContain('sentence-structure');

    // Check total count is at least 7 (could be 8 if sentence-structure triggers twice)
    expect(signals.length).toBeGreaterThanOrEqual(7);
  });

  it('detects em-dash overuse correctly', () => {
    const text = 'Test — one — two — three — four';
    const signals = detectSlop(text);
    const emDashSignal = signals.find((s) => s.type === 'em-dash');
    expect(emDashSignal).toBeDefined();
    expect(emDashSignal!.count).toBe(4);
    expect(emDashSignal!.message).toContain('4 em-dashes');
  });

  it('detects buzzwords correctly', () => {
    const text = 'I spearheaded the project and leveraged synergized';
    const signals = detectSlop(text);
    const buzzwordSignal = signals.find((s) => s.type === 'buzzword');
    expect(buzzwordSignal).toBeDefined();
    expect(buzzwordSignal!.count).toBe(3);
    expect(buzzwordSignal!.message).toContain('spearheaded');
    expect(buzzwordSignal!.message).toContain('leveraged');
    expect(buzzwordSignal!.message).toContain('synergized');
  });

  it('detects reveal bridges correctly', () => {
    const text = "It's not good, it's great. Not just coding but crafting.";
    const signals = detectSlop(text);
    const revealSignal = signals.find((s) => s.type === 'reveal-bridge');
    expect(revealSignal).toBeDefined();
    expect(revealSignal!.count).toBe(2);
  });

  it('detects staged openers correctly', () => {
    const text = "In today's fast-paced world, things change quickly.";
    const signals = detectSlop(text);
    const openerSignal = signals.find((s) => s.type === 'staged-opener');
    expect(openerSignal).toBeDefined();
    expect(openerSignal!.count).toBe(1);
    expect(openerSignal!.message).toContain("today's fast-paced world");
  });

  it('detects forced triads correctly', () => {
    const text = 'I am dynamic, proactive, and results-oriented. Also creative, innovative, and strategic. Plus fast, reliable, and scalable.';
    const signals = detectSlop(text);
    const triadSignal = signals.find((s) => s.type === 'forced-triad');
    expect(triadSignal).toBeDefined();
    expect(triadSignal!.count).toBe(3);
  });

  it('detects inflated verbs correctly', () => {
    const text = 'I single-handedly revolutionized the industry and pioneered new approaches.';
    const signals = detectSlop(text);
    const inflatedSignal = signals.find((s) => s.type === 'inflated-verb');
    expect(inflatedSignal).toBeDefined();
    expect(inflatedSignal!.count).toBe(3);
    expect(inflatedSignal!.message).toContain('single-handedly');
    expect(inflatedSignal!.message).toContain('revolutionized');
    expect(inflatedSignal!.message).toContain('pioneered');
  });

  it('detects sentence structure issues - avg length', () => {
    // Create a text with very long sentences (>28 words each)
    const longSentence = 'This is a very long sentence that contains many words and keeps going on and on without stopping for a period because it just continues and continues without any end in sight. '.repeat(3);
    const signals = detectSlop(longSentence);
    const structureSignal = signals.find((s) => s.type === 'sentence-structure');
    expect(structureSignal).toBeDefined();
    // count = number of offending sentences (never avgLen), locations/contextLines populated
    expect(structureSignal!.count).toBe(3);
    expect(structureSignal!.message).toContain('long/passive sentence(s)');
    expect(structureSignal!.locations.length).toBe(3);
    expect(structureSignal!.contextLines.length).toBe(3);
  });

  it('detects sentence structure issues - passive voice', () => {
    const text = 'The project was completed by me. The code was reviewed by the team. The deployment was approved by management. The feature was tested by QA.';
    const signals = detectSlop(text);
    const structureSignal = signals.find((s) => s.type === 'sentence-structure');
    expect(structureSignal).toBeDefined();
    // All 4 sentences are passive → count = 4 (never passiveRatio * 100)
    expect(structureSignal!.count).toBe(4);
    expect(structureSignal!.locations.length).toBe(4);
    expect(structureSignal!.contextLines.length).toBe(4);
  });

  it('returns locations for em-dash', () => {
    const text = 'Test — one — two — three';
    const signals = detectSlop(text);
    const emDashSignal = signals.find((s) => s.type === 'em-dash');
    expect(emDashSignal).toBeDefined();
    expect(emDashSignal!.locations.length).toBe(3);
    expect(emDashSignal!.locations[0]).toBeLessThan(emDashSignal!.locations[1]);
  });

  it('returns locations for buzzwords', () => {
    const text = 'I spearheaded the project';
    const signals = detectSlop(text);
    const buzzwordSignal = signals.find((s) => s.type === 'buzzword');
    expect(buzzwordSignal!.locations.length).toBeGreaterThan(0);
  });

  it('does not flag clean text with normal punctuation', () => {
    const text = 'I built a REST API using Java Spring Boot. It handles 1M requests per day with 99.9% uptime.';
    const signals = detectSlop(text);
    expect(signals).toHaveLength(0);
  });

  it('does not flag an address bullet as missing metrics', () => {
    // "Chhatarpur M.P. , India." with dotted state abbr + optional spaces before
    // the comma must be treated as an address bullet, not a bullet lacking metrics.
    const text = `John Doe
john@example.com | +91-9876543210 | Chhatarpur M.P. , India.

EXPERIENCE
Senior Engineer | TechCorp | 2020 - Present
- Built REST APIs handling 1M requests per day.

SKILLS
TypeScript, React, Node.js`;

    const signals = detectSlop(text);
    const missingMetrics = signals.find((s) => s.type === 'missing-metrics');
    expect(missingMetrics).toBeUndefined();
  });

  it('does not treat short normal words as URLs', () => {
    // URL_RE must not falsely match "B.Tech", "M.P." or "Sr.No" as URLs.
    const text = `John Doe
B.Tech Computer Science | Chhatarpur M.P. , India.

EXPERIENCE
Senior Engineer | TechCorp | 2020 - Present
- Built REST APIs handling 1M requests per day.`;

    const signals = detectSlop(text);
    const missingMetrics = signals.find((s) => s.type === 'missing-metrics');
    // The bullet has a metric (1M), so it should not be flagged regardless.
    expect(missingMetrics).toBeUndefined();
  });
});

describe('slopRules - no self-replacements', () => {
  it('validateNoSelfReplacements passes without throwing', () => {
    expect(() => validateNoSelfReplacements()).not.toThrow();
  });

  it('INFLATED_VERB_REPLACEMENTS has no key mapping to itself (case-insensitive)', () => {
    for (const [key, value] of Object.entries(INFLATED_VERB_REPLACEMENTS)) {
      expect(key.toLowerCase()).not.toBe(value.toLowerCase());
      // Also ensure replacement is not just the key with punctuation
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + '.');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ',');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ';');
    }
  });

  it('PASSIVE_DUTY_REPLACEMENTS has no key mapping to itself (case-insensitive)', () => {
    for (const [key, value] of Object.entries(PASSIVE_DUTY_REPLACEMENTS)) {
      expect(key.toLowerCase()).not.toBe(value.toLowerCase());
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + '.');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ',');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ';');
    }
  });

  it('AI_CLICHE_REPLACEMENTS has no key mapping to itself (case-insensitive)', () => {
    for (const [key, value] of Object.entries(AI_CLICHE_REPLACEMENTS)) {
      expect(key.toLowerCase()).not.toBe(value.toLowerCase());
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + '.');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ',');
      expect(value.toLowerCase()).not.toBe(key.toLowerCase() + ';');
    }
  });

  it('all replacements provide genuinely stronger alternatives (not empty)', () => {
    for (const [, value] of Object.entries(INFLATED_VERB_REPLACEMENTS)) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
    for (const [, value] of Object.entries(PASSIVE_DUTY_REPLACEMENTS)) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
    for (const [, value] of Object.entries(AI_CLICHE_REPLACEMENTS)) {
      expect(value.trim().length).toBeGreaterThan(0);
    }
  });

  it('specific problematic self-replacements are fixed', () => {
    // These were the problematic mappings in the original code
    expect(INFLATED_VERB_REPLACEMENTS['led']).not.toBe('led');
    expect(INFLATED_VERB_REPLACEMENTS['managed']).not.toBe('managed');
    expect(INFLATED_VERB_REPLACEMENTS['directed']).not.toBe('directed');
    expect(INFLATED_VERB_REPLACEMENTS['guided']).not.toBe('guided');
    expect(INFLATED_VERB_REPLACEMENTS['oversaw']).not.toBe('oversaw');
  });
});

// ============================================================================
// Bug 5 & Bug 7 regression tests
// ============================================================================

describe('Bug 5 - Repeated Opening Verbs (no off-by-one, count>=2 only)', () => {
  it('flags only verbs opening >= 2 bullets, never unique opening words', () => {
    const text = `John Doe

EXPERIENCE
- Built REST APIs handling 1M requests per day.
- Designed a new checkout flow.
- Built internal tooling for the support team.
- Optimized database queries.
- Deployed the frontend to Vercel.
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'repeated-verbs');
    expect(sig).toBeDefined();
    // 'built' opens 2 bullets -> flagged; designed/optimized/deployed are unique -> NOT flagged
    // matchedPhrases has one entry per matching bullet (1-to-1 with contextLines)
    expect(sig!.matchedPhrases).toEqual(['built', 'built']);
    expect(sig!.count).toBe(1); // one distinct repeated verb
    // locations and contextLines are 1-to-1 with the exact bullet lines
    expect(sig!.locations.length).toBe(2);
    expect(sig!.contextLines.length).toBe(2);
    for (const cl of sig!.contextLines) {
      expect(cl.trim().startsWith('- Built')).toBe(true);
    }
  });

  it('does not flag non-bullet lines or wrapped continuation lines', () => {
    const text = `John Doe

Built a thing.
- Built REST APIs.
- Built internal tools.
project quality norms.
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'repeated-verbs');
    expect(sig).toBeDefined();
    // 'built' opens 2 bullets -> flagged once per matching bullet (2)
    expect(sig!.count).toBe(1); // one distinct repeated verb
    expect(sig!.matchedPhrases).toEqual(['built', 'built']);
    expect(sig!.contextLines.length).toBe(2);
    // The "Flagged" badge sits under its own exact bullet line (no off-by-one shift)
    expect(sig!.contextLines[0]).toContain('REST APIs');
    expect(sig!.contextLines[1]).toContain('internal tools');
    expect(sig!.matchedPhrases[0]).toBe('built');
    expect(sig!.matchedPhrases[1]).toBe('built');
  });
});

describe('Bug 7 - No false-positive slop rules', () => {
  it('does not flag "managed" as an inflated verb', () => {
    const text = `John Doe

EXPERIENCE
- Managed a team of 12 engineers.
- Managed the production budget.
`;
    const signals = detectSlop(text);
    const inflated = signals.find((s) => s.type === 'inflated-verb');
    expect(inflated).toBeUndefined();
    // repeated-verbs: 'managed' opens 2 bullets but is a strong verb, NOT inflated;
    // repeated-verbs still flags repeated openers regardless of inflated list
    const repeated = signals.find((s) => s.type === 'repeated-verbs');
    expect(repeated).toBeDefined();
    expect(repeated!.matchedPhrases).toEqual(['managed', 'managed']);
  });

  it('does not flag normal technical/skill lists of three as forced triads', () => {
    const text = `John Doe

SKILLS
CSP, HSTS, and OWASP
Astro 5, React, and Tailwind
Cloudflare Workers, D1, and KV
`;
    const signals = detectSlop(text);
    const triad = signals.find((s) => s.type === 'forced-triad');
    expect(triad).toBeUndefined();
  });

  it('still flags genuine forced triads (AI-style)', () => {
    const text = `I am dynamic, proactive, and results-oriented. Also creative, innovative, and strategic. Plus fast, reliable, and scalable.`;
    const signals = detectSlop(text);
    const triad = signals.find((s) => s.type === 'forced-triad');
    expect(triad).toBeDefined();
    expect(triad!.count).toBe(3);
  });

  it('truncates missing-metrics phrases at word boundary (no mid-word cut)', () => {
    const text = `John Doe

EXPERIENCE
- Built REST APIs handling 1M requests per day.
- Wrote a data extraction pipeline that processed terabytes of information across many nodes.
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'missing-metrics');
    expect(sig).toBeDefined();
    // No phrase should end mid-word; every matchedPhrase ends at a space or '…'
    for (const phrase of sig!.matchedPhrases) {
      expect(phrase).not.toMatch(/[a-zA-Z0-9]$/); // ends with '…' or space-boundary
    }
    // The long pipeline bullet is truncated at a word boundary, never "...extraction in P"
    const longPhrase = sig!.matchedPhrases.find((p) => p.includes('extraction'));
    expect(longPhrase).toBeDefined();
    expect(longPhrase!).not.toContain('extraction in P');
  });
});

// ============================================================================
// Bug 2 - Repetitive Structure (sentence-structure) regression tests
// ============================================================================

describe('Bug 2 - Repetitive Structure (sentence-structure)', () => {
  it('never emits dot-placeholder control characters (gmail.com / Next.js intact)', () => {
    const text = `John Doe

SUMMARY
I built a Next.js application that integrates with gmail.com and processes Node.js requests at scale every single day for our clients and users worldwide across multiple regions and platforms daily.

TECHNICAL SKILLS: React, Node.js, AWS

PROJECTS
- Built a thing.
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'sentence-structure');
    expect(sig).toBeDefined(); // long sentence (>28 words) is flagged
    // gmail.com / Next.js / Node.js must not contain \u0001 (missing-glyph box)
    for (const cl of sig!.contextLines) {
      expect(cl).not.toContain('\u0001');
    }
    const joined = sig.contextLines.join(' ');
    expect(joined).toContain('gmail.com');
    expect(joined).toContain('Next.js');
    expect(joined).toContain('Node.js');
  });

  it('never merges header / contact / skills lines across newlines into fake long sentences', () => {
    const text = `LOKNATH PATEL

Software Engineer | QA Automation | john@example.com | +91-9876543210

SUMMARY
Experienced engineer.

TECHNICAL SKILLS: React, TypeScript, Node.js, AWS

PROJECTS
- Built REST APIs handling 1M requests per day.
- Designed a checkout flow.
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'sentence-structure');
    expect(sig).toBeUndefined(); // no long/passive sentences after skipping headers
  });

  it('never cuts matched phrases mid-word (truncateAtWordBoundary 75)', () => {
    const longSentence = 'aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee ffffffffff gggggggggg hhhhhhhhhh iiiiiiiiii jjjjjjjjjj kkkkkkkkkk llllllllll mmmmmmmmmm nnnnnnnnnn oooooooooo pppppppppp qqqqqqqqqq rrrrrrrrrr ssssssssss tttttttttt uuuuuuuuuu vvvvvvvvvv wwwwwwwwww xxxxxxxxxx yyyyyyyyyy zzzzzzzzzz AAAAAAAAAA BBBBBBBBBB CCCCCCCCCC DDDDDDDDDD ';
    const text = `John Doe

SUMMARY
${longSentence}
`;
    const signals = detectSlop(text);
    const sig = signals.find((s) => s.type === 'sentence-structure');
    expect(sig).toBeDefined(); // 30-word sentence (>28) is flagged
    for (const phrase of sig!.matchedPhrases) {
      if (phrase.endsWith('…')) {
        const without = phrase.slice(0, -1).trimEnd();
        const lastWord = without.split(/\s/).pop()!;
        // lastWord must be a complete word followed by a space in the original
        // (never a mid-word fragment like "Madhya Prade" / "SQL Front").
        expect(longSentence).toContain(lastWord + ' ');
      }
    }
  });
});

// ============================================================================
// Bug 2 - False-positive metric detection (hasQuantifiedMetric)
// ============================================================================

describe('hasQuantifiedMetric', () => {
  it.each([
    // NOT a metric: bare calendar years / framework & spec version numbers.
    ['Built app on Next.js 16 and React 19 in 2026', false],
    ['Experience with React 19 and Next.js 16', false],
    ['Uses Vite 6, Astro 5, and ES6+', false],
    ['Module targets v2.0 and HTTP/2', false],
    ['Fingerprint uses SHA-256 and OWASP Top 10', false],
    ['Standalone slash / is not a metric', false],
    // IS a metric: percentages, currency, multipliers, units, open-ended counts, counts with noun.
    ['Reduced API latency by 40% ($12K saved)', true],
    ['Improved uptime to 99.9%', true],
    ['Handled $50K and ₹49 and €100', true],
    ['Scaled 2x and 10x', true],
    ['Latency 200ms, 3s, 5 days, 50MB', true],
    ['10+ years of experience', true],
    ['Supported 1,000+ users', true],
    ['Wrote 417 Vitest unit tests covering 6 viewports', true],
    ['Built with 5 tools and 7 rules', true],
    ['Ran 259 tests', true],
    // Real counts with intervening adjectives/brand names before the noun.
    ['Built 5 HTTP security-header audit tools on Cloudflare Workers', true],
    ['Added zero-signup 128-bit Magic Pass auth', true],
    ['Added 259 Vitest and Playwright tests to verify offline caching', true],
    ['Published 7 open-source Semgrep rules with GitHub Actions CI', true],
    ['Backed by 615 Vitest unit tests and Playwright checks', true],
    // Count noun must still not match a bare version number.
    ['Built app on Next.js 16 and React 19 in 2026', false],
  ])('classifies %s as %s', (bullet, expected) => {
    expect(hasQuantifiedMetric(bullet)).toBe(expected);
  });
});