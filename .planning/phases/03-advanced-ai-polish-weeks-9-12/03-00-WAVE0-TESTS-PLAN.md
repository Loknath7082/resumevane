---
phase: 03-advanced-ai-polish-weeks-9-12
plan: 00
type: execute
wave: 0
depends_on: []
files_modified:
  - tests/eval/interviewer-eval.test.ts
  - tests/unit/keywords/hinglish.test.ts
  - tests/unit/keywords/gcc.test.ts
  - tests/integration/ai-gateway.test.ts
  - tests/monitoring/extension-sync.test.ts
  - tests/e2e/accessibility/audit.spec.ts
  - tests/integration/d1-migration-rehearsal.test.ts
  - tests/integration/logging.test.ts
  - tests/e2e/seo-sharing.spec.ts
  - tests/e2e/ui-polish.spec.ts
  - tests/e2e/production-gate.spec.ts
  - scripts/load-test.js
  - package.json
autonomous: true
requirements:
  - REQ-ADV-001
  - REQ-ADV-002
  - REQ-ADV-003
  - REQ-ADV-004
  - REQ-ADV-005
  - REQ-ADV-006
  - REQ-ADV-007
  - REQ-A11Y-002
  - REQ-INFRA-002
  - REQ-INFRA-003
  - REQ-CFG-001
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
  - REQ-INFRA-001
  - REQ-INFRA-004
  - REQ-ENG-001
user_setup: []
must_haves:
  truths:
    - "All 9 Wave 0 test files exist and are ready before implementation begins"
    - "Test files follow project testing conventions (vitest for unit/integration, Playwright for E2E)"
    - "Each test file targets specific requirements from VALIDATION.md Wave 0 list"
  artifacts:
    - path: "tests/eval/interviewer-eval.test.ts"
      provides: "Integration tests for Truth-Locked Interviewer eval harness (REQ-ADV-001)"
      min_lines: 100
    - path: "tests/unit/keywords/hinglish.test.ts"
      provides: "Unit tests for Hinglish transliteration (REQ-ADV-003)"
      min_lines: 80
    - path: "tests/unit/keywords/gcc.test.ts"
      provides: "Unit tests for GCC pack augmentation (REQ-ADV-004)"
      min_lines: 60
    - path: "tests/integration/ai-gateway.test.ts"
      provides: "Integration tests for AI Gateway caching (REQ-ADV-005)"
      min_lines: 80
    - path: "tests/monitoring/extension-sync.test.ts"
      provides: "Integration tests for extension sync flow (REQ-ADV-002)"
      min_lines: 80
    - path: "tests/e2e/accessibility/audit.spec.ts"
      provides: "E2E axe-core WCAG 2.1 AA audit (REQ-ADV-006, REQ-A11Y-002)"
      min_lines: 100
    - path: "tests/integration/d1-migration-rehearsal.test.ts"
      provides: "Integration tests for D1 migration rehearsal (REQ-INFRA-002)"
      min_lines: 80
    - path: "tests/integration/logging.test.ts"
      provides: "Integration tests for structured logging (REQ-INFRA-003)"
      min_lines: 60
    - path: "tests/e2e/seo-sharing.spec.ts"
      provides: "E2E tests for SEO/sharing polish (REQ-CFG-001)"
      min_lines: 80
    - path: "tests/e2e/ui-polish.spec.ts"
      provides: "E2E tests for UI polish (subtitle, pill, loading states)"
      min_lines: 80
    - path: "tests/e2e/production-gate.spec.ts"
      provides: "Full production gate E2E test (all pages, modes, a11y, console)"
      min_lines: 100
    - path: "scripts/load-test.js"
      provides: "k6 load test script (REQ-ADV-007)"
      min_lines: 80
  key_links:
    - from: "tests/eval/interviewer-eval.test.ts"
      to: "src/lib/ai/interviewer-eval.ts"
      via: "tests runInterviewerEval with mock interviewer"
      pattern: "runInterviewerEval"
    - from: "tests/unit/keywords/gcc.test.ts"
      to: "src/lib/keywords/gcc.ts"
      via: "tests KEYWORD_PACKS.gcc augmentation"
      pattern: "KEYWORD_PACKS.gcc"
    - from: "tests/e2e/ui-polish.spec.ts"
      to: "src/components/islands/KnockoutQuiz.tsx"
      via: "tests subtitle appears exactly once"
      pattern: "Answer these 5 questions"
