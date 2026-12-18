---
phase: 02-paid-mode-launch-weeks-5-8
plan: 10b
type: execute
wave: 8
depends_on: ["02-10a"]
files_modified:
  - src/components/islands/AITailorUI.tsx
  - src/pages/index.astro
  - CHANGELOG.md
autonomous: true
requirements:
  - REQ-PAID-001
  - REQ-PAID-002
  - REQ-PAID-004
  - REQ-PAID-005
  - REQ-PAID-006
  - REQ-PAID-007
  - REQ-PAID-008
  - REQ-PAID-009
  - REQ-PAID-010
  - REQ-PAID-011
  - REQ-PAID-012
  - REQ-PAID-013
  - REQ-PAID-014
  - REQ-PAID-015
  - REQ-A11Y-001
  - REQ-A11Y-002
  - REQ-ENG-001
must_haves:
  truths:
    - "AITailorUI orchestrates the full paid flow: tone → interviewer → diff → pack download"
    - "All paid mode components are wired into index.astro with proper client:visible directives"
    - "Turnstile challenge integrates with each AI tailor call for bot protection"
    - "Pass status displays remaining credits and refreshes after each tailor operation"
  artifacts:
    - path: "src/components/islands/AITailorUI.tsx"
      provides: "Paid mode orchestrator: tone → interviewer → diff → pack"
      exports: ["AITailorUI"]
  key_links:
    - from: "src/components/islands/AITailorUI.tsx"
      to: "src/components/islands/ToneSelector.tsx"
      via: "renders ToneSelector first step"
      pattern: "ToneSelector"
    - from: "src/components/islands/AITailorUI.tsx"
      to: "src/components/islands/EvidenceInterviewer.tsx"
      via: "renders Interviewer after tone selected"
      pattern: "EvidenceInterviewer"
    - from: "src/components/islands/AITailorUI.tsx"
      to: "src/components/islands/SideBySideDiff.tsx"
      via: "renders Diff after interview complete"
      pattern: "SideBySideDiff"
    - from: "src/components/islands/AITailorUI.tsx"
      to: "src/components/islands/PackDownloader.tsx"
      via: "renders PackDownloader after diff accepted"
      pattern: "PackDownloader"
    - from: "src/pages/index.astro"
      to: "src/components/islands/AITailorUI.tsx"
      via: "includes AITailorUI client:visible in paid section"
      pattern: "AITailorUI client:visible"
    - from: "src/components/islands/MagicPassModal.tsx"
      to: "src/lib/storage/idb.ts"
      via: "saves pass to IndexedDB via dbPromise"
      pattern: "dbPromise"
</threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| UI → API | All requests include Authorization + Turnstile headers |
| User → UI | Keyboard/screen reader interaction — semantic HTML required |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-37 | Tampering | Interviewer fact extraction bypassed | mitigate | Server-side fact extraction; rewrite uses ONLY extracted facts |
| T-02-38 | Denial of Service | E2E test flakiness | mitigate | Test uses test mode; mocks Razorpay; deterministic assertions |

</threat_model>

<objective>
Wire AITailorUI orchestrator and all paid mode components into index.astro with full accessibility (FocusRing, LiveRegion) throughout.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md

# Dependencies:
@src/components/islands/MagicPassModal.tsx (Plan 02-10a)
@src/components/islands/ToneSelector.tsx (Plan 02-10a)
@src/components/islands/EvidenceInterviewer.tsx (Plan 02-10a)
@src/components/islands/RazorpayCheckout.tsx (Plan 02-04)
@src/components/islands/TurnstileWidget.tsx (Plan 02-06)
@src/components/islands/SideBySideDiff.tsx (Plan 02-09)
@src/components/islands/PackDownloader.tsx (Plan 02-09)
@src/lib/storage/idb.ts (Plan 02-01)
@src/pages/api/payment/create-order.ts (Plan 02-04)
@src/pages/api/pass/status.ts (Plan 02-02)
@src/pages/api/ai/tailor.ts (Plan 02-07)
@src/components/ui/FocusRing.astro, LiveRegion.astro (Phase 1)
@src/pages/index.astro (Phase 1 — extend)
</context>

<tasks>

<task type="auto">
  <name>Task 1: Create AITailorUI orchestrator React Island</name>
  <files>
    src/components/islands/AITailorUI.tsx
  </files>
  <read_first>
    src/components/islands/AITailorUI.tsx
    src/components/islands/ToneSelector.tsx
    src/components/islands/EvidenceInterviewer.tsx
    src/components/islands/SideBySideDiff.tsx
    src/components/islands/PackDownloader.tsx
    src/components/islands/TurnstileWidget.tsx
  </read_first>
  <action>
    Create src/components/islands/AITailorUI.tsx as React Island (client:visible) — main paid mode orchestrator:

    1. State machine: 'tone' → 'interview' → 'diff' → 'pack'
    2. Step 1 (tone): Render ToneSelector → onSelect sets tone, advances to interview
    3. Step 2 (interview): Call /api/ai/tailor with tone (no facts) → get questions → render EvidenceInterviewer
    4. Step 3 (diff): onAnswer sends answers to /api/ai/tailor → get tailored bullets + diff → render SideBySideDiff
    5. Step 4 (pack): User accepts/rejects bullets → onComplete sends final bullets → get pack → render PackDownloader
    6. TurnstileWidget integrated: getToken() before each /api/ai/tailor call
    7. Pass status: fetch /api/pass/status on mount, show credits remaining
    8. Error handling: Turnstile fail, rate limit, credit exhausted, network errors
    9. Loading states for each API call
    10. LiveRegion for step transitions and results

    Manages full paid mode flow. Calls /api/ai/tailor multiple times (interview → tailor → pack).
    All requests include Authorization: Bearer <pass> + cf-turnstile-response.
  </action>
  <verify>
    <automated>grep -n "client:visible" src/components/islands/AITailorUI.tsx && grep -n "ToneSelector\|EvidenceInterviewer\|SideBySideDiff\|PackDownloader" src/components/islands/AITailorUI.tsx && grep -n "turnstile" src/components/islands/AITailorUI.tsx && grep -n "Authorization" src/components/islands/AITailorUI.tsx && echo "AITailorUI orchestrator created"</automated>
  </verify>
  <acceptance_criteria>
    - src/components/islands/AITailorUI.tsx exists with client:visible
    - State machine: tone → interview → diff → pack
    - Integrates ToneSelector, EvidenceInterviewer, SideBySideDiff, PackDownloader
    - TurnstileWidget for bot protection on each AI call
    - Includes Authorization header with Magic Pass
    - Fetches /api/pass/status for credits display
    - LiveRegion for step announcements
    - Error handling for all failure modes
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    AITailorUI orchestrates full paid mode flow: tone → interviewer → diff → pack download
  </done>
