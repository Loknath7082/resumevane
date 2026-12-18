---
phase: 02-paid-mode-launch-weeks-5-8
plan: 00
type: execute
wave: 0
depends_on: []
files_modified:
  - tests/crypto/magicPass.test.ts
  - tests/crypto/timing-safe.test.ts
  - tests/payment/create-order.test.ts
  - tests/payment/webhook.test.ts
  - tests/payment/webhook-raw-body.test.ts
  - tests/db/credit-deduction.test.ts
  - tests/api/pass-status.test.ts
  - tests/api/ai-tailor.test.ts
  - tests/api/ai-tailor-payload.test.ts
  - tests/ai/prompt-template.test.ts
  - tests/ai/structured-output.test.ts
  - tests/ai/tone-profiles.test.ts
  - tests/ai/interviewer.test.ts
  - tests/algorithms/humanizer.test.ts
  - tests/diff/side-by-side.test.ts
  - tests/ai/pack-generation.test.ts
  - tests/observability/logging.test.ts
  - tests/e2e/paid-flow-a11y.spec.ts
  - vitest.config.ts
  - tests/setup.ts
  - CHANGELOG.md
autonomous: true
requirements:
  - REQ-PAID-001
  - REQ-PAID-002
  - REQ-PAID-003
  - REQ-PAID-004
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
  - REQ-SEC-005
  - REQ-SEC-006
  - REQ-A11Y-001
  - REQ-A11Y-002
  - REQ-INFRA-003
  - REQ-ENG-001
must_haves:
  truths:
    - "All 20 Wave 0 test files exist before implementation begins"
    - "Each test file maps to a specific requirement and can run independently"
    - "Test config supports D1, Rate Limiter, and AI bindings via Miniflare"
  artifacts:
    - path: "tests/crypto/magicPass.test.ts"
      provides: "Tests for generateMagicPass, hashPass, verifyPassHash"
      exports: []
    - path: "tests/crypto/timing-safe.test.ts"
      provides: "Tests for constant-time SHA-256 comparison"
      exports: []
    - path: "tests/payment/create-order.test.ts"
      provides: "Tests for Razorpay order creation with 4900 paise"
      exports: []
    - path: "tests/payment/webhook.test.ts"
      provides: "Tests for webhook HMAC verification and idempotency"
      exports: []
    - path: "tests/payment/webhook-raw-body.test.ts"
      provides: "Tests for raw body capture before parsing"
      exports: []
    - path: "tests/db/credit-deduction.test.ts"
      provides: "Tests for atomic credit deduction (race condition)"
      exports: []
    - path: "tests/api/pass-status.test.ts"
      provides: "Tests for GET /api/pass/status endpoint"
      exports: []
    - path: "tests/api/ai-tailor.test.ts"
      provides: "Tests for full tailor endpoint chain"
      exports: []
    - path: "tests/api/ai-tailor-payload.test.ts"
      provides: "Tests for 413 on oversized payloads"
      exports: []
    - path: "tests/ai/prompt-template.test.ts"
      provides: "Tests for XML-delimited prompt construction"
      exports: []
    - path: "tests/ai/structured-output.test.ts"
      provides: "Tests for strict JSON Schema output validation"
      exports: []
    - path: "tests/ai/tone-profiles.test.ts"
      provides: "Tests for 3 tone profiles affecting output"
      exports: []
    - path: "tests/ai/interviewer.test.ts"
      provides: "Tests for interviewer question generation and fact extraction"
      exports: []
    - path: "tests/algorithms/humanizer.test.ts"
      provides: "Tests for 7-signal Zero-Jargon Humanizer"
      exports: []
    - path: "tests/diff/side-by-side.test.ts"
      provides: "Tests for jsdiff bullet-level Accept/Reject"
      exports: []
    - path: "tests/ai/pack-generation.test.ts"
      provides: "Tests for 4-artifact application pack generation"
      exports: []
    - path: "tests/observability/logging.test.ts"
      provides: "Tests for structured JSON logging"
      exports: []
    - path: "tests/e2e/paid-flow-a11y.spec.ts"
      provides: "Playwright E2E tests for keyboard accessibility and aria-live"
      exports: []
    - path: "vitest.config.ts"
      provides: "Vitest config with @cloudflare/vitest-plugin, D1, Rate Limiter, AI bindings"
      exports: []
    - path: "tests/setup.ts"
      provides: "Test setup with applyD1Migrations for Phase 2 migrations"
      exports: []
  key_links:
    - from: "vitest.config.ts"
      to: "tests/setup.ts"
      via: "includes setup file for D1 migrations"
      pattern: "setupFiles"
    - from: "tests/setup.ts"
      to: "migrations/0001_passes.sql"
      via: "applies Phase 2 migrations for test DB"
      pattern: "applyD1Migrations"
