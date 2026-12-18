import { z } from 'zod';

/**
 * Interviewer Schemas for Truth-Locked Evidence Interviewer
 * Generates 2-3 factual questions targeting resume gaps
 */

// Individual interviewer question
export const InterviewQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  field: z.enum(['metric', 'scope', 'tech_stack', 'outcome', 'timeline']),
  context: z.string(),
});

// Interview questions response
export const InterviewQuestionsSchema = z.object({
  questions: z.array(InterviewQuestionSchema).min(2).max(3),
});

// User answer to interviewer question
export const InterviewAnswerSchema = z.object({
  questionId: z.string(),
  answer: z.string(),
  extractedFact: z.string().optional(),
});

// Interview answers response
export const InterviewAnswersSchema = z.object({
  answers: z.array(InterviewAnswerSchema).min(2).max(3),
});

// Extracted fact with confidence
export const ExtractedFactSchema = z.object({
  questionId: z.string(),
  fact: z.string(),
  confidence: z.number().min(0).max(1),
  quantifiable: z.boolean().optional(),
});

// Interview facts response (extracted from answers)
export const InterviewFactsSchema = z.object({
  extractedFacts: z.array(ExtractedFactSchema).min(1).max(3),
});

// Type exports
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;
export type InterviewQuestions = z.infer<typeof InterviewQuestionsSchema>;
export type InterviewAnswer = z.infer<typeof InterviewAnswerSchema>;
export type InterviewAnswers = z.infer<typeof InterviewAnswersSchema>;
export type ExtractedFact = z.infer<typeof ExtractedFactSchema>;
export type InterviewFacts = z.infer<typeof InterviewFactsSchema>;