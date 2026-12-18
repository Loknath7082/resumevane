/**
 * Application Pack Schema
 * Defines the 4 artifacts generated for the Chained Application Pack
 */

import { z } from 'zod';

// LinkedIn Sync artifact
export const LinkedInSyncSchema = z.object({
  headline: z.string().max(220).describe('LinkedIn headline - max 220 characters'),
  about: z.string().max(2600).describe('LinkedIn about section - max 2600 characters'),
});

// Cold DM artifact
export const ColdDMSchema = z.object({
  subject: z.string().max(100).describe('Email/DM subject - max 100 characters'),
  body: z.string().max(500).describe('Email/DM body - max 500 characters'),
  cta: z.string().max(50).describe('Call to action - max 50 characters'),
});

// Interview Q&A artifact
export const InterviewQASchema = z.object({
  question: z.string(),
  answer: z.string(),
});

// Complete Application Pack
export const ApplicationPackSchema = z.object({
  tailoredResumeMarkdown: z.string().describe('Full tailored resume in Markdown'),
  linkedInSync: LinkedInSyncSchema,
  coldDM: ColdDMSchema,
  interviewQA: z.array(InterviewQASchema).length(5).describe('Exactly 5 Q&A pairs'),
});

// Type exports
export type LinkedInSync = z.infer<typeof LinkedInSyncSchema>;
export type ColdDM = z.infer<typeof ColdDMSchema>;
export type InterviewQA = z.infer<typeof InterviewQASchema>;
export type ApplicationPack = z.infer<typeof ApplicationPackSchema>;