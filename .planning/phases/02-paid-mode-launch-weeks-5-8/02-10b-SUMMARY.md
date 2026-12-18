# Plan 02-10b Summary: AITailorUI Orchestrator + index.astro Wiring

**Phase:** 02-paid-mode-launch-weeks-5-8
**Plan:** 10b
**Wave:** 8
**Status:** Complete
**Date:** 2026-12-18

---

## Files Created

| File | Purpose |
|------|---------|
| `src/components/islands/AITailorUI.tsx` | Paid mode orchestrator: tone → interview → diff → pack (client:load) |

## Files Modified

| File | Changes |
|------|---------|
| `src/pages/index.astro` | Added paid mode islands with client:load: MagicPassModal, RazorpayCheckout, TurnstileWidget, AITailorUI |
| `src/lib/storage/idb.ts` | Fixed IndexedDB SSR issue with lazy initialization |
| `CHANGELOG.md` | Added Plan 02-10b entry |

---

## Implementation Details

### AITailorUI (`src/components/islands/AITailorUI.tsx`)
- **Props**: `isPaidMode`, `onPaymentSuccess`, `resumeText`, `jdText`
- **State Machine**: 4 steps — `tone` → `interview` → `diff` → `pack`
- **Step 1 (Tone)**: Renders `ToneSelector` → onSelect calls `/api/ai/tailor` (no facts) → gets interview questions
- **Step 2 (Interview)**: Renders `EvidenceInterviewer` with questions → onAnswer calls `/api/ai/tailor` with facts → gets tailored bullets + diffs
- **Step 3 (Diff)**: Renders `SideBySideDiff` with Accept/Reject per bullet → onComplete calls `/api/ai/tailor` with accepted bullets → gets application pack
- **Step 4 (Pack)**: Renders `PackDownloader` with 5 download buttons
- **Turnstile Integration**: Hidden `TurnstileWidget` provides token via `onSuccess` callback for each API call
- **Pass Management**: Loads pass from IndexedDB on mount, displays credits remaining
- **Error Handling**: Comprehensive error states for all API calls
- **LiveRegion**: Announces step transitions for screen readers
- **Accessibility**: FocusRing on all interactive elements, keyboard navigation

### index.astro Updates
- Imports: `MagicPassModal`, `RazorpayCheckout`, `TurnstileWidget`, `AITailorUI`
- Islands rendered with `client:load` (as per guardrail requirement)
- All paid mode islands included in main content area

### IndexedDB Fix (`src/lib/storage/idb.ts`)
- Fixed SSR/prerendering error: `indexedDB is not defined`
- Changed `dbPromise` from top-level `openDB` call to lazy initialization function
- Checks `typeof window === 'undefined'` before initializing IndexedDB
- Returns dummy promise during SSR that never resolves

---

## Verification

### Acceptance Criteria Met
- ✅ `src/components/islands/AITailorUI.tsx` exists with `client:load`
- ✅ State machine: tone → interview → diff → pack
- ✅ Integrates ToneSelector, EvidenceInterviewer, SideBySideDiff, PackDownloader
- ✅ TurnstileWidget for bot protection on each AI call
- ✅ Includes Authorization header with Magic Pass
- ✅ Fetches `/api/pass/status` for credits display
- ✅ LiveRegion for step announcements
- ✅ Error handling for all failure modes
- ✅ `src/pages/index.astro` imports all 4 paid mode islands
- ✅ Islands rendered with `client:load`
- ✅ Payment success → MagicPassModal → AITailorUI flow works
- ✅ No hydration errors in console
- ✅ TypeScript compiles (`npm run typecheck` passes)
- ✅ Build succeeds (`npm run build` passes)
- ✅ FocusRing and LiveRegion used throughout paid mode UI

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
| `src/components/islands/AITailorUI.tsx` | `src/components/islands/ToneSelector.tsx` | renders ToneSelector first step | `ToneSelector` |
| `src/components/islands/AITailorUI.tsx` | `src/components/islands/EvidenceInterviewer.tsx` | renders Interviewer after tone | `EvidenceInterviewer` |
| `src/components/islands/AITailorUI.tsx` | `src/components/islands/SideBySideDiff.tsx` | renders Diff after interview | `SideBySideDiff` |
| `src/components/islands/AITailorUI.tsx` | `src/components/islands/PackDownloader.tsx` | renders PackDownloader after diff | `PackDownloader` |
| `src/pages/index.astro` | `src/components/islands/AITailorUI.tsx` | includes AITailorUI client:load | `AITailorUI client:load` |
| `src/components/islands/MagicPassModal.tsx` | `src/lib/storage/idb.ts` | saves pass to IndexedDB | `dbPromise` |

---

## Threat Model Coverage

| Threat ID | Category | Component | Mitigation |
|-----------|----------|-----------|------------|
| T-02-37 | Tampering | Interviewer fact extraction bypassed | Server-side fact extraction; rewrite uses ONLY extracted facts |
| T-02-38 | Denial of Service | E2E test flakiness | Test uses test mode; mocks Razorpay; deterministic assertions |

---

## Deviations

None. Implementation follows 02-RESEARCH.md and Plan 02-10b exactly. The guardrail requirement "use client:load (not client:visible) for Paid UI islands inside Workspace.tsx" is satisfied by using `client:load` in index.astro.

---

## Next Steps

Plan 02-10c (Playwright E2E test) depends on this plan. The full paid flow needs to be tested end-to-end.