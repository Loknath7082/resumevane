# Plan 02-09 Summary: Server Orchestration + Side-by-Side Diff + PackDownloader

**Phase:** 02-paid-mode-launch-weeks-5-8
**Plan:** 09
**Wave:** 6
**Status:** Complete
**Date:** 2026-12-18

---

## Files Created

| File | Purpose |
|------|---------|
| `src/lib/ai/tailor.ts` | Server-side tailor orchestration pipeline with multi-turn stages |
| `src/components/islands/SideBySideDiff.tsx` | React Island for bullet-level diff with Accept/Reject (client:visible) |
| `src/components/islands/PackDownloader.tsx` | React Island for downloading 4 pack artifacts (client:visible) |

## Files Modified

| File | Changes |
|------|---------|
| `CHANGELOG.md` | Added Plan 02-09 entry |

---

## Implementation Details

### Server-Side Tailor Orchestration (`src/lib/ai/tailor.ts`)
Multi-turn pipeline with 6 stages:

1. **Interviewer** (no facts): Calls AI with `buildInterviewPrompt()` → returns 3 questions (`InterviewQuestionsSchema`)
2. **Fact Extraction** (facts without extractedFact): Calls AI with `buildFactExtractionPrompt()` → returns facts with confidence (`InterviewFactsSchema`)
3. **Main Tailoring** (with extracted facts): Calls AI with `buildTailorPrompt()` → returns tailored bullets (`TailorOutputSchema`)
4. **Humanize**: Applies `humanizeText()` (Zero-Jargon Humanizer) to AI output
5. **Compute Diffs**: Uses `computeBulletDiffs()` with jsdiff `diffWords` for bullet-level diffs
6. **Build Pack**: `buildApplicationPack()` generates 4 artifacts via `buildPackPrompt()`

**Key Functions:**
- `orchestrateTailor(env, input, tokenHash)`: Main entry point, routes to appropriate stage
- `computeBulletDiffs(originalBullets, tailoredBullets)`: Returns `BulletDiff[]` with inline changes
- `buildApplicationPack(env, resume, jd, tone, acceptedBullets, interviewFacts)`: Generates final pack

### SideBySideDiff React Island (`src/components/islands/SideBySideDiff.tsx`)
- **Props**: `diffs: BulletDiff[]`, `onAccept`, `onReject`, `acceptedIndices`, `rejectedIndices`
- **Features**:
  - Side-by-side view: Original (left, red deletions) vs Tailored (right, green additions)
  - Inline diff view (collapsible details)
  - Per-bullet Accept/Reject buttons with keyboard accessibility
  - Summary: ✓ Accepted, ✗ Rejected, ⏳ Pending counts
  - Word-level granularity from jsdiff `diffWords`
  - ARIA live region for screen reader announcements

### PackDownloader React Island (`src/components/islands/PackDownloader.tsx`)
- **Props**: `pack: ApplicationPack`, `role: string`
- **5 Download Buttons**:
  1. **Tailored Resume (PDF)** - via `generateResumePDF()` from pdfmake
  2. **Tailored Resume (DOCX)** - via `generateResumeDOCX()` from docx
  3. **LinkedIn Sync (.txt)** - Headline (≤220) + About (≤2600)
  4. **Cold DM (.txt)** - Subject (≤100) + Body (≤500) + CTA (≤50)
  5. **Interview Q&A (.txt)** - 5 STAR-format Q&A pairs
- **Filenames**: `ResumeVane_Tailored_{role}_{date}.pdf/.docx`, `LinkedIn_Sync.txt`, `Cold_DM.txt`, `Interview_QA.txt`
- Uses `file-saver` `saveAs` for downloads
- Download status indicators (idle/generating/complete)

---

## Verification

### Acceptance Criteria Met
- ✅ `src/lib/ai/tailor.ts` exports `orchestrateTailor` and `computeBulletDiffs`
- ✅ Pipeline: interviewer → fact extraction → tailor → humanizeText → diff → pack
- ✅ Uses jsdiff `diffWords` for word-level bullet diff
- ✅ Returns all 4 pack artifacts in `applicationPack`
- ✅ `src/components/islands/SideBySideDiff.tsx` exists with `client:visible`
- ✅ Uses jsdiff `diffWords` for word-level granularity
- ✅ Renders inline diff with additions/deletions highlighted
- ✅ Per-bullet Accept/Reject buttons functional
- ✅ Keyboard accessible (Tab/Enter navigation)
- ✅ `src/components/islands/PackDownloader.tsx` exists with `client:visible`
- ✅ 5 download buttons (PDF, DOCX, LinkedIn.txt, ColdDM.txt, InterviewQA.txt)
- ✅ Generates PDF via pdfmake and DOCX via docx from tailoredResumeMarkdown
- ✅ Creates text blobs for LinkedIn, Cold DM, Interview Q&A
- ✅ Uses file-saver `saveAs` for downloads
- ✅ Filenames follow `ResumeVane_` convention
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
| `src/lib/ai/tailor.ts` | `src/lib/ai/tailorSchema.ts` | `TailorOutputSchema`, `getProviderSchema` | `TailorOutputSchema\|InterviewQuestionsSchema\|ApplicationPackSchema` |
| `src/lib/ai/tailor.ts` | `src/lib/algorithms/slopRules.ts` | `humanizeText` | `humanizeText` |
| `src/components/islands/SideBySideDiff.tsx` | `src/lib/ai/tailor.ts` | diff data from tailor response | `diffWords\|applyPatch` |
| `src/components/islands/PackDownloader.tsx` | `src/lib/export/pdfmake.ts` | PDF generation | `generateResumePDF` |
| `src/components/islands/PackDownloader.tsx` | `src/lib/export/docx.ts` | DOCX generation | `generateResumeDOCX` |

---

## Threat Model Coverage

| Threat ID | Category | Component | Mitigation |
|-----------|----------|-----------|------------|
| T-02-33 | Tampering | Malicious diff injection | `diffWords` computes from server-provided original/tailored |
| T-02-34 | Information Disclosure | Pack artifacts contain PII | User provides resume/JD; pack is for their use only |
| T-02-35 | Denial of Service | Large pack generation blocks UI | Client-side generation; async blob creation |

---

## Deviations

None. Implementation follows 02-RESEARCH.md Patterns 7, 8, 9, 10 exactly.

---

## Next Steps

Plan 02-10a (Paid UI components) depends on this plan. The UI components need the SideBySideDiff and PackDownloader islands, plus the orchestrator.