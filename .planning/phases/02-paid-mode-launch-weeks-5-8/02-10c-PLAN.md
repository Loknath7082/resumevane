---
phase: 02-paid-mode-launch-weeks-5-8
plan: 10c
type: execute
wave: 9
depends_on: ["02-10b"]
files_modified:
  - tests/e2e/paid-mode.spec.ts
  - CHANGELOG.md
autonomous: false
requirements:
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
  - REQ-A11Y-001
  - REQ-A11Y-002
  - REQ-ENG-001
must_haves:
  truths:
    - "Full paid flow works end-to-end: payment → pass → tailor → pack download"
    - "Test runs against preview deployment with Razorpay test mode"
    - "All assertions pass: API calls return 200, console has 0 errors, pack files download"
  artifacts:
    - path: "tests/e2e/paid-mode.spec.ts"
      provides: "Playwright E2E test for full paid flow"
      exports: []
  key_links:
    - from: "tests/e2e/paid-mode.spec.ts"
      to: "src/pages/index.astro"
      via: "visits preview URL and interacts with paid mode islands"
      pattern: "AITailorUI|MagicPassModal|RazorpayCheckout"
</threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Test → Preview Deployment | Playwright drives real browser against deployed preview |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-38 | Denial of Service | E2E test flakiness | mitigate | Test uses test mode; mocks Razorpay; deterministic assertions |

</threat_model>

<objective>
Create and run Playwright E2E test for full paid flow: Razorpay test payment → Magic Pass → AI Tailor → Pack download.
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

# All paid mode components must be deployed and working:
@src/components/islands/MagicPassModal.tsx
@src/components/islands/ToneSelector.tsx
@src/components/islands/EvidenceInterviewer.tsx
@src/components/islands/AITailorUI.tsx
@src/components/islands/SideBySideDiff.tsx
@src/components/islands/PackDownloader.tsx
@src/components/islands/RazorpayCheckout.tsx
@src/components/islands/TurnstileWidget.tsx
@src/pages/index.astro
</context>

<tasks>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 1: Run Playwright E2E test for full paid flow</name>
  <files>
    tests/e2e/paid-mode.spec.ts
  </files>
  <action>Run Playwright E2E test for full paid flow</action>
  <verify>Test passes with all assertions</verify>
  <done>E2E test passes</done>
  <what-built>Playwright E2E test covering: Razorpay test payment → Magic Pass → AI Tailor → Pack download</what-built>
  <how-to-verify>
    1. Run: npm run test:e2e -- tests/e2e/paid-mode.spec.ts
    2. Test should: visit preview URL → click Upgrade → complete Razorpay test payment → capture Magic Pass → use paid mode → select tone → answer interviewer → accept diff → download pack
    3. Verify: all API calls return 200, console has 0 errors, pack files download
    4. Use Razorpay test card: 4111 1111 1111 1111, any future date, any CVV
  </how-to-verify>
  <resume-signal>Type "e2e-passed" when test passes</resume-signal>
</task>

</tasks>

<verification>
- Playwright test: npm run test:e2e -- tests/e2e/paid-mode.spec.ts passes
- Manual: Visit preview, click Upgrade → Razorpay test payment → Pass modal → Copy pass → Paid mode → Tone → Interview → Diff → Pack download
- Accessibility: axe-core scan 0 violations; Tab navigation works end-to-end; LiveRegion announces results
- Console: 0 errors during full paid flow
- Network: All API calls return 200 (or expected 4xx for error cases)
- IndexedDB: Pass persisted across tab refresh (check Application tab)
</verification>

<success_criteria>
- tests/e2e/paid-mode.spec.ts: Playwright test covering payment → pass → tailor → pack
- npm run test:e2e passes; npm run check passes; npm run build passes
- CHANGELOG.md updated with all Phase 2 features
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-10c-SUMMARY.md when done
</output>