---
phase: 02-paid-mode-launch-weeks-5-8
plan: 08a
type: execute
wave: 5
depends_on: ["02-07"]
files_modified:
  - src/lib/ai/tailorSchema.ts
  - src/lib/ai/interviewerSchema.ts
  - src/lib/ai/packSchema.ts
  - CHANGELOG.md
autonomous: true
requirements:
  - REQ-PAID-009
  - REQ-PAID-010
  - REQ-PAID-011
  - REQ-PAID-012
  - REQ-ENG-001
must_haves:
  truths:
    - "AI tailoring output is strictly structured (no parsing errors)"
    - "Interviewer generates 2-3 factual questions targeting resume gaps"
    - "Application pack contains 4 artifacts: resume, LinkedIn sync, cold DM, 5 interview Q&A"
  artifacts:
    - path: "src/lib/ai/tailorSchema.ts"
      provides: "Zod schema for tailored bullets, tone, interview facts, humanized version, application pack"
      exports: ["TailorOutputSchema", "toJSONSchema"]
    - path: "src/lib/ai/interviewerSchema.ts"
      provides: "Zod schema for interviewer questions and answer fact extraction"
      exports: ["InterviewQuestionsSchema", "InterviewAnswersSchema", "InterviewFactsSchema"]
    - path: "src/lib/ai/packSchema.ts"
      provides: "Zod schema for 4 pack artifacts"
      exports: ["ApplicationPackSchema"]
  key_links:
    - from: "src/lib/ai/tailorSchema.ts"
      to: "src/lib/ai/packSchema.ts"
      via: "TailorOutputSchema includes optional applicationPack field"
      pattern: "applicationPack"
    - from: "src/lib/ai/promptTemplates.ts"
      to: "src/lib/ai/tailorSchema.ts"
      via: "prompts reference schema field names for XML delimiters"
      pattern: "<resume>|<jd>|<tone>|<facts>"
---

<objective>
Create all AI schemas (TailorOutput, Interviewer, Application Pack) with strict JSON Schema output for AI providers.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Patterns 6, 7, 10)

# Dependencies:
@src/lib/ai/tailorSchema.ts (from Plan 02-07 — extend with InterviewFacts, ApplicationPack)
@src/types/index.ts (TailorResponse, Interview schemas)
</context>

<tasks>

<task type="auto">
  <name>Task 1: Extend tailorSchema with InterviewFacts and ApplicationPack</name>
  <files>
    src/lib/ai/tailorSchema.ts
  </files>
  <read_first>
    src/lib/ai/tailorSchema.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 6, lines 637-674; Pattern 10, lines 897-930)
    src/types/index.ts
  </read_first>
  <action>
    Extend src/lib/ai/tailorSchema.ts (created in Plan 02-07) with:

    1. InterviewFactsSchema: array of { questionId, answer, extractedFact }
    2. ApplicationPackSchema (also exported separately):
       - tailoredResumeMarkdown: string
       - linkedInSync: { headline: string (max 220), about: string (max 2600) }
       - coldDM: { subject: string (max 100), body: string (max 500), cta: string (max 50) }
       - interviewQA: array of 5 { question, answer } (STAR format)

    3. Update TailorOutputSchema to include optional interviewFacts and applicationPack fields
    4. Ensure toJSONSchema handles nested schemas correctly

    Follow 02-RESEARCH.md Patterns 6 & 10. Schemas must match TailorResponse interface exactly.
  </action>
  <verify>
    <automated>grep -n "InterviewFactsSchema" src/lib/ai/tailorSchema.ts && grep -n "ApplicationPackSchema" src/lib/ai/tailorSchema.ts && grep -n "interviewFacts" src/lib/ai/tailorSchema.ts && grep -n "applicationPack" src/lib/ai/tailorSchema.ts && echo "Extended schemas present"</automated>
  </verify>
  <acceptance_criteria>
    - src/lib/ai/tailorSchema.ts has InterviewFactsSchema and ApplicationPackSchema
    - TailorOutputSchema includes optional interviewFacts and applicationPack
    - All schemas match TailorResponse interface from src/types/index.ts
    - toJSONSchema works with nested schemas
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    TailorOutputSchema extended with InterviewFacts and ApplicationPack for chained features
  </done>
</task>

