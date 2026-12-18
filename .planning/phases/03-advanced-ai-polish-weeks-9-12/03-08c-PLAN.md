---
phase: 03-advanced-ai-polish-weeks-9-12
plan: 08c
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
  - 03-08a
  - 03-08b
files_modified:
  - tests/e2e/production-gate.spec.ts
  - playwright.config.ts
autonomous: true
requirements:
  - REQ-A11Y-001
  - REQ-A11Y-002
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
  - REQ-INFRA-001
  - REQ-INFRA-004
  - REQ-ENG-001
user_setup: []
must_haves:
  truths:
    - "Playwright E2E gate passes: home, 6 compliance pages, Free/Paid modes, keyboard a11y, 0 console errors"
  artifacts:
    - path: "tests/e2e/production-gate.spec.ts"
      provides: "Full production gate: all pages, modes, a11y, console errors"
      min_lines: 100
  key_links:
    - from: "tests/e2e/production-gate.spec.ts"
      to: "src/pages/index.astro"
      via: "tests home page and all compliance pages"
      pattern: "goto.*/"
    - from: "tests/e2e/production-gate.spec.ts"
      to: "src/components/islands/AITailorUI.tsx"
      via: "tests paid mode UI triggers"
      pattern: "AITailorUI|paid-mode"
    - from: "tests/e2e/production-gate.spec.ts"
      to: "src/components/ui/FocusRing.astro"
      via: "tests keyboard accessibility focus visible"
      pattern: "focus-visible|FocusRing"
---

<objective>
Implement mandatory Playwright E2E production gate covering all pages, modes, accessibility, and zero console errors.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/03-advanced-ai-polish-weeks-9-12/03-VALIDATION.md (Per-Task Verification Map, line 54)
@tests/e2e/paid-mode.spec.ts
@tests/e2e/paid-flow-a11y.spec.ts
@tests/accessibility.spec.ts
</context>

<interfaces>
<!-- Key types and contracts the executor needs. Extracted from codebase. -->

From .planning/phases/03-advanced-ai-polish-weeks-9-12/03-VALIDATION.md (Per-Task Verification Map, line 54):
```typescript
// Production gate: all pages, free/paid modes, keyboard a11y, 0 console errors
```

From src/pages/index.astro:
```astro
// Home page with all free mode islands + paid mode section anchor #paid-mode
```

From src/components/islands/AITailorUI.tsx:
```tsx
// Paid mode UI: Magic Pass modal, Razorpay Checkout, Turnstile, Tone selector, Interviewer, Diff, Pack
```
</interfaces>

<tasks>

<task type="auto">
  <name>Task 1: Mandatory Playwright E2E Production Gate</name>
  <files>tests/e2e/production-gate.spec.ts, playwright.config.ts</files>
  <read_first>
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-VALIDATION.md (Per-Task Verification Map, line 54)
    @tests/e2e/paid-mode.spec.ts
    @tests/e2e/paid-flow-a11y.spec.ts
    @tests/accessibility.spec.ts
  </read_first>
  <action>
Create comprehensive production gate E2E test per user scope #9:

1. tests/e2e/production-gate.spec.ts:
   - **Home page (/)**:
     * Loads without console errors
     * All free mode sections render (PDFExtractor, ATSXRay, KeywordMatcher, KnockoutQuiz, SlopDetector, ConsistencyCheck, SmartPrompt, ExportBox)
     * Header pricing pill present and clickable
     * Footer compliance links work

   - **6 Compliance pages** (/about, /contact, /pricing, /privacy, /terms, /refund):
     * Each loads 200 OK
     * Content from siteConfig rendered
     * /pricing shows free vs paid comparison table
     * /privacy declares zero resume/JD storage
     * SEO tags verified (meta, OG, canonical)

   - **Free Mode functionality**:
     * PDF upload → text extraction → ATS X-Ray visible
     * JD paste → keyword match → match/missing displayed
     * Knockout quiz → answers saved to localStorage
     * Slop detection → signals render
     * Consistency check → runs without error
     * Smart prompt → generates with experience level
     * Export → PDF/DOCX download triggers

   - **Paid Mode UI triggers**:
     * Header pill click → scrolls to paid section
     * Magic Pass modal opens
     * Razorpay Checkout loads (test mode)
     * Turnstile widget renders
     * Tone selector → Interviewer → Diff → Pack flow accessible

   - **Keyboard accessibility**:
     * Tab through all interactive elements on all pages
     * Focus visible outlines present
     * Enter/Space activates buttons
     * Escape closes modals
     * aria-live announcements for dynamic content

   - **Zero browser console errors**:
     * page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
     * Assert errors.length === 0 after each page load

2. playwright.config.ts: ensure production-gate runs in CI with headed=false, retries=1

3. This test MUST pass before v1 release gate
  </action>
  <verify>
    <automated>npm run test:e2e -- tests/e2e/production-gate.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - tests/e2e/production-gate.spec.ts covers all 5 verification areas
    - Home page + 6 compliance pages all tested
    - Free mode end-to-end flow tested
    - Paid mode UI triggers tested (no payment, just UI)
    - Keyboard accessibility verified programmatically
    - Console error collector asserts zero errors
    - Test runs in <180 seconds
    - CI command: npm run test:e2e:gate runs this suite
  </acceptance_criteria>
  <done>
Production gate E2E test created covering all mandatory checks, passes in CI
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User → Browser | Full user workflows across all pages and modes |
| Browser → Console | Error collection for production gate |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-3-52 | Spoofing | False production gate pass | mitigate | Comprehensive test coverage; CI runs on every PR |
| T-3-53 | Tampering | Test modifications | mitigate | Tests in version control; CI runs fresh |
| T-3-54 | Repudiation | Undetected regression | mitigate | Production gate runs in CI; blocks merge on failure |
| T-3-55 | Information Disclosure | Console errors in test output | accept | Test output is CI internal |
| T-3-56 | Denial of Service | Production gate too slow | mitigate | Parallel execution; <180s target |
| T-3-57 | Elevation of Privilege | N/A | accept | Test only |
</threat_model>

<verification>
- npm run test:e2e -- tests/e2e/production-gate.spec.ts passes
- All 5 verification areas covered
- Zero console errors on all pages
</verification>

<success_criteria>
- Playwright E2E gate passes: 7 pages, free/paid modes, keyboard a11y, 0 console errors
- CI command npm run test:e2e:gate executes and passes
- This is the final gate before v1 release
</success_criteria>

<output>
Create .planning/phases/03-advanced-ai-polish-weeks-9-12/03-08c-SUMMARY.md when done
</output>