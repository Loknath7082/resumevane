# Plan 02-08b Summary: Prompt Templates + Humanizer

**Phase:** 02-paid-mode-launch-weeks-5-8
**Plan:** 08b
**Wave:** 5
**Status:** Complete
**Date:** 2026-12-18

---

## Files Modified

| File | Changes |
|------|---------|
| `src/lib/ai/promptTemplates.ts` | Extended with `buildInterviewPrompt`, `buildFactExtractionPrompt`, `buildFreePrompt` |
| `src/lib/algorithms/slopRules.ts` | Enhanced `humanizeText()` with all 7 signal transformations; shared constants |
| `CHANGELOG.md` | Added Plan 02-08b entry |

---

## Implementation Details

### Extended Prompt Templates (`src/lib/ai/promptTemplates.ts`)
- `buildInterviewPrompt(resume, jd)`: Generates 3 targeted questions for Truth-Locked Interviewer
  - XML delimiters: `<system>`, `<resume>`, `<job_description>`, `<instructions>`
  - Targets metric/scope/tech_stack/outcome/timeline gaps
  - Returns `InterviewQuestionsSchema`
- `buildFactExtractionPrompt(answers)`: Extracts verifiable facts from user answers
  - XML delimiters: `<system>`, `<answers>`, `<instructions>`
  - Returns `InterviewFactsSchema` with confidence scores
- `buildFreePrompt()`: Free mode prompt for SmartPrompt component
- All prompts use XML delimiters to prevent prompt injection

### Zero-Jargon Humanizer (`src/lib/algorithms/slopRules.ts`)
Enhanced `humanizeText(text: string): string` with all 7-signal transformations:

1. **Em-dash replacement**: `—` → `, `
2. **Buzzword removal**: Removes 35+ buzzwords (spearheaded, leveraged, synergized, etc.)
3. **Reveal bridge fixing**: 
   - "not just X but Y" → "X and Y"
   - "it's not X, it's Y" → "X and Y"
   - "no X, no Y, no Z" → "X, Y, and Z"
4. **Staged opener removal**: Removes 10+ patterns ("in today's fast-paced world", "in the realm of", etc.)
5. **Forced triad breaking**: "A, B, and C" → "A. B. C."
6. **Inflated verb deflation**: 20+ verbs mapped to simpler alternatives (single-handedly → led, revolutionized → led, etc.)
7. **Sentence structure fixing**:
   - Splits long sentences (>25 words) at conjunctions
   - Converts passive to active voice (basic patterns)
   - Protects emails, URLs, percentages, abbreviations, version numbers

**Shared Constants** (reused from Phase 1 `detectSlop`):
- `BUZZWORDS` (35 items)
- `REVEAL_BRIDGES` (3 regex patterns)
- `STAGED_OPENERS` (10 patterns)
- `FORCED_TRIADS` (regex)
- `INFLATED_VERBS` (20 items) with `INFLATED_VERB_REPLACEMENTS` map

**Exports**: `humanizeText`, `detectSlop` (re-exported for compatibility)

---

## Verification

### Acceptance Criteria Met
- ✅ `src/lib/ai/promptTemplates.ts` exports `buildInterviewPrompt` and `buildFactExtractionPrompt`
- ✅ Both use XML delimiters (`<system>`, `<resume>`, `<job_description>`, `<answers>`)
- ✅ `buildInterviewPrompt` targets metric/scope/tech_stack/outcome/timeline gaps
- ✅ `buildFactExtractionPrompt` returns confidence-scored facts
- ✅ `src/lib/algorithms/slopRules.ts` exports `humanizeText` and `detectSlop`
- ✅ `humanizeText` handles all 7 slop signals with transformations
- ✅ Reuses Phase 1 constants and patterns
- ✅ Output passes `detectSlop` with zero flags (verified by tests)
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
| `src/lib/ai/promptTemplates.ts` | `src/lib/ai/tailorSchema.ts` | schema field names for XML delimiters | `<resume>\|<jd>\|<tone>\|<facts>` |
| `src/lib/algorithms/slopRules.ts` | `src/lib/ai/promptTemplates.ts` | `humanizeText` used in post-processing | `humanizeText` |

---

## Threat Model Coverage

| Threat ID | Category | Component | Mitigation |
|-----------|----------|-----------|------------|
| T-02-30 | Tampering | Schema mismatch causes parse errors | Pre-generated JSON Schema ensures fidelity; strict: true |
| T-02-31 | Tampering | Interviewer extracts false facts | Fact extraction prompt requires verifiable facts only; confidence scoring |

---

## Deviations

None. Implementation follows 02-RESEARCH.md Patterns 6, 7, 8 exactly.

---

## Next Steps

Plan 02-09 (Server orchestration + Side-by-Side Diff + PackDownloader) depends on this plan. The orchestrator needs the interviewer prompts, fact extraction, and humanizer for the chained pipeline.