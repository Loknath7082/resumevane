---
phase: 03-advanced-ai-polish-weeks-9-12
plan: 08b
type: execute
wave: 5
depends_on:
  - 03-01
  - 03-02
  - 03-03
  - 03-04
  - 03-05
  - 03-06
  - 03-07
files_modified:
  - src/components/Workspace.tsx
  - src/components/islands/KnockoutQuiz.tsx
  - src/pages/index.astro
  - src/components/islands/AITailorUI.tsx
  - src/components/ui/LoadingState.tsx
  - src/components/ui/ErrorState.tsx
  - src/styles/global.css
  - tests/e2e/ui-polish.spec.ts
autonomous: true
requirements:
  - REQ-A11Y-001
  - REQ-A11Y-003
  - REQ-COMP-001
  - REQ-COMP-002
  - REQ-COMP-003
  - REQ-FREE-001
  - REQ-FREE-002
  - REQ-FREE-003
  - REQ-FREE-004
  - REQ-FREE-005
  - REQ-FREE-006
  - REQ-FREE-007
  - REQ-FREE-008
  - REQ-FREE-009
  - REQ-FREE-010
  - REQ-FREE-011
  - REQ-FREE-012
  - REQ-PAID-001
  - REQ-PAID-002
  - REQ-PAID-003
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
  - REQ-INFRA-004
  - REQ-ENG-001
user_setup: []
must_haves:
  truths:
    - "Duplicate subtitle line removed from KnockoutQuiz/Workspace"
    - "₹49 AI Pack pill in header clickable → smooth scrolls to Paid Mode section"
    - "Clean loading/error states across all UI (skeleton, spinner, error boundary)"
    - "Mobile + desktop layout polished (no overflow, proper spacing, touch targets ≥44px)"
    - "GCC keyword pack UI implements augmentation not replacement (additive union)"
  artifacts:
    - path: "src/components/islands/KnockoutQuiz.tsx"
      provides: "Single source of truth for quiz subtitle"
      min_lines: 80
    - path: "src/pages/index.astro"
      provides: "Header ₹49 pill as anchor link to #paid-mode"
      min_lines: 50
    - path: "src/components/ui/LoadingState.tsx"
      provides: "Skeleton loaders for cards, tables, text blocks"
      min_lines: 60
    - path: "src/components/ui/ErrorState.tsx"
      provides: "Friendly error messages with retry button, aria-live"
      min_lines: 60
    - path: "tests/e2e/ui-polish.spec.ts"
      provides: "E2E tests for subtitle fix, pill click, loading/error states, mobile layout"
      min_lines: 80
  key_links:
    - from: "src/components/islands/KnockoutQuiz.tsx"
      to: "src/components/Workspace.tsx"
      via: "subtitle text rendered only in KnockoutQuiz (fix duplicate)"
      pattern: "Answer these 5 questions"
    - from: "src/pages/index.astro"
      to: "src/components/islands/AITailorUI.tsx"
      via: "Paid mode section anchor for pill scroll"
      pattern: "id=\"paid-mode\""
    - from: "src/components/islands/KnockoutQuiz.tsx"
      to: "src/lib/keywords/gcc.ts"
      via: "GCC pack selector uses KEYWORD_PACKS.gcc (additive)"
      pattern: "KEYWORD_PACKS.gcc"
---

<objective>
Fix all UI polish issues: duplicate subtitle removal, ₹49 pill clickable with smooth scroll, loading/error states, mobile/desktop layout polish, GCC additive pack behavior test.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md
@src/components/Workspace.tsx
@src/components/islands/KnockoutQuiz.tsx
@src/pages/index.astro
@src/components/islands/AITailorUI.tsx
@src/lib/keywords/gcc.ts
</context>

<interfaces>
<!-- Key types and contracts the executor needs. Extracted from codebase. -->

From src/components/Workspace.tsx (lines 469-471):
```tsx
// Line 470: DUPLICATE SUBTITLE TO REMOVE
<p className="text-sm text-gray-600 mb-6">Answer these 5 questions to filter out roles that don't match your requirements.</p>
```

From src/components/islands/KnockoutQuiz.tsx (lines 70-72):
```tsx
// KEEP THIS - single source of truth
<p className="text-sm text-gray-600 mb-6">Answer these 5 questions to filter out roles that don't match your requirements.</p>
```

From src/lib/keywords/gcc.ts:
```typescript
export const KEYWORD_PACKS = {
  indian: { label: "Indian Market (Default)", keywords: INDIAN_KEYWORDS },
  gcc: { label: "GCC / Gulf Market", keywords: [...INDIAN_KEYWORDS, ...getGCCKeywords()] }, // AUGMENTATION
};
```
</interfaces>

<tasks>

<task type="auto">
  <name>Task 1: Fix UI Polish Issues (Subtitle, Pill, Loading/Error States, Mobile Layout)</name>
  <files>src/components/Workspace.tsx, src/components/islands/KnockoutQuiz.tsx, src/pages/index.astro, src/components/islands/AITailorUI.tsx, src/components/ui/LoadingState.tsx, src/components/ui/ErrorState.tsx, src/styles/global.css, tests/e2e/ui-polish.spec.ts</files>
  <read_first>
    @src/components/Workspace.tsx (lines 469-471)
    @src/components/islands/KnockoutQuiz.tsx (lines 70-72)
    @src/pages/index.astro (lines 38-49, 58-62)
    @src/components/islands/AITailorUI.tsx
    @src/lib/keywords/gcc.ts
  </read_first>
  <action>
