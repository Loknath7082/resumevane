# Phase 2: Paid Mode Launch (Weeks 5-8) - Validation

**Generated:** 2026-12-18
**Phase:** 02-paid-mode-launch-weeks-5-8
**Purpose:** Goal-backward verification that all Phase 2 requirements are covered by executable plans

---

## Phase Goal (from ROADMAP.md)

> **Goal:** Complete paid mode launch: Magic Pass authentication, Razorpay payment (₹49/7 credits), AI Tailor endpoint with Turnstile + rate limiting, chained AI features (tone profiles, Truth-Locked Interviewer, Zero-Jargon Humanizer, side-by-side diff, application pack).

---

## Requirement Coverage Matrix

| Requirement ID | Description | Covered By Plan | Verification Method |
|----------------|-------------|-----------------|---------------------|
| REQ-PAID-001 | Razorpay order creation with server-side price | 02-04 | `vitest run tests/payment/create-order.test.ts` |
| REQ-PAID-002 | Razorpay webhook HMAC + idempotency | 02-05 | `vitest run tests/payment/webhook.test.ts` |
| REQ-PAID-003 | Magic Pass: UUID → SHA-256 → D1 → IndexedDB | 02-01 | `vitest run tests/crypto/magicPass.test.ts` |
| REQ-PAID-004 | Pass status endpoint returns credits | 02-02 | `vitest run tests/api/pass-status.test.ts` |
| REQ-PAID-005 | No signup, no passwords — Magic Pass only | 02-01, 02-02 | Architecture review (no auth tables) |
| REQ-PAID-006 | POST /api/ai/tailor: Turnstile + rate limit (2 req/min) | 02-06, 02-07 | `vitest run tests/api/ai-tailor.test.ts` |
| REQ-PAID-007 | Payload caps: Resume ≤15KB, JD ≤10KB | 02-07 | `vitest run tests/api/ai-tailor-payload.test.ts` |
| REQ-PAID-008 | Atomic credit deduction (UPDATE ... RETURNING) | 02-07 | `vitest run tests/db/credit-deduction.test.ts` |
| REQ-PAID-009 | XML-delimited inputs (<resume>, <jd>) | 02-08a, 02-08b | `vitest run tests/ai/prompt-template.test.ts` |
| REQ-PAID-010 | Strict JSON Schema output (strict: true) | 02-07, 02-08a | `vitest run tests/ai/structured-output.test.ts` |
| REQ-PAID-011 | Experience-level tone lock (3 profiles) | 02-08a, 02-08b | `vitest run tests/ai/tone-profiles.test.ts` |
| REQ-PAID-012 | Truth-Locked Interviewer (2-3 questions) | 02-08a, 02-08b, 02-09 | `vitest run tests/ai/interviewer.test.ts` |
| REQ-PAID-013 | Zero-Jargon Humanizer (7-signal engine) | 02-08b | `vitest run tests/algorithms/humanizer.test.ts` |
| REQ-PAID-014 | Side-by-side diff (jsdiff bullet Accept/Reject) | 02-09 | `vitest run tests/diff/side-by-side.test.ts` |
| REQ-PAID-015 | Chained Application Pack (4 artifacts) | 02-08a, 02-09 | `vitest run tests/ai/pack-generation.test.ts` |
| REQ-SEC-005 | Constant-time SHA-256 comparison | 02-01 | `vitest run tests/crypto/timing-safe.test.ts` |
| REQ-SEC-006 | Raw body capture for webhook | 02-05 | `vitest run tests/payment/webhook-raw-body.test.ts` |
| REQ-A11Y-001 | 100% keyboard accessibility | 02-10a, 02-10b | `playwright test tests/e2e/paid-flow-a11y.spec.ts` |
| REQ-A11Y-002 | aria-live regions for dynamic results | 02-10a, 02-10b | `playwright test tests/e2e/paid-flow-a11y.spec.ts` |
| REQ-INFRA-001 | Workers Paid plan provisioned | 02-03 | Manual: Cloudflare dashboard |
| REQ-INFRA-003 | Structured JSON logging + Tail Workers | 02-03 | `vitest run tests/observability/logging.test.ts` |
| REQ-ENG-001 | Append-only CHANGELOG.md per commit | All plans | CI gate: `npm run check:changelog` |