</task>

<task type="auto">
  <name>Task 2: Wire paid mode into index.astro</name>
  <files>
    src/pages/index.astro
  </files>
  <read_first>
    src/pages/index.astro
    src/components/islands/MagicPassModal.tsx
    src/components/islands/RazorpayCheckout.tsx
    src/components/islands/TurnstileWidget.tsx
    src/components/islands/AITailorUI.tsx
  </read_first>
  <action>
    Update src/pages/index.astro to include all paid mode islands:

    1. Import: MagicPassModal, RazorpayCheckout, TurnstileWidget, AITailorUI
    2. Add paid mode section (after free mode):
       - RazorpayCheckout client:visible (upgrade button)
       - MagicPassModal client:visible (conditional render when pass received)
       - TurnstileWidget client:visible (used by AITailorUI)
       - AITailorUI client:visible (main paid mode interface)
    3. State management: use Astro signals or vanilla JS for pass state
    4. On payment success (from RazorpayCheckout): show MagicPassModal with pass
    5. On pass saved: show AITailorUI for paid mode
    6. Ensure all islands have client:visible for hydration on demand

    Follow existing free mode island pattern in index.astro.
  </action>
  <verify>
    <automated>grep -n "MagicPassModal\|RazorpayCheckout\|TurnstileWidget\|AITailorUI" src/pages/index.astro && grep -n "client:visible" src/pages/index.astro && echo "Paid mode wired into index.astro"</automated>
  </verify>
  <acceptance_criteria>
    - src/pages/index.astro imports all 4 paid mode islands
    - Islands rendered with client:visible
    - Payment success → MagicPassModal → AITailorUI flow works
    - No hydration errors in console
    - TypeScript compiles (npm run check)
  </acceptance_criteria>
  <done>
    All paid mode UI components wired into index.astro with proper hydration
  </done>
</task>

<task type="auto">
  <name>Task 3: Ensure FocusRing and LiveRegion used throughout paid mode</name>
  <files>
    src/components/ui/FocusRing.astro
    src/components/ui/LiveRegion.astro
  </files>
  <read_first>
    src/components/ui/FocusRing.astro
    src/components/ui/LiveRegion.astro
    .planning/phases/01-foundation-free-mode-core/01-RESEARCH.md (Pattern 7, 8)
  </read_first>
  <action>
    Verify and apply FocusRing and LiveRegion components across all paid mode islands:

    1. FocusRing.astro: Already exists from Phase 1 — ensures *:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; } for 3:1 contrast
    2. LiveRegion.astro: <div aria-live="polite" aria-atomic="true" class="sr-only"> for screen reader announcements
    3. Apply to: MagicPassModal (modal focus trap), ToneSelector (radio focus), EvidenceInterviewer (textarea, submit), SideBySideDiff (Accept/Reject buttons), PackDownloader (download buttons), AITailorUI (step transitions)
    4. All dynamic results (questions, diff, pack ready) wrapped in LiveRegion

    Phase 1 already created these — ensure they're imported and used in all new islands.
  </action>
  <verify>
    <automated>grep -n "FocusRing\|LiveRegion" src/components/islands/MagicPassModal.tsx src/components/islands/ToneSelector.tsx src/components/islands/EvidenceInterviewer.tsx src/components/islands/SideBySideDiff.tsx src/components/islands/PackDownloader.tsx src/components/islands/AITailorUI.tsx && echo "Accessibility components used"</automated>
  </verify>
  <acceptance_criteria>
    - FocusRing styles applied to all interactive elements in paid mode islands
    - LiveRegion wraps all dynamic content announcements
    - Focus trap in MagicPassModal
    - 3:1 focus contrast verified (WCAG AA)
    - axe-core scan passes on paid mode pages
  </acceptance_criteria>
  <done>
    FocusRing and LiveRegion accessibility components applied throughout paid mode UI
  </done>
</task>

</tasks>

<verification>
- npm run check passes (TypeScript compiles)
- AITailorUI: orchestrates full flow (tone → interviewer → diff → pack), manages state
- index.astro: includes MagicPassModal, RazorpayCheckout, TurnstileWidget, AITailorUI with client:visible
- FocusRing and LiveRegion used throughout paid mode UI
- No hydration errors in console
- npm run build passes
</verification>

<success_criteria>
- src/components/islands/AITailorUI.tsx: orchestrates full flow (tone → interviewer → diff → pack), manages state
- src/pages/index.astro: includes MagicPassModal, RazorpayCheckout, TurnstileWidget, AITailorUI with client:visible
- src/components/ui/FocusRing.astro and LiveRegion.astro used throughout paid mode UI
- CHANGELOG.md updated
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-10b-SUMMARY.md when done
</output>