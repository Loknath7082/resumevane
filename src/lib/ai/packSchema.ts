import { z } from 'zod';

/**
 * Application Pack Schema - 4 artifacts for chained AI tailoring
 * Single source of truth for the Application Pack artifacts used by both
 * tailorSchema and standalone pack generation.
 */

// LinkedIn Sync: headline (max 220) + about (max 2600)
export const LinkedInSyncSchema = z.object({
  headline: z.string().max(220),
  about: z.string().max(2600),
});

// Cold DM: subject (max 100) + body (max 500) + cta (max 50)
export const ColdDMSchema = z.object({
  subject: z.string().max(100),
  body: z.string().max(500),
  cta: z.string().max(50),
});

// Interview Q&A: 5 STAR format questions
export const InterviewQASchema = z.object({
  question: z.string(),
  answer: z.string(),
});

// Main Application Pack Schema
export const ApplicationPackSchema = z.object({
  tailoredResumeMarkdown: z.string(),
  linkedInSync: LinkedInSyncSchema,
  coldDM: ColdDMSchema,
  interviewQA: z.array(InterviewQASchema).length(5),
});

export type LinkedInSync = z.infer<typeof LinkedInSyncSchema>;
export type ColdDM = z.infer<typeof ColdDMSchema>;
export type InterviewQA = z.infer<typeof InterviewQASchema>;
export type ApplicationPack = z.infer<typeof ApplicationPackSchema>;