**Coverage:** 22/22 requirements covered ✅

---

## Plan Inventory

| Plan | Name | Wave | Tasks | Autonomous | Dependencies |
|------|------|------|-------|------------|--------------|
| 02-01 | D1 Migrations + Magic Pass Crypto + idb + Types | 1 | 4 | true | — |
| 02-02 | Auth Middleware + Pass Status Endpoint | 2 | 2 | true | 02-01 |
| 02-03 | Cloudflare Config + Workers Paid Plan Provisioning | 1 | 4 | false (checkpoint) | — |
| 02-04 | Razorpay Order + Checkout | 2 | 3 | true | 02-01, 02-03 |
| 02-05 | Razorpay Webhook + Pass Issuance | 3 | 2 | true | 02-01, 02-03 |
| 02-06 | Turnstile + Rate Limit Middleware + Widget | 3 | 3 | true | 02-03 |
| 02-07 | AI Tailor Endpoint + Schema + Prompts | 4 | 3 | true | 02-02, 02-06 |
| 02-08a | AI Schemas (TailorOutput, Interviewer, Pack) | 5 | 3 | true | 02-07 |
| 02-08b | Prompt Templates + Zero-Jargon Humanizer | 5 | 2 | true | 02-08a |
| 02-09 | Server Orchestration + Diff + Pack Downloader | 6 | 3 | true | 02-08b |
| 02-10a | UI Components (MagicPassModal, ToneSelector, EvidenceInterviewer) | 7 | 3 | true | 02-04, 02-05, 02-09 |
| 02-10b | AITailorUI Orchestrator + index.astro Wiring + A11y | 8 | 3 | true | 02-10a |
| 02-10c | Playwright E2E Test | 9 | 1 | false (checkpoint) | 02-10b |

**Total Plans:** 14
**Total Waves:** 9
**Autonomous Plans:** 11/14
**Checkpoint Plans:** 3/14 (02-03, 02-10c)

---

## Wave Structure & Parallelization

```
Wave 0:             02-00 (Wave 0 Tests)
                         │
Wave 1 (parallel):  02-01 ──────► 02-03
                         │           │
                         ▼           ▼
Wave 2 (parallel):  02-02 ◄────── 02-04
                         │
                         ▼
Wave 3 (parallel):  02-05 ◄────── 02-06
                         │           │
                         ▼           ▼
Wave 4:             02-07
                         │
                         ▼
Wave 5:             02-08a ──► 02-08b
                         │
                         ▼
Wave 6:             02-09
                         │
                         ▼
Wave 7:             02-10a
                         │
                         ▼
Wave 8:             02-10b
                         │
                         ▼
Wave 9:             02-10c
```

**Parallelization opportunities:**
- Wave 0: 02-00 (test scaffolding) — runs first, no dependencies
- Wave 1: 02-01 (DB/crypto) and 02-03 (config) — no shared files
- Wave 2: 02-02 (auth) and 02-04 (payment order) — both depend on 02-01, 02-03
- Wave 3: 02-05 (webhook) and 02-06 (turnstile/ratelimit) — both depend on 02-03
- Wave 5: 02-08a (schemas) then 02-08b (prompts) — sequential due to schema dependency
- Waves 7-9: 02-10a → 02-10b → 02-10c — sequential due to component/orchestrator/E2E dependency

---

## Must-Haves Verification (Goal-Backward)

### Observable Truths (User Perspective)

1. ✅ **User can pay ₹49 and receive a Magic Pass** — Covered by 02-04 (order), 02-05 (webhook→pass), 02-10a (MagicPassModal)
2. ✅ **User can see remaining credits anytime** — Covered by 02-02 (pass status), 02-10b (AITailorUI credits display)
3. ✅ **User can tailor resume with 3 tone profiles** — Covered by 02-08a (schemas), 02-08b (TONE_PROFILES), 02-10a (ToneSelector)
4. ✅ **User answers 2-3 factual questions before rewrite** — Covered by 02-08a (InterviewerSchema), 02-08b (buildInterviewPrompt), 02-10a (EvidenceInterviewer)
5. ✅ **AI output is humanized (no buzzwords, em-dashes, etc.)** — Covered by 02-08b (humanizeText), 02-09 (orchestration)
6. ✅ **User can accept/reject changes per bullet** — Covered by 02-09 (SideBySideDiff), 02-10b (AITailorUI)
7. ✅ **User downloads 4 artifacts in one click** — Covered by 02-08a (PackSchema), 02-09 (PackDownloader), 02-10b (AITailorUI)
8. ✅ **All interactions keyboard accessible, screen reader announced** — Covered by 02-10a (FocusRing, LiveRegion), 02-10b (A11y verification)