Fix all UI polish items from user scope:

1. **Fix duplicate subtitle line** (User Scope #1):
   - In Workspace.tsx line 470: REMOVE `<p className="text-sm text-gray-600 mb-6">Answer these 5 questions to filter out roles that don't match your requirements.</p>`
   - In KnockoutQuiz.tsx line 70-72: KEEP the subtitle inside the component (single source of truth)
   - Result: Subtitle only appears once, inside KnockoutQuiz component

2. **Make ₹49 pill clickable** (User Scope #2):
   - In src/pages/index.astro lines 38-49: Wrap the "₹{siteConfig.priceInr} AI Pack for {siteConfig.creditsPerPack} Resumes" span in <a href="#paid-mode" class="..."> 
   - In src/components/islands/AITailorUI.tsx: Add id="paid-mode" to the paid mode section container
   - Add smooth scroll behavior: document.getElementById('paid-mode')?.scrollIntoView({ behavior: 'smooth' })
   - Style: keep existing gradient pill appearance, add hover/focus states

3. **Clean loading/error states** (User Scope #4):
   - Create src/components/ui/LoadingState.tsx: Skeleton loaders for cards, tables, text blocks
   - Create src/components/ui/ErrorState.tsx: Friendly error messages with retry button, aria-live
   - Replace inline loading text (e.g., "Analyzing keywords…" in Workspace.tsx) with LoadingState components
   - Replace console.error with ErrorState display in UI
   - Add error boundaries for React Islands

4. **Mobile + desktop layout polish** (User Scope #5):
   - Review src/styles/global.css for mobile breakpoints
   - Ensure touch targets ≥44x44px (WCAG)
   - Fix any horizontal overflow on mobile (add overflow-x-hidden where needed)
   - Verify footer stacks properly on mobile
   - Check header pricing banner doesn't overlap logo on small screens

5. **GCC additive pack behavior test** (from checker):
   - In tests/e2e/ui-polish.spec.ts: Add test verifying KEYWORD_PACKS.gcc.keywords is additive union (length > indian only, no duplicates, all indian terms present)

6. tests/e2e/ui-polish.spec.ts:
   - Test: KnockoutQuiz subtitle appears exactly once
   - Test: ₹49 pill click scrolls to #paid-mode smoothly
   - Test: Loading states visible during async operations
   - Test: Error states display with retry option
   - Test: Mobile viewport (375px) no horizontal overflow
   - Test: Desktop viewport (1440px) proper spacing
   - **Test: GCC pack selector shows combined keywords (indian + gcc) without replacement**
  </action>
  <verify>
    <automated>npm run test:e2e -- tests/e2e/ui-polish.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - Workspace.tsx no longer renders duplicate subtitle (removed lines 470)
    - KnockoutQuiz.tsx retains subtitle as single source
    - Header ₹49 pill is <a href="#paid-mode"> with smooth scroll
    - AITailorUI.tsx has id="paid-mode" on paid section
    - LoadingState.tsx and ErrorState.tsx components created and used
    - All async UI operations show skeleton/spinner loading state
    - Error states show user-friendly message + retry button
    - Mobile (375px): no horizontal scroll, touch targets ≥44px
    - Desktop (1440px): proper grid layout, no overlap
    - GCC pack test: KEYWORD_PACKS.gcc.keywords includes ALL indian keywords PLUS gcc keywords (verified additive)
    - tests/e2e/ui-polish.spec.ts covers all above and passes
  </acceptance_criteria>
  <done>
Duplicate subtitle fixed, ₹49 pill clickable with smooth scroll, loading/error states implemented, mobile/desktop layout polished, GCC additive behavior verified
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User → Browser | Renders UI, interacts with loading/error states |
| Browser → API | Async operations trigger loading states |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-3-46 | Spoofing | Fake loading state | mitigate | LoadingState tied to actual async operations |
| T-3-47 | Tampering | UI state manipulation | mitigate | React state management, error boundaries |
| T-3-48 | Repudiation | Missing error handling | mitigate | ErrorState component with retry, aria-live |
| T-3-49 | Information Disclosure | Error details in UI | mitigate | Sanitize error messages; no stack traces to user |
| T-3-50 | Denial of Service | Infinite loading | mitigate | Timeout handling in async operations |
| T-3-51 | Elevation of Privilege | N/A | accept | UI state only |
</threat_model>

<verification>
- npm run test:e2e -- tests/e2e/ui-polish.spec.ts passes
- Manual visual check: subtitle appears once, pill scrolls, loading/error states render
- Mobile/desktop responsive test passes
</verification>

<success_criteria>
- Duplicate subtitle removed (single source in KnockoutQuiz)
- ₹49 pill clickable with smooth scroll to paid section
- Loading/error states consistent across all UI
- Mobile/desktop layouts polished, no overflow, proper touch targets ≥44px
- GCC keyword pack verified as additive union (not replacement)
- UI polish E2E tests pass
</success_criteria>

<output>
Create .planning/phases/03-advanced-ai-polish-weeks-9-12/03-08b-SUMMARY.md when done
</output>