---

<objective>
Create all 20 Wave 0 test files + vitest config + test setup before any implementation begins. This is required for Nyquist compliance — tests must exist before code.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Validation Architecture, lines 1400-1460)
@.planning/phases/02-paid-mode-launch-weeks-5-8/VALIDATION.md

# Phase 1 test patterns to follow:
@.planning/phases/01-foundation-free-mode-core/ (check for existing test files)
@vitest.config.ts (if exists from Phase 1)
</context>

<tasks>

<task type="auto">
  <name>Task 1: Create vitest.config.ts with Cloudflare bindings</name>
  <files>
    vitest.config.ts
  </files>
  <read_first>
    vitest.config.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Validation Architecture, lines 1400-1410)
    package.json
  </read_first>
  <action>
    Create vitest.config.ts with @cloudflare/vitest-plugin configuration:

    1. Import: import { defineConfig } from 'vitest/config'; import { cloudflare } from '@cloudflare/vitest-plugin'
    2. Configure cloudflare plugin with:
       - D1: applyD1Migrations from migrations/0001_passes.sql, 0002_payments.sql
       - KV: SESSIONS namespace
       - Rate Limiter: RATE_LIMITER binding with simple: { limit: 2, period: 60 }
       - AI: env.AI binding for Workers AI
    3. Test environment: node (for Cloudflare Workers)
    4. Include: tests/**/*.test.ts
    5. Setup file: tests/setup.ts
    6. Test timeout: 30000ms (AI calls may take time)
    7. Pool: threads (for parallel test execution)

    Follow 02-RESEARCH.md Validation Architecture. If Phase 1 has vitest.config.ts, extend it.
  </action>
  <verify>
    <automated>grep -n "cloudflare" vitest.config.ts && grep -n "applyD1Migrations" vitest.config.ts && grep -n "RATE_LIMITER" vitest.config.ts && grep -n "setupFiles.*tests/setup" vitest.config.ts && echo "Vitest config with Cloudflare bindings created"</automated>
  </verify>
  <acceptance_criteria>
    - vitest.config.ts uses @cloudflare/vitest-plugin
    - D1 migrations applied via applyD1Migrations
    - Rate Limiter binding configured
    - AI binding configured
    - Setup file points to tests/setup.ts
    - npm run test:unit runs without config errors
  </acceptance_criteria>
  <done>
    Vitest config created with Cloudflare Workers bindings for D1, KV, Rate Limiter, AI
  </done>
</task>

