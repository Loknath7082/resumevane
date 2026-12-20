import { z } from 'zod';
import { ApplicationPackSchema } from './packSchema.js';

// Re-export shared application pack schemas/types for backwards compatibility
export { ApplicationPackSchema, LinkedInSyncSchema, ColdDMSchema, InterviewQASchema } from './packSchema.js';
export type { ApplicationPack, LinkedInSync, ColdDM, InterviewQA } from './packSchema.js';

/**
 * TailorOutputSchema - Zod schema for AI tailoring output
 * Matches TailorResponse interface from src/types/index.ts
 */

// Individual tailored bullet
export const TailoredBulletSchema = z.object({
  original: z.string(),
  tailored: z.string(),
  actionVerb: z.string(),
  metric: z.string(),
  context: z.string(),
  outcome: z.string(),
});

// Interview fact extracted from user answers
export const InterviewFactSchema = z.object({
  questionId: z.string(),
  answer: z.string(),
  extractedFact: z.string(),
});

// Cover Letter schema
export const CoverLetterSchema = z.object({
  greeting: z.string(),
  paragraphs: z.array(z.string()).min(1).max(4),
  signOff: z.string(),
  fullText: z.string(),
});

// Interview Prep item schema (resume-grounded)
export const InterviewPrepItemSchema = z.object({
  question: z.string(),
  focusArea: z.string(),
  talkingPoints: z.array(z.string()).min(2).max(6),
});

// HR Application Email schema
export const ApplicationEmailSchema = z.object({
  subject: z.string(),
  body: z.string(),
});

// Main TailorOutput schema
export const TailorOutputSchema = z.object({
  tailoredBullets: z.array(TailoredBulletSchema),
  toneProfile: z.enum(['fresher', 'junior', 'senior']),
  interviewFacts: z.array(InterviewFactSchema).optional(),
  humanizedVersion: z.string(),
  applicationPack: ApplicationPackSchema.optional(),
  credits: z.number().int().nonnegative(),
  // New optional fields for Full Job Application Kit (backward compatible)
  coverLetter: CoverLetterSchema.optional(),
  interviewPrep: z.array(InterviewPrepItemSchema).min(5).max(6).optional(),
  applicationEmail: ApplicationEmailSchema.optional(),
});

export type TailorOutput = z.infer<typeof TailorOutputSchema>;
export type TailoredBullet = z.infer<typeof TailoredBulletSchema>;
export type InterviewFact = z.infer<typeof InterviewFactSchema>;
export type CoverLetter = z.infer<typeof CoverLetterSchema>;
export type InterviewPrepItem = z.infer<typeof InterviewPrepItemSchema>;
export type ApplicationEmail = z.infer<typeof ApplicationEmailSchema>;

/**
 * JSON Schema for TailorOutput (pre-generated for strict mode)
 * This is the JSON Schema that matches TailorOutputSchema exactly
 * Used for OpenAI-compatible APIs with strict: true
 */
export const TAILOR_OUTPUT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    tailoredBullets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          tailored: { type: 'string' },
          actionVerb: { type: 'string' },
          metric: { type: 'string' },
          context: { type: 'string' },
          outcome: { type: 'string' },
        },
        required: ['original', 'tailored', 'actionVerb', 'metric', 'context', 'outcome'],
        additionalProperties: false,
      },
    },
    toneProfile: {
      type: 'string',
      enum: ['fresher', 'junior', 'senior'],
    },
    interviewFacts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          questionId: { type: 'string' },
          answer: { type: 'string' },
          extractedFact: { type: 'string' },
        },
        required: ['questionId', 'answer', 'extractedFact'],
        additionalProperties: false,
      },
    },
    humanizedVersion: { type: 'string' },
    applicationPack: {
      type: 'object',
      properties: {
        tailoredResumeMarkdown: { type: 'string' },
        linkedInSync: {
          type: 'object',
          properties: {
            headline: { type: 'string', maxLength: 220 },
            about: { type: 'string', maxLength: 2600 },
          },
          required: ['headline', 'about'],
          additionalProperties: false,
        },
        coldDM: {
          type: 'object',
          properties: {
            subject: { type: 'string', maxLength: 100 },
            body: { type: 'string', maxLength: 500 },
            cta: { type: 'string', maxLength: 50 },
          },
          required: ['subject', 'body', 'cta'],
          additionalProperties: false,
        },
        interviewQA: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
            required: ['question', 'answer'],
            additionalProperties: false,
          },
          minItems: 5,
          maxItems: 5,
        },
      },
      required: ['tailoredResumeMarkdown', 'linkedInSync', 'coldDM', 'interviewQA'],
      additionalProperties: false,
    },
    credits: { type: 'integer', minimum: 0 },
    // New optional fields for Full Job Application Kit (backward compatible)
    coverLetter: {
      type: 'object',
      properties: {
        greeting: { type: 'string' },
        paragraphs: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 4,
        },
        signOff: { type: 'string' },
        fullText: { type: 'string' },
      },
      required: ['greeting', 'paragraphs', 'signOff', 'fullText'],
      additionalProperties: false,
    },
    interviewPrep: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          focusArea: { type: 'string' },
          talkingPoints: {
            type: 'array',
            items: { type: 'string' },
            minItems: 2,
            maxItems: 6,
          },
        },
        required: ['question', 'focusArea', 'talkingPoints'],
        additionalProperties: false,
      },
      minItems: 5,
      maxItems: 6,
    },
    applicationEmail: {
      type: 'object',
      properties: {
        subject: { type: 'string' },
        body: { type: 'string' },
      },
      required: ['subject', 'body'],
      additionalProperties: false,
    },
  },
  required: ['tailoredBullets', 'toneProfile', 'humanizedVersion', 'credits'],
  additionalProperties: false,
} as const;

/**
 * Get JSON Schema for specific AI provider format with strict: true
 */
export function getProviderSchema(provider: 'workers-ai' | 'openai' | 'anthropic'): object {
  const baseSchema = TAILOR_OUTPUT_JSON_SCHEMA;
  
  switch (provider) {
    case 'workers-ai':
      return {
        type: 'json_schema',
        json_schema: {
          name: 'tailor_output',
          schema: baseSchema,
          strict: true,
        },
      };
    case 'openai':
      return {
        type: 'json_schema',
        strict: true,
        schema: baseSchema,
      };
    case 'anthropic':
      return {
        json_schema: baseSchema,
      };
    default:
      return baseSchema;
  }
}