---

<objective>
Create all 9 Wave 0 test files (and load test script) required by VALIDATION.md before implementation plans execute. This ensures TDD/verification-first approach — tests exist before implementation.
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
@.planning/phases/03-advanced-ai-polish-weeks-9-12/03-VALIDATION.md (Wave 0 Requirements, lines 60-75)
@package.json
</context>

<interfaces>
<!-- Key types and contracts the executor needs. Extracted from codebase. -->

From .planning/phases/03-advanced-ai-polish-weeks-9-12/03-VALIDATION.md (Wave 0 Requirements, lines 60-75):
```
- tests/eval/interviewer-eval.test.ts — covers REQ-ADV-001
- tests/monitoring/extension-sync.test.ts — covers REQ-ADV-002
- tests/unit/keywords/hinglish.test.ts — covers REQ-ADV-003
- tests/unit/keywords/gcc.test.ts — covers REQ-ADV-004
- tests/integration/ai-gateway.test.ts — covers REQ-ADV-005
- tests/e2e/accessibility/audit.spec.ts — covers REQ-ADV-006, REQ-A11Y-002
- scripts/load-test.js — covers REQ-ADV-007
- tests/integration/d1-migration-rehearsal.test.ts — covers REQ-INFRA-002
- tests/integration/logging.test.ts — covers REQ-INFRA-003
- tests/e2e/seo-sharing.spec.ts — covers SEO/Sharing polish
- tests/e2e/ui-polish.spec.ts — covers UI polish (subtitle, pill, loading states)
- tests/e2e/production-gate.spec.ts — covers full E2E gate
```

From package.json (testing setup):
```json
{
  "scripts": {
    "test:unit": "vitest run",
    "test:e2e": "playwright test",
    "test:a11y": "playwright test tests/e2e/accessibility"
  },
  "devDependencies": {
    "vitest": "^2.x",
    "@cloudflare/vitest-plugin": "^0.x",
    "@playwright/test": "^1.x",
    "@axe-core/playwright": "^4.x",
    "@axe-core/reporter-earl": "^1.x"
  }
}
```
</interfaces>

<tasks>

<task type="auto">
  <name>Task 1: Create Unit/Integration Test Files (Vitest)</name>
  <files>tests/eval/interviewer-eval.test.ts, tests/unit/keywords/hinglish.test.ts, tests/unit/keywords/gcc.test.ts, tests/integration/ai-gateway.test.ts, tests/monitoring/extension-sync.test.ts, tests/integration/d1-migration-rehearsal.test.ts, tests/integration/logging.test.ts</files>
  <read_first>
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 1: Truth-Locked Interviewer Eval Harness, lines 774-856)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 3: Hindi/Hinglish Transliteration, lines 403-450)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern: GCC Keyword Dictionary, lines 858-908)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 1: Cloudflare AI Gateway Semantic Caching, lines 299-341)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 2: Manifest V3 Browser Extension, lines 343-401)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern: D1 Migration Rehearsal, lines 704-716)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Runtime State Inventory, lines 704-716)
  </read_first>
  <action>
Create all Vitest unit/integration test files per VALIDATION.md Wave 0:

