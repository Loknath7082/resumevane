import { describe, it, expect } from 'vitest';
import { buildFreePrompt, buildTailorPrompt, buildPackPrompt } from '../src/lib/ai/promptTemplates';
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
    
    // Check it's plain text (not XML)
    expect(prompt).toContain('Experience Level: fresher');
    expect(prompt).toContain('Resume:');
    expect(prompt).toContain('Job Description:');
    expect(prompt).toContain('Matched Keywords:');
    expect(prompt).toContain('TRUTHFULNESS RULES (MANDATORY):');
    
    // Check fresher-specific guidance
    expect(prompt).toContain('eager to learn');
    expect(prompt).toContain('academic projects');
    expect(prompt).toContain('internships');
    expect(prompt).toContain('learning agility');
  });

  it('buildFreePrompt generates prompt for junior level', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Experience Level: junior');
    expect(prompt).toContain('hands-on execution');
    expect(prompt).toContain('growth trajectory');
  });

  it('buildFreePrompt generates prompt for senior level', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'senior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Experience Level: senior');
    expect(prompt).toContain('leadership');
    expect(prompt).toContain('architecture decisions');
    expect(prompt).toContain('business outcomes');
  });

  it('buildFreePrompt includes tightened truthfulness rules', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('TRUTHFULNESS RULES (MANDATORY):');
    expect(prompt).toContain('Never change company names');
    expect(prompt).toContain('Never change degree names');
    expect(prompt).toContain('Never add technologies/tools not in the resume');
    expect(prompt).toContain('Never inflate scope');
    expect(prompt).toContain('If uncertain about ANY fact, OMIT it rather than guess');
  });

  it('buildFreePrompt includes format constraints', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Action Verb + Metric + Context + Outcome');
  });

  it('buildFreePrompt does not impose country-specific conventions', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).not.toContain('LPA/CTC');
    expect(prompt).not.toContain('notice period');
    expect(prompt).not.toContain('relieving letter');
  });

  it('buildFreePrompt includes slop signals when present', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, slopSignals);
    
    expect(prompt).toContain('Slop Signals:');
    expect(prompt).toContain('buzzword (1x)');
  });

  it('buildFreePrompt does not include slop signals when none', () => {
    const prompt = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, []);
    
    expect(prompt).not.toContain('Slop Signals:');
  });

  it('buildFreePrompt includes keywords section when provided', () => {
    const promptWithKeywords = buildFreePrompt(sampleResume, sampleJD, 'junior', matchedKeywords, []);
    const promptWithoutKeywords = buildFreePrompt(sampleResume, sampleJD, 'junior', [], []);
    
    expect(promptWithKeywords).toContain('Matched Keywords: React, TypeScript, AWS');
    expect(promptWithoutKeywords).toContain('Matched Keywords: None');
    // The resume/JD text contains "React" but the keywords section should show "None" when empty
    expect(promptWithoutKeywords).not.toContain('Matched Keywords: React');
  });

  it('buildTailorPrompt generates XML-delimited prompt for paid mode', () => {
    const prompt = buildTailorPrompt(sampleResume, sampleJD, 'junior', [
      { questionId: 'q1', fact: 'Led team of 5 engineers' }
    ]);
    
    // Check XML structure
    expect(prompt).toContain('<system>');
    expect(prompt).toContain('</system>');
    expect(prompt).toContain('<resume>');
    expect(prompt).toContain('</resume>');
    expect(prompt).toContain('<job_description>');
    expect(prompt).toContain('</job_description>');
    expect(prompt).toContain('<tone>');
    expect(prompt).toContain('</tone>');
    expect(prompt).toContain('<verified_facts>');
    expect(prompt).toContain('</verified_facts>');
    expect(prompt).toContain('<instructions>');
    expect(prompt).toContain('</instructions>');
    
    // Check tightened truthfulness rules
    expect(prompt).toContain('CRITICAL TRUTHFULNESS RULES');
    expect(prompt).toContain('NEVER change company names');
    expect(prompt).toContain('NEVER change degree names');
    expect(prompt).toContain('NEVER add technologies/tools not in the resume');
    expect(prompt).toContain('NEVER inflate scope');
    expect(prompt).toContain('If uncertain about ANY fact, OMIT it rather than guess');
    
    // Check verified facts included
    expect(prompt).toContain('Led team of 5 engineers');
  });

  it('buildTailorPrompt includes XML escaping', () => {
    const prompt = buildTailorPrompt(
      'John & Jane <script>alert(1)</script>',
      'Job with "quotes" & <tags> and O\'Neil',
      'junior',
      []
    );
    
    // Check XML escaping
    expect(prompt).toContain('&amp;');
    expect(prompt).toContain('&lt;');
    expect(prompt).toContain('&gt;');
    expect(prompt).toContain('&quot;');
    expect(prompt).toContain('&apos;');
  });

  it('buildPackPrompt includes tightened truthfulness rules', () => {
    const prompt = buildPackPrompt(
      [{ original: 'Built API', tailored: 'Built REST API handling 1M req/day' }],
      'junior',
      [{ questionId: 'q1', answer: 'Yes', extractedFact: 'Led team of 5' }],
      sampleResume,
      sampleJD
    );
    
    expect(prompt).toContain('CRITICAL TRUTHFULNESS RULES:');
    expect(prompt).toContain('Never change company names');
    expect(prompt).toContain('Never change degree names');
    expect(prompt).toContain('Never add technologies/tools not in the resume');
    expect(prompt).toContain('Never inflate scope');
    expect(prompt).toContain('If uncertain about ANY fact, OMIT it rather than guess');
  });
});
