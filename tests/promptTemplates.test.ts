import { describe, it, expect } from 'vitest';
import { buildFreePrompt, buildPaidPrompt } from '../src/lib/ai/promptTemplates';
import type { SlopSignal } from '../src/lib/algorithms/slopRules';

describe('promptTemplates', () => {
  const sampleResume = 'John Doe\nSoftware Engineer with 2 years experience in React and Node.js.';
  const sampleJD = 'We need a React developer with TypeScript and AWS experience.';
  const matchedKeywords = ['React', 'TypeScript', 'AWS'];
  const slopSignals: SlopSignal[] = [
    { type: 'buzzword', message: 'Buzzwords: spearheaded', count: 1, locations: [0] },
  ];

  it('buildFreePrompt generates prompt for fresher level', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'fresher', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('<system>');
    expect(prompt).toContain('</system>');
    expect(prompt).toContain('<resume>');
    expect(prompt).toContain('</resume>');
    expect(prompt).toContain('<job_description>');
    expect(prompt).toContain('</job_description>');
    expect(prompt).toContain('<instructions>');
    expect(prompt).toContain('</instructions>');
    
    // Check fresher-specific guidance
    expect(prompt).toContain('Fresher (0 years)');
    expect(prompt).toContain('academic projects');
    expect(prompt).toContain('internships');
    expect(prompt).toContain('learning agility');
  });

  it('buildFreePrompt generates prompt for junior level', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Junior (0-2 years)');
    expect(prompt).toContain('early career contributions');
    expect(prompt).toContain('growth trajectory');
  });

  it('buildFreePrompt generates prompt for senior level', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'senior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Senior (3+ years)');
    expect(prompt).toContain('leadership');
    expect(prompt).toContain('architecture decisions');
    expect(prompt).toContain('business impact');
  });

  it('buildFreePrompt includes banned words section', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('BANNED WORDS/PATTERNS');
    expect(prompt).toContain('spearheaded');
    expect(prompt).toContain('leveraged');
    expect(prompt).toContain('synergized');
    expect(prompt).toContain('em-dash');
    expect(prompt).toContain('reveal bridges');
    expect(prompt).toContain('forced triads');
  });

  it('buildFreePrompt includes keyword injection section', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('KEYWORD INJECTION');
    expect(prompt).toContain('React');
    expect(prompt).toContain('TypeScript');
    expect(prompt).toContain('AWS');
  });

  it('buildFreePrompt includes format constraints', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Action Verb + Metric + Context + Outcome');
    expect(prompt).toContain('Reduced API latency 40%');
  });

  it('buildFreePrompt includes Indian conventions', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('LPA/CTC');
    expect(prompt).toContain('notice period');
    expect(prompt).toContain('relieving letter');
  });

  it('buildFreePrompt includes anti-slop rules when signals present', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('ANTI-SLOP RULES');
    expect(prompt).toContain('buzzword (1)');
  });

  it('buildFreePrompt does not include anti-slop rules when no signals', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, []);
    
    expect(prompt).not.toContain('ANTI-SLOP RULES');
  });

  it('buildFreePrompt includes keyword injection only when keywords provided', () => {
    const promptWithKeywords = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, []);
    const promptWithoutKeywords = buildFreePrompt(sampleResume, sampleJD, 'junior', [], []);
    
    expect(promptWithKeywords).toContain('KEYWORD INJECTION');
    expect(promptWithoutKeywords).not.toContain('KEYWORD INJECTION');
  });

  it('buildPaidPrompt extends free prompt with paid enhancement', () => {
    const freePrompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    const paidPrompt = buildPaidPrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(paidPrompt).toContain(freePrompt);
    expect(paidPrompt).toContain('paid_mode_enhancement');
    expect(paidPrompt).toContain('salary negotiation');
    expect(paidPrompt).toContain('competing offer');
  });

  it('buildFreePrompt includes resume and JD in XML delimiters', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('<resume>');
    expect(prompt).toContain(sampleResume);
    expect(prompt).toContain('</resume>');
    expect(prompt).toContain('<job_description>');
    expect(prompt).toContain(sampleJD);
    expect(prompt).toContain('</job_description>');
  });
});