1. tests/eval/interviewer-eval.test.ts (REQ-ADV-001):
   - Import { runInterviewerEval, EvalCaseSchema, EVAL_DATASET } from '@/lib/ai/interviewer-eval'
   - Mock interviewerFn that returns known InterviewOutput
   - Test: runInterviewerEval with mock returns EvalReport with factualAccuracy, fabricationRate
   - Test: EVAL_DATASET has ≥50 cases with expectedFacts and forbiddenPatterns
   - Test: Factual accuracy ≥0.8 passes, <0.8 fails
   - Test: Fabrication rate <0.05 passes, ≥0.05 fails

2. tests/unit/keywords/hinglish.test.ts (REQ-ADV-003):
   - Import { normalizeHinglishToEnglish, expandKeywordsWithHinglish } from '@/lib/utils/transliteration'
   - Test: "pure English text" → returns unchanged (Pitfall 3 fix)
   - Test: "काम" (Devanagari) → "work"
   - Test: "kaam" (Hinglish) → "work"
   - Test: "project lead kiya" → "project lead" + "led project"
   - Test: expandKeywordsWithHinglish adds Devanagari + ITRANS variants, no duplicates

3. tests/unit/keywords/gcc.test.ts (REQ-ADV-004):
   - Import { getGCCKeywords, KEYWORD_PACKS, GCC_KEYWORDS } from '@/lib/keywords/gcc'
   - Test: getGCCKeywords() returns ≥50 items
   - Test: GCC_KEYWORDS has 5 categories (roles, requirements, compensation, tech, softSkills) each ≥10 terms
   - **CRITICAL: Test KEYWORD_PACKS.gcc.keywords = [...INDIAN_KEYWORDS, ...getGCCKeywords()] (augmentation not replacement)**
   - Test: KEYWORD_PACKS.gcc.keywords.length > KEYWORD_PACKS.indian.keywords.length
   - Test: No duplicates (Set size === array length)

4. tests/integration/ai-gateway.test.ts (REQ-ADV-005):
   - Import { tailorWithGateway } from '@/lib/ai/gateway'
   - Mock env.AI.gateway().run()
   - Test: tailorWithGateway called with correct cache key format (includes resume+JD+tone+modelVersion)
   - Test: gateway options skipCache: false, cacheTtl: 3600
   - Test: returns parsed TailorOutputSchema

5. tests/monitoring/extension-sync.test.ts (REQ-ADV-002):
   - Mock webextension-polyfill browser APIs (storage, alarms, notifications)
   - Mock fetch for /api/monitoring/sync
   - Test: alarm fires → scrapes 4 sources → computes drift → sends to API
   - Test: background.ts registers alarm on onInstalled AND onStartup (Pitfall 2 fix)
   - Test: scheduled worker handler processes all enabled configs from D1

6. tests/integration/d1-migration-rehearsal.test.ts (REQ-INFRA-002):
   - Use @cloudflare/vitest-plugin D1 binding
   - Apply migrations 0001, 0002, then 0003_monitoring.sql
   - Test: monitoring_configs and monitoring_drift tables created with indexes
   - Test: rehearsal script add-column → backfill → verify → rollback (table rebuild)
   - Test: zero data loss after rehearsal

7. tests/integration/logging.test.ts (REQ-INFRA-003):
   - Import { loggingMiddleware } from '@/middleware/logging'
   - Mock request with/without Authorization header
   - Test: log output is valid JSON with requestId, pass_hash, durationMs
   - Test: pass_hash is 16-char SHA-256 prefix or 'anonymous'
   - Test: NO resume/JD text in logs (privacy)
   - Test: middleware applied to tailor and sync endpoints
  </action>
  <verify>
    <automated>npm run test:unit -- tests/eval/interviewer-eval.test.ts tests/unit/keywords/hinglish.test.ts tests/unit/keywords/gcc.test.ts tests/integration/ai-gateway.test.ts tests/monitoring/extension-sync.test.ts tests/integration/d1-migration-rehearsal.test.ts tests/integration/logging.test.ts</automated>
  </verify>
  <acceptance_criteria>
    - All 7 Vitest test files created with proper imports and test structure
    - Each file has at least the minimum lines specified in must_haves
    - Tests follow project conventions (describe/it, expect from vitest)
    - Run command shows all tests initially FAIL (RED state - implementation not yet done)
    - GCC augmentation test explicitly verifies KEYWORD_PACKS.gcc is additive union
  </acceptance_criteria>
  <done>
