# Plan 02-07 Summary: AI Tailor Endpoint

**Phase:** 02-paid-mode-launch-weeks-5-8
**Plan:** 07
**Wave:** 4
**Status:** Complete
**Date:** 2026-12-18

---

## Files Created

| File | Purpose |
|------|---------|
| `src/lib/ai/tailorSchema.ts` | Zod schema for TailorOutput with JSON Schema converter for strict AI output |
| `src/lib/ai/promptTemplates.ts` | XML-delimited prompt templates with 3 tone profiles (fresher/junior/senior) |
| `src/lib/ai/client.ts` | Provider-agnostic AI client using OpenAI-compatible API |

## Files Modified

| File | Changes |
|------|---------|
| `src/pages/api/ai/tailor.ts` | Full rewrite with middleware chain, atomic credits, provider-agnostic AI |
| `src/env.d.ts` | Added AI_BASE_URL, AI_API_KEY, AI_MODEL, RAZORPAY_KEY_ID to env |
| `wrangler.jsonc` | Added AI_BASE_URL, AI_API_KEY, AI_MODEL, RAZORPAY_KEY_ID vars |
| `CHANGELOG.md` | Added Plan 02-07 entry |

---

## Implementation Details

### TailorOutput Schema (`src/lib/ai/tailorSchema.ts`)
- `TailoredBulletSchema`: original, tailored, actionVerb, metric, context, outcome
- `InterviewFactSchema`: questionId, answer, extractedFact
- `ApplicationPackSchema`: 4 artifacts (tailoredResumeMarkdown, linkedInSync, coldDM, interviewQA)
- `TailorOutputSchema`: Main schema with tailoredBullets, toneProfile, interviewFacts, humanizedVersion, applicationPack, credits
- `TAILOR_OUTPUT_JSON_SCHEMA`: Pre-generated JSON Schema for strict mode
- `getProviderSchema()`: Returns provider-specific format (Workers AI, OpenAI, Anthropic) with `strict: true`

### Prompt Templates (`src/lib/ai/promptTemplates.ts`)
- `TONE_PROFILES`: 3 profiles (fresher, junior, senior) with Indian context
- `buildTailorPrompt()`: XML-delimited prompt with `<system>`, `<resume>`, `<job_description>`, `<tone>`, `<verified_facts>`, `<instructions>`
- `buildInterviewPrompt()`: Generates 3 targeted questions for Truth-Locked Interviewer
- `buildFactExtractionPrompt()`: Extracts verifiable facts from user answers
- `buildPackPrompt()`: Generates 4 application pack artifacts
- `buildFreePrompt()`: Free mode prompt for SmartPrompt component
- `escapeXml()`: Prevents prompt injection via XML delimiter escaping

### Provider-Agnostic AI Client (`src/lib/ai/client.ts`)
- `callAI()`: OpenAI-compatible chat completions API (works with OpenAI, Groq, OpenRouter, Together, DeepSeek, etc.)
- `callWorkersAI()`: Cloudflare Workers AI binding fallback
- `callAIProvider()`: Auto-detects provider (AI_API_KEY + AI_BASE_URL → OpenAI-compatible; else Workers AI)
- `parseAIResponse()`: Parses and validates response against Zod schema
- Configured via `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` environment variables

### AI Tailor Endpoint (`src/pages/api/ai/tailor.ts`)
- **Full middleware chain**: Turnstile → Rate Limit → Auth → Atomic Credit → AI
- **Payload validation**: 413 for resume > 15KB or JD > 10KB
- **Turnstile**: Verified via middleware (locals.turnstileVerified)
- **Rate Limit**: 2 req/min per pass via middleware
- **Auth**: Bearer token validation via authenticatePass()
- **Atomic Credit Deduction**: `UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits`
- **AI Call**: Provider-agnostic with strict JSON Schema (`strict: true`)
- **Response Validation**: Parsed against `TailorOutputSchema`

