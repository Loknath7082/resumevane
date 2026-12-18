---
phase: 02-paid-mode-launch-weeks-5-8
plan: 08b
type: execute
wave: 5
depends_on: ["02-08a"]
files_modified:
  - src/lib/ai/promptTemplates.ts
  - src/lib/algorithms/slopRules.ts
  - CHANGELOG.md
autonomous: true
requirements:
  - REQ-PAID-009
  - REQ-PAID-010
  - REQ-PAID-011
  - REQ-PAID-012
  - REQ-PAID-013
  - REQ-ENG-001
must_haves:
  truths:
    - "AI tailoring uses XML-delimited prompts that prevent prompt injection"
    - "Three tone profiles (Fresher/Junior/Senior) produce distinct output styles"
    - "Interviewer generates 2-3 factual questions; fact extraction returns verifiable facts"
    - "Zero-Jargon Humanizer strips buzzwords, em-dashes, reveal bridges, staged openers, forced triads, inflated verbs"
  artifacts:
    - path: "src/lib/ai/promptTemplates.ts"
      provides: "buildTailorPrompt, buildInterviewPrompt, buildFactExtractionPrompt, TONE_PROFILES"
      exports: ["buildTailorPrompt", "buildInterviewPrompt", "buildFactExtractionPrompt", "TONE_PROFILES"]
    - path: "src/lib/algorithms/slopRules.ts"
      provides: "humanizeText() function reusing 7-signal engine for Zero-Jargon Humanizer"
      exports: ["humanizeText", "detectSlop"]
  key_links:
    - from: "src/lib/ai/promptTemplates.ts"
      to: "src/lib/ai/tailorSchema.ts"
      via: "prompts reference schema field names for XML delimiters"
      pattern: "<resume>|<jd>|<tone>|<facts>"
    - from: "src/lib/algorithms/slopRules.ts"
      to: "src/lib/ai/promptTemplates.ts"
      via: "humanizeText used in post-processing pipeline"
      pattern: "humanizeText"
</threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Prompt Templates → AI Call | XML delimiters prevent injection — server-controlled |
| Humanizer → Output | Post-processes AI output — no external input |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-30 | Tampering | Schema mismatch causes parse errors | mitigate | toJSONSchema ensures Zod→JSON Schema fidelity; strict: true |
| T-02-31 | Tampering | Interviewer extracts false facts | mitigate | Fact extraction prompt requires verifiable facts only; confidence scoring |

</threat_model>

<objective>
Create complete prompt templates with tone profiles and Zero-Jargon Humanizer reusing Phase 1's 7-signal slopRules engine.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Patterns 6, 7, 8)

# Dependencies:
@src/lib/ai/tailorSchema.ts (from Plan 02-08a)
@src/lib/ai/interviewerSchema.ts (from Plan 02-08a)
@src/lib/ai/packSchema.ts (from Plan 02-08a)
@src/lib/algorithms/slopRules.ts (Phase 1 — extend with humanizeText)
</context>

<tasks>

<task type="auto">
  <name>Task 1: Extend promptTemplates with Interviewer and Fact Extraction prompts</name>
  <files>
    src/lib/ai/promptTemplates.ts
  </files>
  <read_first>
    src/lib/ai/promptTemplates.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 7, lines 757-809)
  </read_first>
  <action>
    Extend src/lib/ai/promptTemplates.ts (from Plan 02-07) with:

    1. buildInterviewPrompt(resume, jd) — generates 3 targeted questions:
       - <system>Analyze resume, identify 3 gaps needing factual evidence. Ask for metrics, scope, tech stack, outcomes.</system>
       - <resume>${resume}</resume>
       - <job_description>${jd}</job_description>
       - Returns InterviewQuestionsSchema

    2. buildFactExtractionPrompt(answers) — extracts verifiable facts:
       - <system>Extract verifiable facts from user answers. Return only independently verifiable facts.</system>
       - <answers>${answers.map(a => `${a.questionId}: ${a.answer}`).join('\n')}</answers>
       - Returns InterviewFactsSchema with confidence scores

    Follow 02-RESEARCH.md Pattern 7 (lines 757-809). XML delimiters throughout.
  </action>
  <verify>
    <automated>grep -n "buildInterviewPrompt" src/lib/ai/promptTemplates.ts && grep -n "buildFactExtractionPrompt" src/lib/ai/promptTemplates.ts && grep -n "<system>" src/lib/ai/promptTemplates.ts && echo "Interviewer prompts created"</automated>
  </verify>
  <acceptance_criteria>
    - src/lib/ai/promptTemplates.ts exports buildInterviewPrompt and buildFactExtractionPrompt
    - Both use XML delimiters (<system>, <resume>, <job_description>, <answers>)
    - buildInterviewPrompt targets metric/scope/tech_stack/outcome/timeline gaps
    - buildFactExtractionPrompt returns confidence-scored facts
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Interviewer and fact extraction prompts with XML delimiters added
  </done>