All 7 Vitest test files created, all tests initially fail (RED), ready for implementation
  </done>
</task>

<task type="auto">
  <name>Task 2: Create E2E Test Files (Playwright)</name>
  <files>tests/e2e/accessibility/audit.spec.ts, tests/e2e/seo-sharing.spec.ts, tests/e2e/ui-polish.spec.ts, tests/e2e/production-gate.spec.ts</files>
  <read_first>
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 5: axe-core Playwright WCAG 2.1 AA, lines 522-589)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 6: SEO/Sharing Polish, lines 910-965)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pitfall 6: axe-core False Negatives on Dynamic Islands, lines 752-756)
    @playwright.config.ts
    @src/pages/index.astro
  </read_first>
  <action>
Create all Playwright E2E test files per VALIDATION.md Wave 0:

1. tests/e2e/accessibility/audit.spec.ts (REQ-ADV-006, REQ-A11Y-002):
   - Import { test, expect } from '@playwright/test', { AxeBuilder } from '@axe-core/playwright'
   - PAGES_TO_AUDIT = ['/', '/about', '/contact', '/pricing', '/privacy', '/terms', '/refund', '/dashboard', '/paid-mode']
   - For each page: test with goto → waitForLoadState('networkidle') → waitForSelector('[data-island]') → AxeBuilder.withTags(['wcag2a','wcag2aa']).analyze()
   - expect(results.violations).toHaveLength(0)
   - Additional tests: focus order, live regions, ARIA landmarks, form labels

2. tests/e2e/seo-sharing.spec.ts (SEO Polish):
   - Test each page: meta description, OG tags, Twitter cards, canonical URL, JSON-LD
   - Test robots.txt at /robots.txt with Sitemap reference
   - Test sitemap.xml accessible and valid XML
   - Test JSON-LD structured data parses correctly

3. tests/e2e/ui-polish.spec.ts (UI Polish):
   - Test: KnockoutQuiz subtitle "Answer these 5 questions" appears exactly once
   - Test: ₹49 pill in header is <a href="#paid-mode"> with smooth scroll
   - Test: Loading states (skeleton/spinner) visible during async operations
   - Test: Error states display with retry button
   - Test: Mobile (375px) no horizontal overflow, touch targets ≥44px
   - Test: Desktop (1440px) proper spacing, no overlap

4. tests/e2e/production-gate.spec.ts (Full E2E Gate):
   - Home page loads, all free mode sections render, header pill clickable, footer links work
   - 6 compliance pages: 200 OK, content from siteConfig, SEO tags verified
   - Free mode: PDF upload → text extraction → ATS X-Ray → keyword match → quiz → slop → consistency → prompt → export
   - Paid mode UI: header pill → scroll → Magic Pass modal → Razorpay (test mode) → Turnstile → Tone selector → Interviewer → Diff → Pack
   - Keyboard accessibility: Tab through all elements, focus visible, Enter/Space activates, Escape closes modals, aria-live
   - Zero console errors: page.on('console') collector asserts errors.length === 0
  </action>
  <verify>
    <automated>npm run test:e2e -- tests/e2e/accessibility/audit.spec.ts tests/e2e/seo-sharing.spec.ts tests/e2e/ui-polish.spec.ts tests/e2e/production-gate.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - All 4 Playwright test files created with proper test structure
    - Each file has at least the minimum lines specified in must_haves
    - Tests follow project conventions (test/describe, expect from @playwright/test)
    - Run command shows all tests initially FAIL (RED state - implementation not yet done)
    - Accessibility tests include waitForSelector('[data-island]') for island hydration (Pitfall 6)
  </acceptance_criteria>
  <done>
