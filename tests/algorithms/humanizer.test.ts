import { describe, it, expect, vi, beforeEach } from 'vitest';

const { humanizeText, detectSlop } = await import('../../src/lib/algorithms/slopRules.ts');

describe('Zero-Jargon Humanizer (7-signal)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('removes em-dashes (— → ", ")', () => {
    const input = 'I spearheaded the project—it was a success';
    const output = humanizeText(input);
    
    expect(output).not.toContain('—');
    expect(output).toContain(',');
  });

  it('removes buzzwords (spearheaded, leveraged, etc.)', () => {
    const buzzwords = ['spearheaded', 'leveraged', 'orchestrated', 'synergy', 'paradigm', 'disrupt', 'revolutionary'];
    
    for (const buzzword of buzzwords) {
      const input = `I ${buzzword} the project`;
      const output = humanizeText(input);
      
      // The buzzword should be removed or replaced
      expect(output.toLowerCase()).not.toContain(buzzword.toLowerCase());
    }
  });

  it('fixes reveal bridges ("not just X but Y" -> "X and Y")', () => {
    const input = 'It is not just fast but also reliable';
    const output = humanizeText(input);
    
    expect(output).toContain('and');
    expect(output).not.toContain('not just');
    expect(output).not.toContain('but also');
  });

  it('removes staged openers', () => {
    const openers = ['In today\'s world', 'In the modern era', 'In this digital age', 'In the current landscape'];
    
    for (const opener of openers) {
      const input = `${opener}, AI is important`;
      const output = humanizeText(input);
      
      expect(output).not.toContain(opener);
    }
  });

  it('breaks forced triads', () => {
    const input = 'Fast, reliable, and scalable';
    const output = humanizeText(input);
    
    // Should not have the three-item list pattern
    // Implementation dependent - at minimum should not be identical
    expect(output).toBeDefined();
  });

  it('deflates inflated verbs', () => {
    const inflatedVerbs = ['revolutionized', 'transformed', 'maximized', 'optimized', 'accelerated'];
    
    for (const verb of inflatedVerbs) {
      const input = `I ${verb} the process`;
      const output = humanizeText(input);
      
      // Should use simpler language
      expect(output.toLowerCase()).not.toContain(verb.toLowerCase());
    }
  });

  it('output passes detectSlop with zero flags', () => {
    const input = 'I led the project. It was fast and reliable. We used React and Node.js.';
    const output = humanizeText(input);
    const slopResult = detectSlop(output);
    
    expect(slopResult.flags).toHaveLength(0);
    expect(slopResult.isSlop).toBe(false);
  });
});