<task type="auto">
  <name>Task 2: Create tests/setup.ts with D1 migration setup</name>
  <files>
    tests/setup.ts
  </files>
  <read_first>
    tests/setup.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Validation Architecture, lines 1458-1460)
    migrations/0001_passes.sql
    migrations/0002_payments.sql
  </read_first>
  <action>
    Create tests/setup.ts for test environment initialization:

    1. Import: import { applyD1Migrations } from '@cloudflare/vitest-plugin'
    2. Export setup function that applies Phase 2 migrations:
       await applyD1Migrations(env.DB, [
         { path: './migrations/0001_passes.sql' },
         { path: './migrations/0002_payments.sql' }
       ])
    3. Set up global test utilities (mock env, helpers)
    4. Configure test cleanup (if needed)

    This runs before each test file. Migrations must match 02-01 plan exactly.
  </action>
  <verify>
    <automated>grep -n "applyD1Migrations" tests/setup.ts && grep -n "0001_passes" tests/setup.ts && grep -n "0002_payments" tests/setup.ts && echo "Test setup with D1 migrations created"</automated>
  </verify>
  <acceptance_criteria>
    - tests/setup.ts imports applyD1Migrations
    - Applies both Phase 2 migrations in order
    - Exports setup function for vitest
    - No TypeScript errors
  </acceptance_criteria>
  <done>
    Test setup created with D1 migration application for Phase 2 schema
  </done>
</task>

<task type="auto">
  <name>Task 3: Create crypto tests (magicPass + timing-safe)</name>
  <files>
    tests/crypto/magicPass.test.ts
    tests/crypto/timing-safe.test.ts
  </files>
  <read_first>
    tests/crypto/magicPass.test.ts
    tests/crypto/timing-safe.test.ts
    src/lib/crypto/magicPass.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 1)
  </read_first>
  <action>
    Create two test files:

    **tests/crypto/magicPass.test.ts** (covers REQ-PAID-003):
    - generateMagicPass returns { pass: string (UUID), hash: string (64-char hex) }
    - hashPass(pass) returns same hash as generateMagicPass
    - Pass is valid UUID v4 format
    - Hash is 64-character lowercase hex string

    **tests/crypto/timing-safe.test.ts** (covers REQ-SEC-005):
    - verifyPassHash returns true for identical hashes
    - verifyPassHash returns false for different hashes
    - verifyPassHash returns false for different-length inputs (no throw)
    - verifyPassHash uses timingSafeEqual internally (spy on crypto.timingSafeEqual)
    - Constant-time property: same execution time for match/mismatch (statistical)

    Use vitest with describe/it. Mock crypto.subtle.digest if needed for determinism.
  </action>
  <verify>
    <automated>grep -n "generateMagicPass\|hashPass\|verifyPassHash" tests/crypto/magicPass.test.ts && grep -n "timingSafeEqual" tests/crypto/timing-safe.test.ts && echo "Crypto tests created"</automated>
  </verify>
  <acceptance_criteria>
    - Both test files exist with describe/it blocks
    - Tests cover all exports from magicPass.ts
    - timing-safe tests verify constant-time behavior
    - npm run test:unit passes for these files
  </acceptance_criteria>
  <done>
    Crypto tests for Magic Pass generation and constant-time comparison created
  </done>
</task>

<task type="auto">
  <name>Task 4: Create payment tests (create-order, webhook, raw-body)</name>
  <files>
    tests/payment/create-order.test.ts
    tests/payment/webhook.test.ts
    tests/payment/webhook-raw-body.test.ts
  </files>
  <read_first>
    tests/payment/create-order.test.ts
    tests/payment/webhook.test.ts
    tests/payment/webhook-raw-body.test.ts
    src/lib/payments/razorpay.ts
    src/lib/payments/webhookUtils.ts
    src/pages/api/payment/webhook.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Pattern 2)
  </read_first>
  <action>
    Create three test files:

    **tests/payment/create-order.test.ts** (covers REQ-PAID-001):
    - createOrder called with receipt returns order with amount: 4900, currency: "INR"
    - Amount is hardcoded (not from parameter)
    - Notes include product: "resumevane_magic_pass", credits: "7"

    **tests/payment/webhook.test.ts** (covers REQ-PAID-002):
    - verifyWebhook returns true for valid signature
    - verifyWebhook returns false for tampered body
    - Webhook handler: duplicate razorpay_payment_id returns 200 "OK" (idempotent)
    - Webhook handler: payment.status === "captured" → inserts pass, returns { pass, credits: 7 }
    - Webhook handler: payment.status === "failed" → returns 200, no pass issued

    **tests/payment/webhook-raw-body.test.ts** (covers REQ-SEC-006):
    - Webhook route has export const prerender = false
    - request.text() called before any JSON parsing
    - Raw body passed to verifyWebhook unchanged

    Mock Razorpay SDK and D1 bindings using Miniflare test helpers.
  </action>
  <verify>
    <automated>grep -n "amount.*4900" tests/payment/create-order.test.ts && grep -n "idempotent\|razorpay_payment_id" tests/payment/webhook.test.ts && grep -n "prerender.*false\|request.text()" tests/payment/webhook-raw-body.test.ts && echo "Payment tests created"</automated>
  </verify>
  <acceptance_criteria>
    - All three test files exist with relevant test cases
    - Tests use mocked Razorpay and D1
    - Raw body test verifies prerender=false and request.text() ordering
    - npm run test:unit passes for these files
  </acceptance_criteria>
  <done>
    Payment tests for order creation, webhook HMAC/idempotency, and raw body capture created
  </done>