</task>

<task type="auto">
  <name>Task 2: Implement Zero-Jargon Humanizer (reuse 7-signal engine)</name>
  <files>
    src/lib/algorithms/slopRules.ts
  </files>
  <read_first>
    src/lib/algorithms/slopRules.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 8, lines 811-853)
    .planning/phases/01-foundation-free-mode-core/01-RESEARCH.md (Pattern 4, lines 356-413)
  </read_first>
  <action>
    Extend src/lib/algorithms/slopRules.ts (from Phase 1) with humanizeText() function:

    1. Reuse Phase 1 detectSlop() and 7-signal constants (BUZZWORDS, REVEAL_BRIDGES, STAGED_OPENERS, FORCED_TRIADS, INFLATED_VERBS)
    2. humanizeText(text: string): string applies transformations:
       - Replace em-dashes (—) with commas
       - Remove buzzwords (spearheaded, leveraged, synergized, etc.)
       - Fix reveal bridges: "not just X but Y" → "X and Y"
       - Remove staged openers: "in today's fast-paced world" → ""
       - Break forced triads: "A, B, and C" → "A. B. C."
       - Deflate inflated verbs: "single-handedly" → "led", "revolutionized" → "led"
       - Fix sentence structure: split long sentences, active voice

    3. Export humanizeText and re-export detectSlop

    Follow 02-RESEARCH.md Pattern 8 (lines 817-851) and Phase 1 Pattern 4 exactly.
    Zero-Jargon Humanizer runs AFTER AI tailoring, BEFORE side-by-side diff.
  </action>
  <verify>
    <automated>grep -n "humanizeText" src/lib/algorithms/slopRules.ts && grep -n "em-dash\|buzzword\|reveal-bridge\|staged-opener\|forced-triad\|inflated-verb" src/lib/algorithms/slopRules.ts && echo "Humanizer with 7 signals implemented"</automated>
  </verify>
  <acceptance_criteria>
    - src/lib/algorithms/slopRules.ts exports humanizeText and detectSlop
    - humanizeText handles all 7 slop signals with transformations
    - Reuses Phase 1 constants and patterns
    - Output passes detectSlop with zero flags
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    Zero-Jargon Humanizer implemented reusing Phase 1 7-signal rule engine
  </done>
</task>

</tasks>

<verification>
- npm run check passes (TypeScript compiles)
- TONE_PROFILES object has fresher, junior, senior with distinct guidelines
- buildInterviewPrompt generates 3 questions with id, question, field (enum), context
- buildFactExtractionPrompt returns InterviewFactsSchema with confidence scores
- humanizeText() function exists and handles all 7 slop signals
- detectSlop() re-exported from Phase 1 (or reimplemented identically)
</verification>

<success_criteria>
- src/lib/ai/promptTemplates.ts: buildTailorPrompt (XML delimiters), buildInterviewPrompt, buildFactExtractionPrompt, TONE_PROFILES (3)
- src/lib/algorithms/slopRules.ts: humanizeText() implementing all 7 signal transformations per Pattern 8
- CHANGELOG.md updated
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-08b-SUMMARY.md when done
</output>