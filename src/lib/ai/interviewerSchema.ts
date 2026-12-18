/**
 * Interviewer Schemas
 * Defines the structured output for the Truth-Locked Interviewer
 */

import { z } from 'zod';

// Interview question schema
export const InterviewQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  field: z.enum(['metric', 'scope', 'tech_stack', 'outcome', 'timeline']),
  context: z.string(),
});

export const InterviewQuestionsSchema = z.object({
  questions: z.array(InterviewQuestionSchema).length(3),
});

// Interview answer schema
export const InterviewAnswerSchema = z.object({
  questionId: z.string(),
  answer: z.string(),
  extractedFact: z.string(),
});

export const InterviewAnswersSchema = z.object({
  answers: z.array(InterviewAnswerSchema).length(3),
});

// Interview facts with confidence
export const InterviewFactSchema = z.object({
  questionId: z.string(),
  fact: z.string(),
  confidence: z.number().min(0).max(1),
});

export const InterviewFactsSchema = z.object({
  facts: z.array(InterviewFactSchema).min(1).max(3),
});

// Prompt for fact extraction
export const FACT_EXTRACTION_PROMPT = `
<system>
You are a fact extraction system. Given interview answers, extract verifiable facts.
Output ONLY a JSON object matching the InterviewFactsSchema.
Each fact must have a confidence score (0-1) based on how specific and verifiable the answer is.
</system>

<answers>
{{ANSWERS}}
</answers>

Return: { "facts": [{"questionId": "q1", "fact": "specific fact", "confidence": 0.9}] }
`;

// Prompt for generating interview questions
export const INTERVIEW_QUESTIONS_PROMPT = `
<system>
You are a technical interviewer. Generate 3 questions to extract verifiable facts from a candidate.
Each question must target a different field: metric, scope, tech_stack, outcome, or timeline.
Return ONLY a JSON object matching the InterviewQuestionsSchema.
</system>

<resume>
{{RESUME}}
</resume>

<job_description>
{{JOB_DESCRIPTION}}
</job_description>
`;