</task>

<task type="auto">
  <name>Task 5: Create DB and API tests (credit-deduction, pass-status, ai-tailor, payload)</name>
  <files>
    tests/db/credit-deduction.test.ts
    tests/api/pass-status.test.ts
    tests/api/ai-tailor.test.ts
    tests/api/ai-tailor-payload.test.ts
  </files>
  <read_first>
    tests/db/credit-deduction.test.ts
    tests/api/pass-status.test.ts
    tests/api/ai-tailor.test.ts
    tests/api/ai-tailor-payload.test.ts
    src/middleware/auth.ts
    src/pages/api/pass/status.ts
    src/pages/api/ai/tailor.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Patterns 5, 6)
  </read_first>
  <action>
    Create four test files:

    **tests/db/credit-deduction.test.ts** (covers REQ-PAID-008):
    - UPDATE ... WHERE credits > 0 RETURNING credits decrements by 1
    - Concurrent requests: only 1 succeeds per available credit (race condition test)
    - Zero credits: UPDATE returns empty results → 402

    **tests/api/pass-status.test.ts** (covers REQ-PAID-004):
    - Valid pass hash returns 200 with { credits, expiresAt }
    - Invalid/expired pass returns 401
    - Missing auth header returns 401

    **tests/api/ai-tailor.test.ts** (covers REQ-PAID-006, 007, 010):
    - Full chain: Turnstile → Rate Limit → Auth → Credit → AI → Response
    - Missing Turnstile token → 403
    - Rate limited (3rd request in 60s) → 429 with Retry-After
    - Invalid pass → 401
    - Zero credits → 402
    - Valid request → 200 with TailorResponse + credits
    - AI response validates against TailorOutputSchema

    **tests/api/ai-tailor-payload.test.ts** (covers REQ-PAID-007):
    - Resume > 15KB → 413
    - JD > 10KB → 413
    - Total payload > 30KB → 413

    Use Miniflare for D1, KV, Rate Limiter bindings. Mock AI provider.
  </action>
  <verify>
    <automated>grep -n "RETURNING credits" tests/db/credit-deduction.test.ts && grep -n "401\|402\|403\|429" tests/api/ai-tailor.test.ts && grep -n "413" tests/api/ai-tailor-payload.test.ts && echo "DB and API tests created"</automated>
  </verify>
  <acceptance_criteria>
    - All four test files exist with integration test cases
    - Credit deduction test includes concurrent race condition test
    - AI tailor test covers full middleware chain
    - Payload tests verify 413 boundaries
    - npm run test:unit passes for these files
  </acceptance_criteria>
  <done>
    DB and API tests for credit deduction, pass status, tailor endpoint, and payload caps created
  </done>
</task>