<task type="auto">
  <name>Task 2: Create Interviewer schemas</name>
  <files>
    src/lib/ai/interviewerSchema.ts
  </files>
  <read_first>
    src/lib/ai/interviewerSchema.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 7, lines 737-755)
    src/types/index.ts
  </read_first>
  <action>
    Create src/lib/ai/interviewerSchema.ts with:

    1. InterviewQuestionsSchema: { questions: array of 3 { id, question, field: enum["metric","scope","tech_stack","outcome","timeline"], context } }
    2. InterviewAnswersSchema: { answers: array of { questionId, answer, extractedFact } }
    3. InterviewFactsSchema: { extractedFacts: array of { questionId, fact, confidence } }

    Export all three schemas. Field names must match promptTemplates expectations.
    Questions target specific resume gaps: metrics, scope, tech stack, outcomes, timelines.
  </action>
  <verify>
    <automated>grep -n "InterviewQuestionsSchema" src/lib/ai/interviewerSchema.ts && grep -n "InterviewAnswersSchema" src/lib/ai/interviewerSchema.ts && grep -n "InterviewFactsSchema" src/lib/ai/interviewerSchema.ts && echo "Interviewer schemas created"</automated>
  </verify>
  <acceptance_criteria>
    - src/lib/ai/interviewerSchema.ts exports InterviewQuestionsSchema, InterviewAnswersSchema, InterviewFactsSchema
    - InterviewQuestionsSchema has 3 questions with id, question, field (enum), context
    - InterviewAnswersSchema extracts extractedFact from each answer
    - Field enum: metric, scope, tech_stack, outcome, timeline
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Truth-Locked Interviewer schemas defined for question generation and fact extraction
  </done>
</task>

<task type="auto">
  <name>Task 3: Create Application Pack schema</name>
  <files>
    src/lib/ai/packSchema.ts
  </files>
  <read_first>
    src/lib/ai/packSchema.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 10, lines 897-930)
  </read_first>
  <action>
    Create src/lib/ai/packSchema.ts with ApplicationPackSchema (also in tailorSchema):

    1. ApplicationPackSchema with 4 artifacts:
       - tailoredResumeMarkdown: string (for client-side PDF/DOCX generation)
       - linkedInSync: { headline: string (max 220), about: string (max 2600) }
       - coldDM: { subject: string (max 100), body: string (max 500), cta: string (max 50) }
       - interviewQA: array of 5 { question, answer } (STAR format answers)

    2. Export ApplicationPackSchema

    Follow 02-RESEARCH.md Pattern 10 exactly. Character limits match LinkedIn/DM platform constraints.
  </action>
  <verify>
    <automated>grep -n "ApplicationPackSchema" src/lib/ai/packSchema.ts && grep -n "linkedInSync" src/lib/ai/packSchema.ts && grep -n "coldDM" src/lib/ai/packSchema.ts && grep -n "interviewQA" src/lib/ai/packSchema.ts && echo "Pack schema created"</automated>
  </verify>
  <acceptance_criteria>
    - src/lib/ai/packSchema.ts exports ApplicationPackSchema
    - 4 artifacts: tailoredResumeMarkdown, linkedInSync, coldDM, interviewQA (5 items)
    - Character limits enforced in schema (maxLength)
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Chained Application Pack schema with 4 artifacts and platform-specific limits
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Schema → AI Provider | JSON Schema sent to provider — strict: true enforces structure |
| Prompt Templates → AI Call | XML delimiters prevent injection — server-controlled |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-30 | Tampering | Schema mismatch causes parse errors | mitigate | toJSONSchema ensures Zod→JSON Schema fidelity; strict: true |
| T-02-31 | Tampering | Interviewer extracts false facts | mitigate | Fact extraction prompt requires verifiable facts only; confidence scoring |

</threat_model>

<verification>
- npm run check passes (TypeScript compiles)
- TailorOutputSchema matches TailorResponse interface from src/types/index.ts
- InterviewQuestionsSchema has 3 questions with id, question, field, context
- InterviewAnswersSchema extracts extractedFact from each answer
- ApplicationPackSchema has 4 artifacts: tailoredResumeMarkdown, linkedInSync, coldDM, interviewQA (5 Q&A)
</verification>

<success_criteria>
- src/lib/ai/tailorSchema.ts: TailorOutputSchema with all fields; toJSONSchema() for provider
- src/lib/ai/interviewerSchema.ts: InterviewQuestionsSchema (3 questions), InterviewAnswersSchema, InterviewFactsSchema
- src/lib/ai/packSchema.ts: ApplicationPackSchema with 4 artifacts per Pattern 10
- CHANGELOG.md updated
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-08a-SUMMARY.md when done
</output>