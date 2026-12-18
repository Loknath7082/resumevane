import { z } from 'zod';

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

// Application pack artifacts
export const LinkedInSyncSchema = z.object({
  headline: z.string().max(220),
  about: z.string().max(2600),
});

export const ColdDMSchema = z.object({
  subject: z.string().max(100),
  body: z.string().max(500),
  cta: z.string().max(50),
});

export const InterviewQASchema = z.object({
  question: z.string(),
  answer: z.string(),
});

export const ApplicationPackSchema = z.object({
  tailoredResumeMarkdown: z.string(),
  linkedInSync: LinkedInSyncSchema,
  coldDM: ColdDMSchema,
  interviewQA: z.array(InterviewQASchema).length(5),
});

// Main TailorOutput schema
export const TailorOutputSchema = z.object({
  tailoredBullets: z.array(TailoredBulletSchema),
  toneProfile: z.enum(['fresher', 'junior', 'senior']),
  interviewFacts: z.array(InterviewFactSchema).optional(),
  humanizedVersion: z.string(),
  applicationPack: ApplicationPackSchema.optional(),
  credits: z.number().int().nonnegative(),
});

export type TailorOutput = z.infer<typeof TailorOutputSchema>;
export type TailoredBullet = z.infer<typeof TailoredBulletSchema>;
export type InterviewFact = z.infer<typeof InterviewFactSchema>;
export type ApplicationPack = z.infer<typeof ApplicationPackSchema>;
export type LinkedInSync = z.infer<typeof LinkedInSyncSchema>;
export type ColdDM = z.infer<typeof ColdDMSchema>;
export type InterviewQA = z.infer<typeof InterviewQASchema>;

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