<task type="auto">
  <name>Task 6: Create AI tests (prompt-template, structured-output, tone-profiles, interviewer, humanizer, diff, pack)</name>
  <files>
    tests/ai/prompt-template.test.ts
    tests/ai/structured-output.test.ts
    tests/ai/tone-profiles.test.ts
    tests/ai/interviewer.test.ts
    tests/algorithms/humanizer.test.ts
    tests/diff/side-by-side.test.ts
    tests/ai/pack-generation.test.ts
  </files>
  <read_first>
    tests/ai/prompt-template.test.ts
    tests/ai/structured-output.test.ts
    tests/ai/tone-profiles.test.ts
    tests/ai/interviewer.test.ts
    tests/algorithms/humanizer.test.ts
    tests/diff/side-by-side.test.ts
    tests/ai/pack-generation.test.ts
    src/lib/ai/promptTemplates.ts
    src/lib/ai/tailorSchema.ts
    src/lib/ai/interviewerSchema.ts
    src/lib/ai/packSchema.ts
    src/lib/algorithms/slopRules.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (Patterns 6, 7, 8, 9, 10)
  </read_first>
  <action>
    Create seven test files:

    **tests/ai/prompt-template.test.ts** (covers REQ-PAID-009):
    - buildTailorPrompt includes <resume>, <job_description>, <tone>, <verified_facts> delimiters
    - XML delimiters properly escaped (no injection)
    - buildInterviewPrompt includes <system>, <resume>, <job_description>
    - buildFactExtractionPrompt includes <system>, <answers>

    **tests/ai/structured-output.test.ts** (covers REQ-PAID-010):
    - toJSONSchema produces valid JSON Schema with strict: true
    - Workers AI format: { type: "json_schema", json_schema: { name, schema, strict: true } }
    - OpenAI format: { type: "json_schema", strict: true, schema: {...} }
    - Schema matches TailorOutputSchema exactly

    **tests/ai/tone-profiles.test.ts** (covers REQ-PAID-011):
    - TONE_PROFILES has fresher, junior, senior keys
    - Each profile has distinct non-empty string
    - buildTailorPrompt injects correct profile for each tone

    **tests/ai/interviewer.test.ts** (covers REQ-PAID-012):
    - InterviewQuestionsSchema: 3 questions with id, question, field (enum), context
    - Field enum values: metric, scope, tech_stack, outcome, timeline
    - InterviewAnswersSchema extracts extractedFact
    - InterviewFactsSchema has confidence scores

    **tests/algorithms/humanizer.test.ts** (covers REQ-PAID-013):
    - humanizeText removes em-dashes (— → ", ")
    - humanizeText removes buzzwords (spearheaded, leveraged, etc.)
    - humanizeText fixes reveal bridges ("not just X but Y" → "X and Y")
    - humanizeText removes staged openers
    - humanizeText breaks forced triads
    - humanizeText deflates inflated verbs
    - Output passes detectSlop with zero flags

    **tests/diff/side-by-side.test.ts** (covers REQ-PAID-014):
    - computeBulletDiffs uses diffWords for word-level granularity
    - handleAccept replaces original with tailored
    - handleReject keeps original
    - applyPatch works for Accept action

    **tests/ai/pack-generation.test.ts** (covers REQ-PAID-015):
    - ApplicationPackSchema has 4 artifacts with correct structure
    - LinkedIn sync: headline ≤220, about ≤2600
    - Cold DM: subject ≤100, body ≤500, cta ≤50
    - Interview Q&A: exactly 5 items with question/answer

    Mock AI calls; test schema validation and transformation logic.
  </action>
  <verify>
    <automated>grep -n "<resume>\|<job_description>\|<tone>\|<verified_facts>" tests/ai/prompt-template.test.ts && grep -n "strict.*true" tests/ai/structured-output.test.ts && grep -n "fresher\|junior\|senior" tests/ai/tone-profiles.test.ts && grep -n "humanizeText" tests/algorithms/humanizer.test.ts && grep -n "diffWords\|applyPatch" tests/diff/side-by-side.test.ts && grep -n "linkedInSync\|coldDM\|interviewQA" tests/ai/pack-generation.test.ts && echo "AI tests created"</automated>
  </verify>
  <acceptance_criteria>
    - All seven test files exist with unit test cases
    - Prompt tests verify XML delimiters
    - Structured output tests verify strict: true formats
    - Humanizer tests cover all 7 signals
    - Diff tests use jsdiff diffWords and applyPatch
    - Pack tests verify all 4 artifacts with limits
    - npm run test:unit passes for these files
  </acceptance_criteria>
  <done>
    AI tests for prompts, structured output, tone profiles, interviewer, humanizer, diff, and pack created
  </done>