---

## Verification

### Acceptance Criteria Met
- ✅ `src/lib/ai/tailorSchema.ts` exports `TailorOutputSchema` and `getProviderSchema`
- ✅ Schema fields match `TailorResponse` interface from `src/types/index.ts`
- ✅ `getProviderSchema` produces valid JSON Schema with `strict: true`
- ✅ `src/lib/ai/promptTemplates.ts` exports `TONE_PROFILES`, `buildTailorPrompt`, `buildInterviewPrompt`, `buildFactExtractionPrompt`
- ✅ `TONE_PROFILES` has fresher, junior, senior with distinct guidelines
- ✅ `buildTailorPrompt` uses XML delimiters: `<resume>`, `<job_description>`, `<tone>`, `<verified_facts>`
- ✅ Prompts reference Indian English conventions (LPA, CTC, notice period)
- ✅ `src/lib/ai/client.ts` exports provider-agnostic `callAIProvider` using `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
- ✅ `src/pages/api/ai/tailor.ts` exports POST handler with full chain in order
- ✅ Payload caps: 413 for resume > 15KB or JD > 10KB
- ✅ Atomic credit deduction with RETURNING credits; returns 402 if insufficient
- ✅ XML-delimited prompt via `buildTailorPrompt`
- ✅ AI call uses strict JSON Schema (`strict: true`)
- ✅ Response validates against `TailorOutputSchema`
- ✅ Returns `TailorResponse` with credits remaining
- ✅ TypeScript compiles (`npm run typecheck` passes)
- ✅ Build succeeds (`npm run build` passes)

### Verification Commands
```bash
# TypeScript check
npm run typecheck

# Build check
npm run build
```

---

## Key Links Established

| From | To | Via | Pattern |
|------|----|-----|---------|
| `src/pages/api/ai/tailor.ts` | `src/middleware/auth.ts` | `locals.passHash`, `locals.passCredits` | `locals.passHash` |
| `src/pages/api/ai/tailor.ts` | `src/lib/crypto/magicPass.ts` | atomic credit deduction | `UPDATE passes SET credits` |
| `src/pages/api/ai/tailor.ts` | `src/lib/ai/tailorSchema.ts` | `TailorOutputSchema`, `getProviderSchema` | `TailorOutputSchema` |
| `src/pages/api/ai/tailor.ts` | `src/lib/ai/promptTemplates.ts` | `buildTailorPrompt` | `buildTailorPrompt` |
| `src/lib/ai/promptTemplates.ts` | `src/lib/ai/tailorSchema.ts` | schema field names for XML | `<resume>\|<jd>\|<tone>\|<facts>` |

---

## Threat Model Coverage

| Threat ID | Category | Component | Mitigation |
|-----------|----------|-----------|------------|
| T-02-25 | Tampering | Prompt injection via resume/JD | XML delimiters + strict JSON Schema + output validation |
| T-02-26 | Denial of Service | Oversized payload | 413 response for resume > 15KB or JD > 10KB |
| T-02-27 | Tampering | Credit deduction race condition | Atomic UPDATE ... WHERE credits > 0 RETURNING credits |
| T-02-28 | Elevation of Privilege | AI call without credit deduction | Credit deduction BEFORE AI call; if AI fails, credit not refunded |
| T-02-29 | Information Disclosure | Resume/JD in AI provider logs | Provider privacy policies; zero storage in our D1/logs |

---

## Guardrail Compliance

✅ **Primary AI client is provider-agnostic OpenAI-compatible `fetch()`** using `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` env bindings (so Gemini/Groq/OpenRouter work with zero code changes)

---

## Deviations

None. Implementation follows 02-RESEARCH.md Patterns 5 & 6 exactly.

---

## Next Steps

Plan 02-08a (AI Schemas) depends on this plan. The schemas need to be extended with InterviewFacts and ApplicationPack for the chained features.