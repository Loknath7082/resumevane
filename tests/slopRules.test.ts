import { describe, it, expect } from 'vitest';
import { detectSlop, validateNoSelfReplacements, INFLATED_VERB_REPLACEMENTS, PASSIVE_DUTY_REPLACEMENTS, AI_CLICHE_REPLACEMENTS } from '../src/lib/algorithms/slopRules';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('slopRules - detectSlop', () => {
  const cleanResume = readFileSync(resolve(__dirname, 'fixtures/sampleResume.txt'), 'utf-8');
  const sloppyResume = readFileSync(resolve(__dirname, 'fixtures/sloppyResume.txt'), 'utf-8');

  it('detects multiple signals in sample resume fixture', () => {
    const signals = detectSlop(cleanResume);
    // Sample resume has: inflated verbs (implemented, deployed), ai-cliché (proven track record),
    // missing-metrics (9 of 17 bullets), repeated-verbs (built, implemented, worked)
    const types = signals.map(s => s.type);
    expect(types).toContain('inflated-verb');
    expect(types).toContain('ai-cliche');
    expect(types).toContain('missing-metrics');
    expect(types).toContain('repeated-verbs');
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
    // Create a text with very long sentences (>25 words each)
    const longSentence = 'This is a very long sentence that contains many words and keeps going on and on without stopping for a period because it just continues and continues without any end in sight. '.repeat(3);
    const signals = detectSlop(longSentence);
    const structureSignal = signals.find((s) => s.type === 'sentence-structure' && s.message.includes('Avg sentence length'));
    expect(structureSignal).toBeDefined();
    expect(structureSignal!.count).toBeGreaterThan(25);
  });

  it('detects sentence structure issues - passive voice', () => {
    const text = 'The project was completed by me. The code was reviewed by the team. The deployment was approved by management. The feature was tested by QA.';
    const signals = detectSlop(text);
    const structureSignal = signals.find((s) => s.type === 'sentence-structure' && s.message.includes('passive voice'));
    expect(structureSignal).toBeDefined();
    expect(structureSignal!.count).toBeGreaterThan(30);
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