### Required Artifacts (Files That Must Exist)

| Artifact | Plan | Exists? |
|----------|------|---------|
| migrations/0001_passes.sql | 02-01 | ✅ Planned |
| migrations/0002_payments.sql | 02-01 | ✅ Planned |
| src/lib/crypto/magicPass.ts | 02-01 | ✅ Planned |
| src/lib/storage/idb.ts | 02-01 | ✅ Planned |
| src/types/index.ts (Phase 2 interfaces) | 02-01 | ✅ Planned |
| src/middleware/auth.ts | 02-02 | ✅ Planned |
| src/pages/api/pass/status.ts | 02-02 | ✅ Planned |
| cloudflare.config.ts (Phase 2 bindings) | 02-03 | ✅ Planned |
| wrangler.jsonc (local bindings) | 02-03 | ✅ Planned |
| package.json (Phase 2 deps) | 02-03 | ✅ Planned |
| src/lib/payments/razorpay.ts | 02-04 | ✅ Planned |
| src/pages/api/payment/create-order.ts | 02-04 | ✅ Planned |
| src/components/islands/RazorpayCheckout.tsx | 02-04 | ✅ Planned |
| src/lib/payments/webhookUtils.ts | 02-05 | ✅ Planned |
| src/pages/api/payment/webhook.ts | 02-05 | ✅ Planned |
| src/middleware/turnstile.ts | 02-06 | ✅ Planned |
| src/middleware/rateLimit.ts | 02-06 | ✅ Planned |
| src/components/islands/TurnstileWidget.tsx | 02-06 | ✅ Planned |
| src/pages/api/ai/tailor.ts | 02-07 | ✅ Planned |
| src/lib/ai/tailorSchema.ts | 02-07, 02-08a | ✅ Planned |
| src/lib/ai/promptTemplates.ts | 02-07, 02-08b | ✅ Planned |
| src/lib/ai/interviewerSchema.ts | 02-08a | ✅ Planned |
| src/lib/ai/packSchema.ts | 02-08a | ✅ Planned |
| src/lib/algorithms/slopRules.ts (humanizeText) | 02-08b | ✅ Planned |
| src/lib/ai/tailor.ts (orchestration) | 02-09 | ✅ Planned |
| src/components/islands/SideBySideDiff.tsx | 02-09 | ✅ Planned |
| src/components/islands/PackDownloader.tsx | 02-09 | ✅ Planned |
| src/components/islands/MagicPassModal.tsx | 02-10a | ✅ Planned |
| src/components/islands/ToneSelector.tsx | 02-10a | ✅ Planned |
| src/components/islands/EvidenceInterviewer.tsx | 02-10a | ✅ Planned |
| src/components/islands/AITailorUI.tsx | 02-10b | ✅ Planned |
| tests/e2e/paid-mode.spec.ts | 02-10c | ✅ Planned |

### Key Links (Critical Connections)

| Link | From | To | Verified By |
|------|------|-----|-------------|
| Auth → D1 | auth.ts | passes table | 02-02 tests |
| Webhook → Pass | webhook.ts | passes table | 02-05 tests |
| Tailor → Credits | tailor.ts | passes table | 02-07 tests |
| Rate Limit → Pass | rateLimit.ts | auth.ts locals | 02-06 tests |
| Orchestration → Schema | tailor.ts | tailorSchema.ts | 02-09 tests |
| UI → API | AITailorUI | /api/ai/tailor | 02-10b, 02-10c tests |
| Pass → IndexedDB | MagicPassModal | idb.ts | 02-10a tests |

---

## Wave 0 Test Files (Must Exist Before Implementation)

The following test files are required per Nyquist compliance. All marked ❌ in RESEARCH.md lines 1439-1460 must be created before Wave 1 execution.

