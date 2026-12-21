import { describe, it, expect } from 'vitest';
import { knockoutQuestions, validateAnswer } from '../src/lib/algorithms/knockoutRules';

describe('Knockout Rules', () => {
  describe('knockoutQuestions', () => {
    it('exports exactly 5 questions', () => {
      expect(knockoutQuestions).toHaveLength(5);
    });

    it('has correct question IDs in order', () => {
      const ids = knockoutQuestions.map((q) => q.id);
      expect(ids).toEqual(['experience', 'location', 'visa', 'noticePeriod', 'salary']);
    });

    it('question 1: experience - select, required, 5 options', () => {
      const q = knockoutQuestions[0];
      expect(q.id).toBe('experience');
      expect(q.label).toBe('Years of Experience');
      expect(q.type).toBe('select');
      expect(q.required).toBe(true);
      expect(q.options).toEqual(['0 (Fresher)', '1-2', '3-5', '6-10', '10+']);
    });

    it('question 2: location - select, required, 8 options', () => {
      const q = knockoutQuestions[1];
      expect(q.id).toBe('location');
      expect(q.label).toBe('Preferred Location');
      expect(q.type).toBe('select');
      expect(q.required).toBe(true);
      expect(q.options).toEqual(['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Chennai', 'Delhi NCR', 'Remote', 'Other']);
    });

    it('question 3: visa - radio, required, 5 options', () => {
      const q = knockoutQuestions[2];
      expect(q.id).toBe('visa');
      expect(q.label).toBe('Visa Status');
      expect(q.type).toBe('radio');
      expect(q.required).toBe(true);
      expect(q.options).toEqual(['Indian Citizen', 'OCI/PIO', 'H1B/L1 (US)', 'Work Permit (Canada/UK/EU)', 'Other']);
    });

    it('question 4: noticePeriod - select, required, 6 options', () => {
      const q = knockoutQuestions[3];
      expect(q.id).toBe('noticePeriod');
      expect(q.label).toBe('Notice Period');
      expect(q.type).toBe('select');
      expect(q.required).toBe(true);
      expect(q.options).toEqual(['Immediate (Can join right away)', '15 days', '30 days', '60 days', '90 days', 'Serving notice (Currently in notice period)']);
    });

    it('question 5: salary - select, optional, 6 options', () => {
      const q = knockoutQuestions[4];
      expect(q.id).toBe('salary');
      expect(q.label).toBe('Expected Salary (LPA)');
      expect(q.type).toBe('select');
      expect(q.required).toBe(false);
      expect(q.options).toEqual(['<10', '10-15', '15-25', '25-40', '40-60', '60+']);
    });
  });

  describe('validateAnswer', () => {
    it('returns true for valid required answer', () => {
      expect(validateAnswer('experience', '3-5')).toBe(true);
      expect(validateAnswer('location', 'Bengaluru')).toBe(true);
      expect(validateAnswer('visa', 'Indian Citizen')).toBe(true);
      expect(validateAnswer('noticePeriod', '30 days')).toBe(true);
    });

    it('returns false for empty required answer', () => {
      expect(validateAnswer('experience', '')).toBe(false);
      expect(validateAnswer('location', '')).toBe(false);
      expect(validateAnswer('visa', '')).toBe(false);
      expect(validateAnswer('noticePeriod', '')).toBe(false);
    });

    it('returns true for empty optional answer (salary)', () => {
      expect(validateAnswer('salary', '')).toBe(true);
    });

    it('returns true for valid optional answer', () => {
      expect(validateAnswer('salary', '15-25')).toBe(true);
      expect(validateAnswer('salary', '60+')).toBe(true);
    });

    it('returns false for invalid option', () => {
      expect(validateAnswer('experience', 'invalid')).toBe(false);
      expect(validateAnswer('location', 'Invalid City')).toBe(false);
      expect(validateAnswer('visa', 'Invalid Visa')).toBe(false);
      expect(validateAnswer('salary', 'invalid')).toBe(false);
    });

    it('returns false for unknown question ID', () => {
      expect(validateAnswer('unknown', 'anything')).toBe(false);
    });

    it('handles whitespace correctly for required fields', () => {
      expect(validateAnswer('experience', '   ')).toBe(false);
    });

    it('handles whitespace correctly for optional fields', () => {
      expect(validateAnswer('salary', '   ')).toBe(true);
    });
  });
});