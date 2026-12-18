/**
 * AI Tailor Output Schema
 * Defines the structured output for the tailoring endpoint
 */

import { z } from 'zod';

// Tailored bullet schema
export const TailoredBulletSchema = z.object({
  original: z.string(),
  tailored: z.string(),
  actionVerb: z.string(),
  metric: z.string(),
  context: z.string(),
  outcome: z.string(),
});

// Interview fact schema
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

// Main tailor output schema
export const TailorOutputSchema = z.object({
  tailoredBullets: z.array(TailoredBulletSchema).min(1).max(10),
  toneProfile: z.enum(['fresher', 'junior', 'senior']),
  interviewFacts: z.array(InterviewFactSchema).optional(),
  humanizedVersion: z.string(),
  applicationPack: ApplicationPackSchema.optional(),
  credits: z.number().int().min(0),
});

// Convert Zod schema to JSON Schema for structured output
export function toJSONSchema(zodSchema: z.ZodTypeAny): object {
  // Use zod-to-json-schema approach
  // Check if it's a ZodObject
  if (zodSchema.constructor.name !== 'ZodObject') {
    return { type: 'object' };
  }
  
  const shape = (zodSchema as z.ZodObject<any>).shape;
  if (!shape) return { type: 'object' };
  
  const properties: Record<string, any> = {};
  const required: string[] = [];
  
  for (const [key, value] of Object.entries(shape)) {
    const zodType = value as z.ZodTypeAny;
    properties[key] = zodToJsonSchema(zodType);
    if (!zodType.isOptional()) {
      required.push(key);
    }
  }
  
  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  };
}

function zodToJsonSchema(zodType: z.ZodTypeAny): any {
  const typeName = zodType.constructor.name;
  
  switch (typeName) {
    case 'ZodString':
      return { type: 'string' };
    case 'ZodNumber':
      return { type: 'number' };
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodArray':
      return {
        type: 'array',
        items: zodToJsonSchema((zodType as z.ZodArray<any>).element),
      };
    case 'ZodObject':
      return toJSONSchema(zodType);
    case 'ZodEnum':
      return { type: 'string', enum: (zodType as z.ZodEnum<any>).options };
    case 'ZodOptional':
      return zodToJsonSchema((zodType as z.ZodOptional<any>).unwrap());
    case 'ZodNullable':
      return { ...zodToJsonSchema((zodType as z.ZodNullable<any>).unwrap()), nullable: true };
    default:
      return { type: 'object' };
  }
}

// Workers AI format
export function toWorkersAIFormat(zodSchema: z.ZodTypeAny, name: string = 'TailorOutput'): object {
  return {
    type: 'json_schema',
    json_schema: {
      name,
      schema: toJSONSchema(zodSchema),
      strict: true,
    },
  };
}

// OpenAI format
export function toOpenAIFormat(zodSchema: z.ZodTypeAny, name: string = 'TailorOutput'): object {
  return {
    type: 'json_schema',
    strict: true,
    schema: toJSONSchema(zodSchema),
  };
}