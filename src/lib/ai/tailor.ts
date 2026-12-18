import { callAIProvider, parseAIResponse, type AIResponseFormat } from './client.js';
import { TailorOutputSchema, getProviderSchema } from './tailorSchema.js';
import { 
  buildTailorPrompt, 
  buildInterviewPrompt, 
  buildFactExtractionPrompt,
  buildPackPrompt,
  type ToneProfile 
} from './promptTemplates.js';
import { humanizeText } from '../algorithms/slopRules.js';
import type { TailorOutput, TailoredBullet, InterviewFact, ApplicationPack } from './tailorSchema.js';
import type { InterviewQuestions } from './interviewerSchema.js';

/**
 * Compute bullet-level diffs using jsdiff
 */
export interface BulletDiff {
  original: string;
  tailored: string;
  changes: Array<{ type: 'added' | 'removed' | 'unchanged'; value: string }>;
}

async function getDiffModule(): Promise<{ diffWords: any; applyPatch: any }> {
  const diff = await import('diff');
  return { diffWords: diff.diffWords, applyPatch: diff.applyPatch };
}

export async function computeBulletDiffs(
  originalBullets: string[],
  tailoredBullets: TailoredBullet[]
): Promise<BulletDiff[]> {
  const { diffWords } = await getDiffModule();
  
  const diffs: BulletDiff[] = [];
  
  for (let i = 0; i < Math.max(originalBullets.length, tailoredBullets.length); i++) {
    const original = originalBullets[i] || '';
    const tailored = tailoredBullets[i]?.tailored || '';
    
    const diff = diffWords(original, tailored);
    const changes = diff.map((part: { added?: boolean; removed?: boolean; value: string }) => ({
      type: part.added ? 'added' : part.removed ? 'removed' : 'unchanged',
      value: part.value,
    }));
    
    diffs.push({
      original,
      tailored,
      changes,
    });
  }
  
  return diffs;
}

/**
 * Server-side tailor orchestration pipeline
 * Multi-turn: interviewer → fact extraction → tailor → humanize → diff → pack
 */
export interface OrchestrateTailorInput {
  resume: string;
  jd: string;
  tone: ToneProfile;
  facts?: InterviewFact[];
  turnstileToken?: string; // For initial call
}

export interface OrchestrateTailorOutput {
  tailoredBullets: TailoredBullet[];
  toneProfile: ToneProfile;
  interviewFacts?: InterviewFact[];
  humanizedVersion: string;
  applicationPack?: ApplicationPack;
  credits: number;
  diffs?: BulletDiff[];
  interviewQuestions?: InterviewQuestions['questions'];
  stage: 'interview' | 'diff' | 'pack' | 'complete';
}

export async function orchestrateTailor(
  env: any,
  input: OrchestrateTailorInput,
  tokenHash: string
): Promise<OrchestrateTailorOutput> {
  const { resume, jd, tone, facts } = input;
  const responseFormat = getProviderSchema('openai');
  
  // STAGE 1: Interviewer (if no facts provided)
  if (!facts || facts.length === 0) {
    const interviewPrompt = buildInterviewPrompt(resume, jd);
    const interviewResponse = await callAIProvider(env, {
      messages: [{ role: 'user', content: interviewPrompt }],
      response_format: responseFormat as AIResponseFormat,
      temperature: 0.1,
      max_tokens: 2000,
    });
    
    const { InterviewQuestionsSchema } = await import('./interviewerSchema.js');
    const interviewOutput = await parseAIResponse(interviewResponse, InterviewQuestionsSchema);
    
    return {
      tailoredBullets: [],
      toneProfile: tone,
      interviewFacts: undefined,
      humanizedVersion: '',
      credits: 0,
      interviewQuestions: interviewOutput.questions,
      stage: 'interview',
    };
  }
  
  // STAGE 2: Fact Extraction (if facts provided but need extraction)
  const hasExtractedFacts = facts.some(f => f.extractedFact);
  if (!hasExtractedFacts) {
    const answers = facts.map(f => ({ questionId: f.questionId, answer: f.answer }));
    const factPrompt = buildFactExtractionPrompt(answers);
    const factResponse = await callAIProvider(env, {
      messages: [{ role: 'user', content: factPrompt }],
      response_format: responseFormat as AIResponseFormat,
      temperature: 0.1,
      max_tokens: 2000,
    });
    
    const { InterviewFactsSchema } = await import('./interviewerSchema.js');
    const factOutput = await parseAIResponse(factResponse, InterviewFactsSchema);
    
    // Map extracted facts back to the input format
    const extractedFacts: InterviewFact[] = factOutput.extractedFacts.map(f => ({
      questionId: f.questionId,
      answer: facts.find(orig => orig.questionId === f.questionId)?.answer || '',
      extractedFact: f.fact,
    }));
    
    return {
      tailoredBullets: [],
      toneProfile: tone,
      interviewFacts: extractedFacts,
      humanizedVersion: '',
      credits: 0,
      stage: 'interview',
    };
  }
  
  // STAGE 3: Main Tailoring with extracted facts
  const extractedFacts = facts.filter(f => f.extractedFact).map(f => ({
    questionId: f.questionId,
    fact: f.extractedFact!,
  }));
  
  const tailorPrompt = buildTailorPrompt(resume, jd, tone, extractedFacts);
  const tailorResponse = await callAIProvider(env, {
    messages: [{ role: 'user', content: tailorPrompt }],
    response_format: responseFormat as AIResponseFormat,
    temperature: 0.1,
    max_tokens: 3000,
  });
  
  const aiOutput = await parseAIResponse(tailorResponse, TailorOutputSchema);
  
  // STAGE 4: Humanize
  const humanized = humanizeText(aiOutput.humanizedVersion);
  
  // STAGE 5: Compute diffs
  const originalBullets = aiOutput.tailoredBullets.map(b => b.original);
  const tailoredBulletsForDiff = aiOutput.tailoredBullets;
  const diffs = await computeBulletDiffs(originalBullets, tailoredBulletsForDiff);
  
  // STAGE 6: Build Application Pack (if all bullets accepted)
  // For now, return the full output with diffs for the client to handle Accept/Reject
  const output: OrchestrateTailorOutput = {
    tailoredBullets: aiOutput.tailoredBullets,
    toneProfile: aiOutput.toneProfile,
    interviewFacts: aiOutput.interviewFacts,
    humanizedVersion: humanized,
    applicationPack: aiOutput.applicationPack,
    credits: 0, // Will be set by caller after credit deduction
    diffs,
    stage: 'diff',
  };
  
  return output;
}

/**
 * Build final application pack after user accepts/rejects bullets
 */
export async function buildApplicationPack(
  env: any,
  resume: string,
  jd: string,
  tone: ToneProfile,
  acceptedBullets: TailoredBullet[],
  interviewFacts: InterviewFact[] | undefined
): Promise<ApplicationPack> {
  const responseFormat = getProviderSchema('openai');
  const packPrompt = buildPackPrompt(acceptedBullets, tone, interviewFacts, resume, jd);
  
  const packResponse = await callAIProvider(env, {
    messages: [{ role: 'user', content: packPrompt }],
    response_format: responseFormat as AIResponseFormat,
    temperature: 0.1,
    max_tokens: 4000,
  });
  
  const { ApplicationPackSchema } = await import('./packSchema.js');
  const packOutput = await parseAIResponse(packResponse, ApplicationPackSchema);
  
  return packOutput;
}