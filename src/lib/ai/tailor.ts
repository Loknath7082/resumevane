import { callAIProvider, parseAIResponse, type AIEnv } from './client';
import { buildInterviewPrompt, buildTailorPrompt, type ToneProfile } from './promptTemplates';
import { InterviewQuestionsSchema } from './interviewerSchema';
import { TAILOR_OUTPUT_JSON_SCHEMA, TailorOutputSchema, type TailoredBullet } from './tailorSchema';
import { line, UnsupportedRewrite, verifyBullets } from './factCheck';
import { computeBulletDiffs } from '../algorithms/diff';

export interface OrchestrateTailorInput {
  resume: string;
  jd: string;
  tone: ToneProfile;
  facts?: { questionId: string; fact: string }[];
  acceptedBullets?: TailoredBullet[];
  generateKit?: boolean;
}

function objectSchema(properties: Record<string, unknown>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

const string = { type: 'string' };
const questions = { type: 'array', minItems: 2, maxItems: 3, items: objectSchema({
  id: string, question: string, context: string,
  field: { type: 'string', enum: ['metric', 'scope', 'tech_stack', 'outcome', 'timeline'] },
}) };

export async function orchestrateTailor(env: AIEnv, input: OrchestrateTailorInput) {
  const { resume, jd, tone, facts, generateKit, acceptedBullets } = input;
  const request = (prompt: string, properties: Record<string, unknown>) => callAIProvider(env, {
    messages: [{ role: 'user', content: prompt }],
    response_format: { type: 'json_schema', json_schema: {
      name: 'tailor', strict: true, schema: objectSchema(properties),
    } },
    max_tokens: generateKit ? 6000 : 3000,
  });
  if (!facts && !generateKit) {
    const response = await request(buildInterviewPrompt(resume, jd), { questions });
    const interview = await parseAIResponse(response, InterviewQuestionsSchema);
    return { stage: 'interview', interviewQuestions: interview.questions };
  }

  const evidence = facts?.map(f => f.fact) ?? [];
  const { tailoredBullets, toneProfile, humanizedVersion, credits, coverLetter, interviewPrep, applicationEmail } =
    TAILOR_OUTPUT_JSON_SCHEMA.properties;
  const fields = { tailoredBullets, toneProfile, humanizedVersion, credits };
  const accepted = generateKit ? acceptedBullets : undefined;
  if (accepted) verifyBullets(resume, evidence, accepted);
  const prompt = buildTailorPrompt(resume, jd, tone, facts, undefined, accepted);
  const response = await request(prompt, generateKit ? { ...fields, coverLetter, interviewPrep, applicationEmail } : fields);
  const output = await parseAIResponse(response, TailorOutputSchema);
  if (!generateKit) {
    const bullets = output.tailoredBullets;
    if (!bullets.length) throw new UnsupportedRewrite('No supported bullets');
    verifyBullets(resume, evidence, bullets);
    const diffs = bullets.map(({ original, tailored }) => ({
      original, tailored, changes: computeBulletDiffs(original, tailored).map(part => ({
        type: part.added ? 'added' : part.removed ? 'removed' : 'unchanged', value: part.value,
      })),
    }));
    return { stage: 'diff', tailoredBullets: bullets, diffs };
  }
  if (!accepted || !output.coverLetter || !output.interviewPrep || !output.applicationEmail) {
    throw new Error('Incomplete application kit');
  }
  // Never let a second generation reverse a rejection or overwrite the user's edits.
  const pending = [...accepted];
  const fullResume = resume.split('\n').map(source => {
    const index = pending.findIndex(b => line(b.original) === line(source));
    if (index < 0) return source;
    const prefix = source.match(/^\s*(?:(?:[-*•▪–]|\d+[.)])\s+)?/)?.[0] ?? '';
    return prefix + pending.splice(index, 1)[0]!.tailored.replace(/^(?:[-*•▪–]|\d+[.)])\s+/, '');
  }).join('\n');
  if (pending.length) throw new UnsupportedRewrite('Duplicate choices');
  return { stage: 'complete', tailoredBullets: accepted, humanizedVersion: fullResume,
    coverLetter: output.coverLetter, interviewPrep: output.interviewPrep, applicationEmail: output.applicationEmail };
}