All 4 Playwright E2E test files created, all tests initially fail (RED), ready for implementation
  </done>
</task>

<task type="auto">
  <name>Task 3: Create k6 Load Test Script</name>
  <files>scripts/load-test.js</files>
  <read_first>
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 4: k6 Load Test, lines 452-520)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pitfall 5: k6 Test Fails Due to Turnstile Blocking, lines 746-750)
  </read_first>
  <action>
Create k6 load test script per REQ-ADV-007 (Wave 0 requirement):

1. scripts/load-test.js:
   - options: scenarios.paid_tailor_flow with ramping-vus executor
   - stages: 2m ramp to 20 VUs, 5m sustained 100 VUs, 2m ramp down
   - thresholds:
     * http_req_failed: ['rate<0.01']
     * http_req_duration: ['p(95)<5000']
     * 'http_req_duration{endpoint:tailor}': ['p(95)<5000']
     * 'http_req_duration{endpoint:payment}': ['p(95)<3000']
     * checks: ['rate>0.99']
   - BASE_URL from __ENV.BASE_URL
   - MAGIC_PASS from __ENV.MAGIC_PASS
   - TURNSTILE_TOKEN from __ENV.TURNSTILE_TOKEN (or document TURNSTILE_BYPASS_TEST)
   - SAMPLE_RESUME (15KB realistic), SAMPLE_JD (10KB realistic)
   - Default function: GET /api/pass/status → POST /api/ai/tailor → check creditsRemaining
   - Tag requests with endpoint for threshold granularity
  </action>
  <verify>
    <automated>k6 run --vus 1 --duration 10s scripts/load-test.js</automated>
  </verify>
  <acceptance_criteria>
    - scripts/load-test.js exports options with ramping-vus and all 5 thresholds
    - Stages: 2m→20, 5m→100, 2m→0 with gracefulRampDown: 30s
    - Thresholds include tagged metrics for tailor and payment endpoints
    - Uses __ENV.BASE_URL, __ENV.MAGIC_PASS, __ENV.TURNSTILE_TOKEN
    - SAMPLE_RESUME ~15KB, SAMPLE_JD ~10KB realistic content
    - Dry run (1 VU, 10s) completes without errors
  </acceptance_criteria>
  <done>
k6 load test script created with all thresholds, dry run passes
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Test Files → Implementation | Tests define expected behavior before code exists |
| k6 Script → Staging/Production | Load test targets live endpoints (run only against staging) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-3-W0-01 | Spoofing | Test Magic Pass in load test | mitigate | Test pass only in staging; high credits obvious |
| T-3-W0-02 | Tampering | Test file modifications | accept | Tests in version control; CI runs fresh |
| T-3-W0-03 | Repudiation | Missing test coverage | mitigate | VALIDATION.md Wave 0 lists all required files |
| T-3-W0-04 | Information Disclosure | Test data in repo | mitigate | Use realistic but synthetic test data only |
| T-3-W0-05 | Denial of Service | k6 against production | mitigate | Document: only run against staging |
</threat_model>

<verification>
- npm run test:unit shows all 7 Vitest files fail (RED)
- npm run test:e2e shows all 4 Playwright files fail (RED)
- k6 dry run passes
- All 11 Wave 0 test files + load-test.js exist
</verification>

<success_criteria>
- All 11 test files from VALIDATION.md Wave 0 list created
- scripts/load-test.js created with proper thresholds
- All tests initially fail (RED state) — ready for implementation to make them pass
- GCC augmentation test explicitly verifies additive union behavior
- Accessibility tests include island hydration wait
</success_criteria>

<output>
Create .planning/phases/03-advanced-ai-polish-weeks-9-12/03-00-SUMMARY.md when done
</output>