</task>

<task type="auto">
  <name>Task 7: Create observability and E2E accessibility tests</name>
  <files>
    tests/observability/logging.test.ts
    tests/e2e/paid-flow-a11y.spec.ts
  </files>
  <read_first>
    tests/observability/logging.test.ts
    tests/e2e/paid-flow-a11y.spec.ts
    .planning/phases/02-paid-mode-launch-weeks-5-8/02-RESEARCH.md (REQ-INFRA-003, REQ-A11Y-001, REQ-A11Y-002)
  </read_first>
  <action>
    Create two test files:

    **tests/observability/logging.test.ts** (covers REQ-INFRA-003):
    - Structured JSON logs produced for API requests
    - Logs include: timestamp, level, requestId, method, path, status, duration
    - No sensitive data in logs (no raw pass, no resume/JD text)
    - Tail Workers configuration present in cloudflare.config.ts

    **tests/e2e/paid-flow-a11y.spec.ts** (covers REQ-A11Y-001, REQ-A11Y-002):
    - Playwright test configuration
    - Test: Tab navigation reaches all interactive elements in paid flow
    - Test: Focus visible outlines present (3:1 contrast)
    - Test: aria-live regions announce dynamic content (questions, diff, pack ready)
    - Test: MagicPassModal focus trap works
    - Test: ToneSelector radio group keyboard navigation (arrows, Enter)
    - Test: EvidenceInterviewer textarea + submit accessible
    - Test: SideBySideDiff Accept/Reject buttons keyboard accessible
    - Test: PackDownloader download buttons keyboard accessible
    - Use axe-core for automated accessibility scanning

    Note: E2E tests run against preview deployment URL (set via PLAYWRIGHT_BASE_URL env).
  </action>
  <verify>
    <automated>grep -n "structured.*json\|timestamp\|requestId" tests/observability/logging.test.ts && grep -n "focus\|aria-live\|Tab\|axe" tests/e2e/paid-flow-a11y.spec.ts && echo "Observability and a11y tests created"</automated>
  </verify>
  <acceptance_criteria>
    - Logging test verifies structured JSON format and no sensitive data
    - E2E a11y test uses Playwright + axe-core
    - Tests cover all paid mode interactive components
    - Focus trap, live regions, keyboard navigation verified
    - npm run test:unit passes for logging; npm run test:e2e runs a11y spec
  </acceptance_criteria>
  <done>
    Observability logging tests and Playwright E2E accessibility tests created
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Test → Test DB | Miniflare D1 — isolated per test run |
| Test → Mock AI | Controlled mock responses — no external calls |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-02-W0-1 | Tampering | Test pollution between runs | mitigate | Miniflare isolates D1/KV per test; cleanup in afterEach |

</threat_model>

<verification>
- npm run test:unit — all 20 test files pass
- npm run test — full suite (unit + integration) passes
- vitest.config.ts correctly configures Cloudflare bindings
- tests/setup.ts applies both migrations
- No test depends on implementation (tests written against interfaces/schemas)
</verification>

<success_criteria>
- All 20 Wave 0 test files created (per RESEARCH.md lines 1439-1460)
- vitest.config.ts with @cloudflare/vitest-plugin, D1, Rate Limiter, AI bindings
- tests/setup.ts with applyD1Migrations for both Phase 2 migrations
- npm run test:unit passes (tests fail initially — RED phase)
- CHANGELOG.md updated
</success_criteria>

<output>
Create .planning/phases/02-paid-mode-launch-weeks-5-8/02-00-SUMMARY.md when done
</output>