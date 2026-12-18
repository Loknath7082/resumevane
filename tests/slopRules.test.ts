import { describe, it, expect } from 'vitest';
import { detectSlop } from '../src/lib/algorithms/slopRules';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('slopRules - detectSlop', () => {
  const cleanResume = readFileSync(resolve(__dirname, 'fixtures/sampleResume.txt'), 'utf-8');
  const sloppyResume = readFileSync(resolve(__dirname, 'fixtures/sloppyResume.txt'), 'utf-8');

  it('returns empty array for clean resume', () => {
    const signals = detectSlop(cleanResume);
    expect(signals).toHaveLength(0);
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
});