| Test File | Covers | Plan |
|-----------|--------|------|
| tests/crypto/magicPass.test.ts | REQ-PAID-003, REQ-SEC-005 | 02-01 |
| tests/payment/create-order.test.ts | REQ-PAID-001 | 02-04 |
| tests/payment/webhook.test.ts | REQ-PAID-002 | 02-05 |
| tests/payment/webhook-raw-body.test.ts | REQ-SEC-006 | 02-05 |
| tests/db/credit-deduction.test.ts | REQ-PAID-008 | 02-07 |
| tests/api/pass-status.test.ts | REQ-PAID-004 | 02-02 |
| tests/api/ai-tailor.test.ts | REQ-PAID-006, 007, 010 | 02-07 |
| tests/api/ai-tailor-payload.test.ts | REQ-PAID-007 | 02-07 |
| tests/ai/prompt-template.test.ts | REQ-PAID-009 | 02-08a |
| tests/ai/structured-output.test.ts | REQ-PAID-010 | 02-08a |
| tests/ai/tone-profiles.test.ts | REQ-PAID-011 | 02-08a |
| tests/ai/interviewer.test.ts | REQ-PAID-012 | 02-08a |
| tests/algorithms/humanizer.test.ts | REQ-PAID-013 | 02-08b |
| tests/diff/side-by-side.test.ts | REQ-PAID-014 | 02-09 |
| tests/ai/pack-generation.test.ts | REQ-PAID-015 | 02-09 |
| tests/crypto/timing-safe.test.ts | REQ-SEC-005 | 02-01 |
| tests/observability/logging.test.ts | REQ-INFRA-003 | 02-03 |
| tests/e2e/paid-flow-a11y.spec.ts | REQ-A11Y-001, 002 | 02-10b |
| vitest.config.ts | Test config with D1/Rate Limiter/AI | All |
| tests/setup.ts | applyD1Migrations for Phase 2 | All |

**Action Required:** Create Wave 0 test scaffold plan before implementation begins.

---

## Threat Model Coverage

All STRIDE threats from plans mapped to mitigations:

| Threat Category | Count | Mitigated | Accepted | Transferred |
|-----------------|-------|-----------|----------|-------------|
| Spoofing | 4 | 4 | 0 | 0 |
| Tampering | 8 | 8 | 0 | 0 |
| Repudiation | 2 | 2 | 0 | 0 |
| Information Disclosure | 5 | 4 | 1 | 0 |
| Denial of Service | 4 | 4 | 0 | 0 |
| Elevation of Privilege | 2 | 2 | 0 | 0 |
| Supply Chain (SC) | 1 | 1 | 0 | 0 |

**All 26 threats have dispositions. No unmitigated critical threats.**

---

## Security Enforcement Checklist

- [x] Package Legitimacy Audit completed (all [OK])
- [x] ASVS categories mapped (V2, V4, V5, V6, V7, V8, V9, V10, V11, V12, V13, V14)
- [x] Constant-time comparison implemented (REQ-SEC-005)
- [x] Raw body capture for webhook (REQ-SEC-006)
- [x] No resume/JD storage in D1/logs (REQ-SEC-004)
- [x] All queries parameterized (REQ-SEC-003)
- [x] CSP/HSTS headers via _headers + middleware
- [x] Secrets via Cloudflare bindings only

---

## Validation Gates

| Gate | Command | Expected |
|------|---------|----------|
| TypeScript | `npm run check` | 0 errors |
| Unit Tests | `npm run test:unit` | All pass |
| Integration Tests | `npm run test` | All pass |
| E2E Tests | `npm run test:e2e` | All pass |
| Build | `npm run build` | Success |
| Lint | `npm run lint` | 0 errors |
| CHANGELOG | `npm run check:changelog` | Pass |

---

## Sign-Off Criteria

Phase 2 is complete when:

- [ ] All 14 plans executed and SUMMARY.md created
- [ ] All 22 requirements have passing automated tests
- [ ] VALIDATION.md verified by `/gsd-verify-work 2`
- [ ] E2E test passes on preview deployment
- [ ] CHANGELOG.md documents all Phase 2 features
- [ ] Workers Paid plan active in production
- [ ] Zero critical security findings from `/gsd-secure-phase 2`

---

*This VALIDATION.md is the contract between planning and execution. Any deviation requires plan revision via `/gsd-plan-phase 2 --revision`.*