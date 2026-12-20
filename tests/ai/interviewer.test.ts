import { describe, it, expect, vi, beforeEach } from 'vitest';

const { 
  InterviewQuestionsSchema, 
  InterviewAnswersSchema, 
  InterviewFactsSchema 
} = await import('../../src/lib/ai/interviewerSchema.ts');

describe('AI Interviewer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('InterviewQuestionsSchema', () => {
    it('has 3 questions with id, question, field (enum), context', () => {
      const validQuestions = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'metric', context: 'Context 1' },
          { id: 'q2', question: 'Question 2', field: 'scope', context: 'Context 2' },
          { id: 'q3', question: 'Question 3', field: 'tech_stack', context: 'Context 3' },
        ],
      };
      
      const result = InterviewQuestionsSchema.safeParse(validQuestions);
      expect(result.success).toBe(true);
    });

    it('field enum values: metric, scope, tech_stack, outcome, timeline', () => {
      const validFields = ['metric', 'scope', 'tech_stack', 'outcome', 'timeline'];
      
      for (const field of validFields) {
        const validQuestions = {
          questions: [
            { id: 'q1', question: 'Question 1', field, context: 'Context 1' },
            { id: 'q2', question: 'Question 2', field: 'metric', context: 'Context 2' },
            { id: 'q3', question: 'Question 3', field: 'scope', context: 'Context 3' },
          ],
        };
        
        const result = InterviewQuestionsSchema.safeParse(validQuestions);
        expect(result.success).toBe(true);
      }
    });

    it('rejects invalid field enum values', () => {
      const invalidQuestions = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'invalid_field', context: 'Context 1' },
          { id: 'q2', question: 'Question 2', field: 'metric', context: 'Context 2' },
          { id: 'q3', question: 'Question 3', field: 'scope', context: 'Context 3' },
        ],
      };
      
      const result = InterviewQuestionsSchema.safeParse(invalidQuestions);
      expect(result.success).toBe(false);
    });

    it('requires 2-3 questions (min 2, max 3)', () => {
      const tooFew = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'metric', context: 'Context 1' },
        ],
      };
      
      const tooMany = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'metric', context: 'Context 1' },
          { id: 'q2', question: 'Question 2', field: 'scope', context: 'Context 2' },
          { id: 'q3', question: 'Question 3', field: 'tech_stack', context: 'Context 3' },
          { id: 'q4', question: 'Question 4', field: 'outcome', context: 'Context 4' },
        ],
      };
      
      // Schema allows min 2, max 3
      expect(InterviewQuestionsSchema.safeParse(tooFew).success).toBe(false);
      expect(InterviewQuestionsSchema.safeParse(tooMany).success).toBe(false);
      
      // Valid: exactly 2 questions
      const validTwo = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'metric', context: 'Context 1' },
          { id: 'q2', question: 'Question 2', field: 'scope', context: 'Context 2' },
        ],
      };
      expect(InterviewQuestionsSchema.safeParse(validTwo).success).toBe(true);
      
      // Valid: exactly 3 questions
      const validThree = {
        questions: [
          { id: 'q1', question: 'Question 1', field: 'metric', context: 'Context 1' },
          { id: 'q2', question: 'Question 2', field: 'scope', context: 'Context 2' },
          { id: 'q3', question: 'Question 3', field: 'tech_stack', context: 'Context 3' },
        ],
      };
      expect(InterviewQuestionsSchema.safeParse(validThree).success).toBe(true);
    });
  });

  describe('InterviewAnswersSchema', () => {
    it('extracts extractedFact from answers', () => {
      const validAnswers = {
        answers: [
          { questionId: 'q1', answer: 'Answer 1', extractedFact: 'Fact 1' },
          { questionId: 'q2', answer: 'Answer 2', extractedFact: 'Fact 2' },
          { questionId: 'q3', answer: 'Answer 3', extractedFact: 'Fact 3' },
        ],
      };
      
      const result = InterviewAnswersSchema.safeParse(validAnswers);
      expect(result.success).toBe(true);
      expect(result.data.answers).toHaveLength(3);
      expect(result.data.answers[0]).toHaveProperty('extractedFact');
    });
  });

  describe('InterviewFactsSchema', () => {
    it('has confidence scores', () => {
      const validFacts = {
        extractedFacts: [
          { questionId: 'q1', fact: 'Fact 1', confidence: 0.9 },
          { questionId: 'q2', fact: 'Fact 2', confidence: 0.8 },
        ],
      };
      
      const result = InterviewFactsSchema.safeParse(validFacts);
      expect(result.success).toBe(true);
      expect(result.data.extractedFacts[0]).toHaveProperty('confidence');
      expect(typeof result.data.extractedFacts[0].confidence).toBe('number');
    });
  });
});