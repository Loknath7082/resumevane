---
phase: 3
slug: advanced-ai-polish-weeks-9-12
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-12-18
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest + @cloudflare/vitest-plugin (unit/integration), Playwright + @axe-core/playwright (E2E/a11y), k6 (load) |
| **Config file** | `vitest.config.ts`, `playwright.config.ts`, `scripts/load-test.js` |
| **Quick run command** | `npm run test:unit` (vitest), `npm run test:e2e` (Playwright) |
| **Full suite command** | `npm run test:all` (unit + integration + e2e + a11y) |
| **Estimated runtime** | ~120 seconds (unit), ~180 seconds (e2e), ~540 seconds (load) |

---

## Sampling Rate

- **After every task commit:** Run `npm run test:unit` + `npm run test:e2e:affected`
- **After every plan wave:** Run `npm run test:all` (full suite)
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** 300 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-01-01 | 01 | 1 | REQ-ADV-001 | T-3-08 | Interviewer eval harness validates factual accuracy ≥80% | Integration | `npm run test:eval` | ❌ W0 | ⬜ pending |
| 03-01-02 | 01 | 1 | REQ-ADV-005 | T-3-04 | AI Gateway caching reduces tokens; cache key includes resume+JD+tone+model | Integration | `npm run test:ai-gateway` | ❌ W0 | ⬜ pending |
| 03-02-01 | 02 | 2 | REQ-ADV-003 | — | Hinglish transliteration normalizes to English keywords without false positives | Unit | `npm run test:unit -- hinglish` | ❌ W0 | ⬜ pending |
| 03-02-02 | 02 | 2 | REQ-ADV-004 | T-3-04 | GCC pack augments base keywords without replacement | Unit | `npm run test:unit -- gcc` | ❌ W0 | ⬜ pending |
| 03-03-01 | 03 | 3 | REQ-ADV-002 | — | Extension syncs 4-way data; Worker cron processes on schedule | Integration + E2E | `npm run test:monitoring` | ❌ W0 | ⬜ pending |
| 03-04-01 | 04 | 4 | REQ-ADV-006 | T-3-06 | axe-core WCAG 2.1 AA shows 0 violations across all pages | E2E (a11y) | `npm run test:a11y` | ❌ W0 | ⬜ pending |
| 03-04-02 | 04 | 4 | REQ-A11Y-002 | — | Manual screen reader test protocol documented and executed | Manual | N/A (checklist) | ❌ W0 | ⬜ pending |
| 03-05-01 | 05 | 5 | REQ-ADV-007 | — | k6 100 VUs p95 < 5s, error rate < 1% on paid tailor flow | Load | `k6 run scripts/load-test.js` | ❌ W0 | ⬜ pending |
| 03-06-01 | 06 | 5 | REQ-INFRA-002 | — | D1 migration rehearsal applies cleanly with backfill | Integration | `npm run db:migrate:rehearsal` | ❌ W0 | ⬜ pending |
| 03-06-02 | 06 | 5 | REQ-INFRA-003 | T-3-10 | Structured logs appear in Cloudflare Tail with pass_hash prefix | Integration | `npm run test:logging` | ❌ W0 | ⬜ pending |
| 03-07-01 | 07 | 6 | REQ-ENG-001 | — | CHANGELOG updated for all v1 commits (CI gate) | CI gate | `npm run changelog:verify` | ✅ | ⬜ pending |
| 03-08a-01 | 08a | 5 | SEO/Sharing Polish | — | Meta, OG, canonical, robots.txt, sitemap from site.ts | E2E | `npm run test:seo` | ❌ W0 | ⬜ pending |
| 03-08b-01 | 08b | 5 | UI Polish | — | Duplicate subtitle fixed, ₹49 pill clickable, loading/error states clean | E2E | `npm run test:e2e` | ❌ W0 | ⬜ pending |
| 03-08b-02 | 08b | 5 | GCC Additive Pack Test | — | KEYWORD_PACKS.gcc is additive union (not replacement) | E2E | `npm run test:e2e` | ❌ W0 | ⬜ pending |
| 03-08c-01 | 08c | 5 | E2E Gate | — | Playwright verifies /, 6 compliance pages, Free/Paid modes, keyboard a11y, 0 console errors | E2E | `npm run test:e2e:gate` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/eval/interviewer-eval.test.ts` — covers REQ-ADV-001
- [ ] `tests/monitoring/extension-sync.test.ts` — covers REQ-ADV-002
- [ ] `tests/unit/keywords/hinglish.test.ts` — covers REQ-ADV-003
- [ ] `tests/unit/keywords/gcc.test.ts` — covers REQ-ADV-004
- [ ] `tests/integration/ai-gateway.test.ts` — covers REQ-ADV-005
- [ ] `tests/e2e/accessibility/audit.spec.ts` — covers REQ-ADV-006, REQ-A11Y-002
- [ ] `scripts/load-test.js` — covers REQ-ADV-007
- [ ] `tests/integration/d1-migration-rehearsal.test.ts` — covers REQ-INFRA-002
- [ ] `tests/integration/logging.test.ts` — covers REQ-INFRA-003
- [ ] `tests/e2e/seo-sharing.spec.ts` — covers SEO/Sharing polish
- [ ] `tests/e2e/ui-polish.spec.ts` — covers UI polish (subtitle, pill, loading states)
- [ ] `tests/e2e/production-gate.spec.ts` — covers full E2E gate
- [ ] Framework install: `npm install -D @axe-core/playwright @axe-core/reporter-earl @samchungy/zod-openapi @astrojs/sitemap` + `k6` (system) — if not detected

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Screen reader flow (NVDA/VoiceOver/TalkBack) | REQ-A11Y-002 | axe-core catches ~30-50% of WCAG issues; keyboard focus, cognitive load require human testing | 1. Test with NVDA 2024.1+Firefox/Chrome (Win11). 2. Test with VoiceOver+Safari (macOS 15/iOS 18). 3. Test with TalkBack+Chrome (Android 14). 4. Verify focus order, live region announcements, form error reporting. Document in VPAT. |
| VPAT 2.5Rev WCAG compilation | REQ-ADV-006 | Legal conformance report requires manual attestation of methodology | Compile VPAT using ITI template: "Automated: axe-core 4.x (WCAG 2.1 AA tags). Manual: NVDA/VoiceOver/TalkBack on real devices. Focus order verified. Color contrast via Colour Contrast Analyser." |
| Razorpay live mode payment → pass → tailor | REQ-PAID-001 to 015 | Requires live Razorpay account; test mode ≠ production | 1. Switch Razorpay to live mode in dashboard. 2. Create live webhook URL. 3. Test real ₹49 payment → Magic Pass → AI tailor → chained pack download. 4. Verify credits deducted correctly. |
| Production DNS/SSL/security headers | REQ-SEC-001 | Requires live domain and Cloudflare production deployment | 1. Deploy to production Workers. 2. Verify securityheaders.com grade A+. 3. Verify SSL Labs A+. 4. Verify compliance pages live at correct URLs. |
| Open Graph / Twitter Card rendering | SEO Polish | Social platforms cache; validation requires external tools | Validate with Facebook Sharing Debugger, Twitter Card Validator, LinkedIn Post Inspector. Confirm 1200x630 image renders. |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 300s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending