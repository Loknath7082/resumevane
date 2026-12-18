# Roadmap: ResumeVane v1

**Version:** 1.0
**Status:** Draft — Pending Approval
**Project Type:** Vertical MVP (slice by slice)
**Total Phases:** 3
**Estimated Duration:** 12 weeks

---

## Phase Overview

| Phase | Name | Focus | Duration | Key Deliverable |
|-------|------|-------|----------|-----------------|
| 1 | Foundation & Free Mode Core | Scaffold, security, compliance, free PDF parsing + audit | Weeks 1-4 | Working free mode on Cloudflare Workers |
| 2 | Paid Mode Launch | Payments, Magic Pass, AI Tailor, export, E2E | Weeks 5-8 | Revenue-ready paid mode |
| 3 | Advanced AI & Polish | Truth interviewer, monitoring, accessibility, scale | Weeks 9-12 | Production-hardened v1 release |

---

## Phase 1: Foundation & Free Mode Core (Weeks 1-4)

**Goal:** Deploy working free mode with ATS X-Ray, deterministic audit, smart prompt, and export — all client-side. Establish security, compliance, and CI/CD baseline.

### Week 1: Project Scaffold & Security Baseline
- [ ] Initialize Astro 5 + `@astrojs/cloudflare` v15+ + `@astrojs/react` + Tailwind CSS v4
- [ ] Create `src/config/site.ts` with all config constants (REQ-CFG-001)
- [ ] Configure Cloudflare Workers bindings: `ASSETS`, `DB` (D1), `RATE_LIMITER`, env vars
- [ ] Implement A+ security headers via `_headers` + middleware (REQ-SEC-001)
- [ ] Set up CSP allowing: self, Razorpay checkout, Turnstile, Google Fonts (if used)
- [ ] Create `CHANGELOG.md` with initialization entry (REQ-ENG-001)
- [ ] Git init + GitHub repo + branch protection

### Week 2: Free Mode — PDF Parsing & ATS X-Ray
- [ ] Add `pdfjs-dist` + worker file to `public/pdf.worker.min.mjs` (REQ-FREE-001)
- [ ] Build React Island `PDFExtractor` (`client:visible`) with text extraction
- [ ] Implement ATS X-Ray view: scrollable, copyable plain text (REQ-FREE-002)
- [ ] Add 2-column detection via x-coordinate clustering (REQ-FREE-003)
- [ ] Add text paste fallback textarea (REQ-FREE-004)
- [ ] Unit tests: pdfjs extraction on 5 sample PDFs (1-col, 2-col, Canva, scanned, corrupted)

### Week 3: Free Mode — Deterministic Audit & Smart Prompt
- [ ] Implement TF-IDF + Aho-Corasick keyword extraction (REQ-FREE-005)
- [ ] Build match/missing keyword UI with highlighting (REQ-FREE-006)
- [ ] Build Indian knockout questionnaire (5 questions) with Apply/Skip badges (REQ-FREE-007)
- [ ] Implement 7-signal AI-slop detection engine (REQ-FREE-008)
- [ ] Build 4-way consistency check: LinkedIn HTML parse, GitHub API, Portfolio fetch (REQ-FREE-009)
- [ ] Create Free Smart Prompt generator with experience-level variants (REQ-FREE-010)
- [ ] Unit tests: keyword extraction accuracy, slop detector on clean vs sloppy samples

### Week 4: Free Mode — Export + Compliance Pages + CI/CD
- [ ] Implement pdfmake (PDF) + docx (DOCX) 1-column ATS-safe export (REQ-FREE-011, REQ-FREE-012)
- [ ] Build paste-back box for AI output → export flow
- [ ] Create 6 Razorpay compliance pages from `site.ts` (REQ-COMP-001, 002, 003)
- [ ] Implement keyboard accessibility audit: focus-visible, aria-live, semantic HTML (REQ-A11Y-001, 002)
- [ ] Set up GitHub Actions CI: lint, typecheck, test, build, deploy preview (REQ-INFRA-004)
- [ ] Deploy to Cloudflare Workers preview; verify security headers A+
- [ ] **Phase 1 Gate:** Free mode works end-to-end on preview; all P0 free requirements pass

### Phase 1 Requirements Mapping
| Requirement | Status Target |
|-------------|---------------|
| REQ-CFG-001, 002 | ✅ Complete |
| REQ-SEC-001, 002, 003, 004 | ✅ Complete |
| REQ-A11Y-001, 002, 003 | ✅ Complete |
| REQ-FREE-001 through 012 | ✅ Complete |
| REQ-COMP-001, 002, 003 | ✅ Complete |
| REQ-ENG-001 | ✅ Ongoing |
| REQ-INFRA-002, 004 | ✅ Complete |

### Phase 1 Plans
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 01-01-PLAN.md | Project scaffold: Astro 5 + Cloudflare adapter v15+, React Islands, Tailwind v4, site.ts config | 1 | REQ-CFG-001, REQ-CFG-002, REQ-INFRA-002, REQ-INFRA-004 | ✅ Complete |
| 01-02-PLAN.md | Security headers A+ (_headers + middleware), CHANGELOG, Git init, CI workflow foundation | 1 | REQ-SEC-001-004, REQ-ENG-001, REQ-INFRA-004 | ✅ Complete |
| 01-03-PLAN.md | PDF parsing: pdfjs-dist worker, PDFExtractor island, 5MB limit, text paste fallback | 2 | REQ-FREE-001, REQ-FREE-004 | ✅ Complete |
| 01-05-PLAN.md | TF-IDF + Aho-Corasick algorithms for keyword extraction and phrase matching | 2 | REQ-FREE-005 | ✅ Complete |
| 01-04-PLAN.md | ATS X-Ray view, 2-column detection (30% gap), warning banner, text paste integration | 3 | REQ-FREE-002, REQ-FREE-003 | ✅ Complete |
| 01-06-PLAN.md | KeywordMatcher UI (match/missing with highlighting), KnockoutQuiz (5 questions, localStorage) | 4 | REQ-FREE-006, REQ-FREE-007 | ✅ Complete |
| 01-07-PLAN.md | SlopDetector (7 signals), ConsistencyCheck (LinkedIn/GitHub/Portfolio), SmartPrompt (3 variants), /api/audit endpoint | 4 | REQ-FREE-008, REQ-FREE-009, REQ-FREE-010 | ⏳ Pending |
| 01-08-PLAN.md | Export (pdfmake PDF + docx DOCX), 6 compliance pages, FocusRing/LiveRegion accessibility | 5 | REQ-FREE-011, REQ-FREE-012, REQ-COMP-001-003, REQ-A11Y-001-003 | ✅ Complete |
| 01-09-PLAN.md | CI/CD enhancement (axe-core, changelog gate), preview deployment, Phase 1 Gate verification | 6 | REQ-ENG-001, REQ-INFRA-004, REQ-SEC-001, REQ-A11Y-001-003 | ⏳ Pending |

---


## Phase 2: Paid Mode Launch (Weeks 5-8)

**Goal:** Implement Magic Pass system, Razorpay payments, AI Tailor endpoint with all chained features. **Requires Cloudflare Workers Paid plan ($5/mo) provisioned before Week 5.**

### Week 5: D1 Schema + Magic Pass Crypto + Auth Middleware
- [ ] Provision Cloudflare Workers Paid plan (REQ-INFRA-001)
- [ ] Create D1 migrations: `0001_passes.sql`, `0002_payments.sql` (REQ-INFRA-002)
- [ ] Implement Magic Pass: `crypto.randomUUID()` → SHA-256 → D1 store (REQ-PAID-003)
- [ ] Build auth middleware: hash token from `Authorization: Bearer <pass>`, constant-time lookup (REQ-SEC-005)
- [ ] Implement `GET /api/pass/status` with credits return (REQ-PAID-004)
- [ ] Client-side IndexedDB (idb) for pass persistence + cross-tab sync
- [ ] Unit tests: pass generation, hash lookup timing, credit deduction race conditions

### Week 6: Razorpay Integration
- [ ] Implement `POST /api/payment/create-order` with server-side price (4900 paise) (REQ-PAID-001)
- [ ] Build Razorpay Checkout frontend integration (test mode)
- [ ] Implement `POST /api/payment/webhook`: raw body capture → HMAC verification → idempotency (REQ-PAID-002, REQ-SEC-006)
- [ ] Handle payment statuses: captured → issue pass; failed/refunded → no pass
- [ ] Test webhook with Razorpay CLI/local tunnel; verify idempotency on retries
- [ ] Add optional email capture for receipt (no auth, just metadata)

### Week 7: AI Tailor Endpoint + Turnstile + Rate Limiting
- [ ] Integrate Cloudflare Turnstile: client widget + server verification (REQ-PAID-006)
- [ ] Implement rate limiting: 2 req/min per pass via `RATE_LIMITER` binding + D1 fallback (REQ-PAID-006)
- [ ] Build `POST /api/ai/tailor` with payload caps (15KB/10KB) (REQ-PAID-007)
- [ ] Implement atomic credit deduction: `UPDATE ... WHERE credits > 0` (REQ-PAID-008)
- [ ] Add XML-delimited prompt construction: `<resume>`, `<jd>` (REQ-PAID-009)
- [ ] Configure AI provider (OpenAI/Anthropic/Workers AI) with strict JSON Schema (REQ-PAID-010)
- [ ] Integration tests: Turnstile failure, rate limit, credit exhaustion, oversized payload

### Week 8: AI Tailoring Features + Chained Pack + E2E
- [ ] Implement experience-level tone profiles (Fresher/0-2yr/Senior) (REQ-PAID-011)
- [ ] Build Truth-Locked Evidence Interviewer: 2-3 factual questions → fact extraction (REQ-PAID-012)
- [ ] Implement Zero-Jargon Humanizer (reuse 7-signal engine) (REQ-PAID-013)
- [ ] Build Side-by-Side Diff with jsdiff: bullet-level Accept/Reject (REQ-PAID-014)
- [ ] Implement Chained Application Pack generation (4 artifacts) (REQ-PAID-015)
- [ ] Build paid mode UI: tone selector → interviewer → diff → pack download
- [ ] End-to-end test: Payment → Pass → Tailor → Pack (test mode)
- [ ] Accessibility audit on paid flow (REQ-A11Y-001, 002)
- [ ] **Phase 2 Gate:** Paid mode works end-to-end on preview; all P0 paid requirements pass

### Phase 2 Requirements Mapping
| Requirement | Status Target |
|-------------|---------------|
| REQ-PAID-001 through 015 | ⏳ Pending |
| REQ-SEC-005, 006 | ⏳ Pending |
| REQ-A11Y-001, 002 | ⏳ Pending |
| REQ-INFRA-001, 003 | ⏳ Pending |
| REQ-ENG-001 | ✅ Ongoing |

### Phase 2 Plans
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 02-00-WAVE0-TESTS-PLAN.md | Create all 20 Wave 0 test files + vitest config + test setup (Nyquist compliance) | 0 | All REQ-PAID, REQ-SEC, REQ-A11Y, REQ-INFRA, REQ-ENG | ⏳ Pending |
| 02-01-PLAN.md | D1 migrations (passes + payments), Magic Pass crypto (UUID + SHA-256), constant-time compare, TypeScript interfaces, IndexedDB schema | 1 | REQ-PAID-003, REQ-PAID-005, REQ-SEC-005, REQ-INFRA-002, REQ-ENG-001 | ⏳ Pending |
| 02-02-PLAN.md | Auth middleware (Bearer token → hash → D1 lookup), GET /api/pass/status endpoint | 2 | REQ-PAID-003, REQ-PAID-004, REQ-PAID-005, REQ-SEC-005, REQ-ENG-001 | ⏳ Pending |
| 02-03-PLAN.md | Cloudflare config: RATE_LIMITER, TURNSTILE_SECRET, RAZORPAY secrets, observability; Workers Paid plan provisioning | 1 | REQ-INFRA-001, REQ-INFRA-003, REQ-ENG-001 | ⏳ Pending |
| 02-04-PLAN.md | Razorpay order creation (4900 paise), Checkout React Island (test mode) | 2 | REQ-PAID-001, REQ-PAID-005, REQ-ENG-001 | ⏳ Pending |
| 02-05-PLAN.md | Razorpay webhook: raw body capture, HMAC verification, idempotency, Magic Pass issuance on captured | 3 | REQ-PAID-002, REQ-PAID-003, REQ-SEC-006, REQ-ENG-001 | ⏳ Pending |
| 02-06-PLAN.md | Turnstile middleware + siteverify, Rate Limiter middleware (2 req/min per pass), TurnstileWidget island | 3 | REQ-PAID-006, REQ-ENG-001 | ⏳ Pending |
| 02-07-PLAN.md | POST /api/ai/tailor: full chain (Turnstile → RateLimit → Auth → Atomic Credit → AI), payload caps, XML prompts, strict JSON Schema | 4 | REQ-PAID-006, REQ-PAID-007, REQ-PAID-008, REQ-PAID-009, REQ-PAID-010, REQ-ENG-001 | ⏳ Pending |
| 02-08a-PLAN.md | AI schemas: TailorOutputSchema (with InterviewFacts, ApplicationPack), InterviewerSchema (questions/answers/facts), PackSchema (4 artifacts) | 5 | REQ-PAID-009, REQ-PAID-010, REQ-PAID-011, REQ-PAID-012, REQ-ENG-001 | ⏳ Pending |
| 02-08b-PLAN.md | Prompt templates (tone profiles, interviewer, fact extraction), Zero-Jargon Humanizer (7-signal slopRules reuse) | 5 | REQ-PAID-009, REQ-PAID-010, REQ-PAID-011, REQ-PAID-012, REQ-PAID-013, REQ-ENG-001 | ⏳ Pending |
| 02-09-PLAN.md | Server tailor orchestration (interviewer → facts → humanizer → diff → pack), SideBySideDiff (jsdiff), PackDownloader (4 artifacts) | 6 | REQ-PAID-014, REQ-PAID-015, REQ-ENG-001 | ⏳ Pending |
| 02-10a-PLAN.md | Paid mode UI components: MagicPassModal, ToneSelector, EvidenceInterviewer with FocusRing/LiveRegion accessibility | 7 | REQ-PAID-003, REQ-PAID-011, REQ-PAID-012, REQ-PAID-013, REQ-A11Y-001, REQ-A11Y-002, REQ-ENG-001 | ⏳ Pending |
| 02-10b-PLAN.md | AITailorUI orchestrator (tone → interviewer → diff → pack), index.astro wiring, FocusRing/LiveRegion across all paid UI | 8 | All REQ-PAID-001 to 015, REQ-A11Y-001, REQ-A11Y-002, REQ-ENG-001 | ⏳ Pending |
| 02-10c-PLAN.md | Playwright E2E test: full paid flow (payment → pass → tailor → pack download) | 9 | All REQ-PAID-001 to 015, REQ-A11Y-001, REQ-A11Y-002, REQ-ENG-001 | ⏳ Pending |

---

## Phase 3: Advanced AI & Polish (Weeks 9-12)

**Goal:** Production hardening, advanced AI features, accessibility certification, scale testing.

### Week 9: Truth-Locked Interviewer Eval + Advanced Features
- [ ] Build eval harness for Truth-Locked Interviewer with labeled dataset (REQ-ADV-001)
- [ ] Implement continuous 4-way monitoring: browser extension + scheduled Worker (REQ-ADV-002)
- [ ] Add Hindi/Hinglish transliteration keyword mapping (REQ-ADV-003)
- [ ] Add GCC-specific keyword dictionary (REQ-ADV-004)
- [ ] Integrate Cloudflare AI Gateway for semantic caching (REQ-ADV-005)
- [ ] D1 migration rehearsal: add column, backfill, verify (REQ-INFRA-002)

### Week 10: Accessibility Certification + Performance
- [ ] Full WCAG 2.1 AA audit with third-party tool + manual testing (REQ-ADV-006)
- [ ] Fix all violations; publish VPAT
- [ ] Real screen reader testing: NVDA (Windows), VoiceOver (macOS/iOS), TalkBack (Android) (REQ-A11Y-002)
- [ ] Performance optimization: bundle size, lazy loading, caching headers
- [ ] Load testing with k6: 100 concurrent paid users, <5s p95 (REQ-ADV-007)

### Week 11: Polish + Documentation + Release Prep
- [ ] UX polish: loading states, error messages, empty states, micro-interactions
- [ ] Complete user documentation: free mode guide, paid mode guide, FAQ
- [ ] API documentation (OpenAPI spec for 4 endpoints)
- [ ] Security review: penetration test scope (headers, injection, auth, rate limit)
- [ ] Privacy audit: verify zero resume/JD storage, log sanitization
- [ ] Update CHANGELOG.md with all v1 features

### Week 12: Production Release
- [ ] Deploy to production Cloudflare Workers
- [ ] Switch Razorpay to live mode; test live payment → pass → tailor
- [ ] Monitor: error rates, latency, credit deduction accuracy, webhook success
- [ ] Post-launch checklist: DNS, SSL, security headers, compliance pages live
- [ ] **Phase 3 Gate / v1 Release:** All P0, P1 requirements verified in production; P2 items documented for v1.1

### Phase 3 Requirements Mapping
| Requirement | Status Target |
|-------------|---------------|
| REQ-ADV-001 through 007 | 🎯 Target (best effort for v1) |
| REQ-A11Y-001, 002, 003 | ✅ Certified |
| REQ-INFRA-002, 003 | ✅ Complete |
| REQ-ENG-001 | ✅ Complete v1 log |

### Phase 3 Plans

**Wave 0 — Test Infrastructure**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-00-WAVE0-TESTS-PLAN.md | Create all 11 test files (eval, hinglish, gcc, ai-gateway, monitoring, a11y, migration, logging, SEO, UI, E2E gate) + load-test.js | 0 | All REQ-ADV, REQ-A11Y, REQ-INFRA | ⏳ Pending |

**Wave 1 — AI Quality**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-01-PLAN.md | Truth-Locked Interviewer Eval Harness + Cloudflare AI Gateway semantic caching | 1 | REQ-ADV-001, REQ-ADV-005 | ⏳ Pending |
| 03-02-PLAN.md | Hindi/Hinglish transliteration + GCC keyword dictionary (augmentation) | 1 | REQ-ADV-003, REQ-ADV-004 | ⏳ Pending |

**Wave 2 — Monitoring**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-03-PLAN.md | Continuous 4-way monitoring: Manifest V3 browser extension + Scheduled Worker (Cron) | 2 | REQ-ADV-002 | ⏳ Pending |

**Wave 3 — Accessibility & Performance**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-04-PLAN.md | WCAG 2.1 AA audit + VPAT 2.5Rev + Screen reader testing protocol (NVDA/VoiceOver/TalkBack) | 3 | REQ-ADV-006, REQ-A11Y-002 | ⏳ Pending |
| 03-05-PLAN.md | k6 load testing: 100 concurrent VUs, p95 < 5s, error rate < 1% | 3 | REQ-ADV-007 | ⏳ Pending |

**Wave 4 — Infrastructure & Engineering**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-06-PLAN.md | D1 migration rehearsal (add column, backfill, verify) + Structured JSON logging + Tail Workers | 4 | REQ-INFRA-002, REQ-INFRA-003 | ⏳ Pending |
| 03-07-PLAN.md | CHANGELOG.md finalization with all v1 features + CI gate enforcement | 4 | REQ-ENG-001 | ⏳ Pending |

**Wave 5 — Polish & Launch Readiness**
| Plan | Objective | Wave | Requirements | Status |
|------|-----------|------|--------------|--------|
| 03-08a-PLAN.md | SEO/sharing polish (MetaTags, Sitemap, robots.txt, OG, Twitter Cards from site.ts) | 5 | REQ-CFG-001, SEO Scope | ⏳ Pending |
| 03-08b-PLAN.md | UI Polish (subtitle fix, ₹49 pill clickable, loading/error states, mobile layout, GCC additive test) | 5 | UI Scope | ⏳ Pending |
| 03-08c-PLAN.md | Production Gate E2E (all pages, modes, a11y, zero console errors) | 5 | E2E Gate Scope | ⏳ Pending |

**Cross-cutting constraints:**
- `site.ts` config (single source) — read by 08a, 08b, 08c
- `INDIAN_KEYWORDS` base — Plan 02 augments for GCC; Plan 08b tests additive behavior
- Magic Pass auth pattern — Plans 03, 05, 06 use identical pattern
- AI Gateway cache key (resume+JD+tone+modelVersion) — Plan 01 defines; Plan 05 load tests

---

## Cross-Phase Dependencies

| Dependency | From Phase | To Phase | Resolution |
|------------|------------|----------|------------|
| Workers Paid plan | — | 2 | Provision before Week 5 |
| D1 schema | 1 | 2, 3 | Migrations in Phase 1, extend in Phase 2 |
| AI provider selection | — | 2 | Decide by end of Phase 1 (OpenAI vs Anthropic vs Workers AI) |
| pdfjs-dist 2-col accuracy | 1 | 2 | Spike in Phase 1 Week 2; fallback to text paste |
| Magic Pass crypto | 1 | 2 | Implement in Phase 2 Week 5 |
| CHANGELOG maintenance | 1 | All | Ongoing; CI gate |

---

## Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation | Owner | Trigger |
|------|------------|--------|------------|-------|---------|
| pdfjs-dist 2-col extraction fails on Canva resumes | High | High | Text paste fallback; 2-col warning banner; spike on 50 real resumes | Phase 1 Week 2 | >30% extraction errors on test corpus |
| Workers free tier CPU limit blocks AI | High | Blocker | Provision Paid plan before Phase 2; budget $5/mo | Pre-Phase 2 | AI endpoint returns 1101 (CPU limit) |
| Razorpay webhook raw body lost | Medium | High | Read `request.text()` before any middleware; unit test | Phase 2 Week 6 | Webhook signature verification fails |
| Magic Pass timing attack | Medium | High | Constant-time comparison; rate limit lookup endpoint | Phase 2 Week 5 | Security audit finding |
| Turnstile double-submit double-charge | Medium | Medium | Client-side disable button on submit; server idempotency key | Phase 2 Week 7 | User reports double charge |
| AI prompt injection bypass | Low | High | XML delimiters + strict JSON Schema + output validation | Phase 2 Week 7 | Red team test |
| D1 migration complexity | Medium | Medium | Rehearsal in Phase 3; backward-compatible only | Phase 3 Week 9 | Schema change needed |
| Accessibility failures on mobile | Medium | High | Test on real devices weekly; axe-core in CI | Phase 1-3 | axe-core regression |

---

## Success Metrics (v1 Release)

| Metric | Target | Measurement |
|--------|--------|-------------|
| Free mode audit latency | <2s p95 | Client-side performance.mark |
| Paid mode end-to-end latency | <5s p95 | Payment → Pass → Tailored resume |
| Security headers grade | A+ | securityheaders.com |
| Accessibility score | WCAG 2.1 AA | axe-core + manual audit |
| Credit deduction accuracy | 100% | D1 audit: credits issued = payments captured - tailor calls |
| Webhook idempotency | 100% | Duplicate webhooks = 0 pass issuances |
| Razorpay compliance | Pass | Manual review of 6 pages |
| CHANGELOG completeness | 100% | Every feature commit has entry |

---

## Go/No-Go Gates

| Gate | Criteria | Decision |
|------|----------|----------|
| Phase 1 → 2 | Free mode works on preview; security A+; accessibility baseline; CI green | GO / NO-GO |
| Phase 2 → 3 | Paid mode E2E works (test mode); all P0 paid requirements pass; Workers Paid active | GO / NO-GO |
| v1 Release | All P0/P1 verified in production; monitoring stable; compliance pages live | RELEASE / HOLD |

---

## Notes for Execution

1. **Vertical slices:** Each phase delivers user-visible functionality. Phase 1 = free mode usable. Phase 2 = paid mode purchasable. Phase 3 = production ready.
2. **No scope creep:** Backend strictly 4 endpoints + 2 tables. No auth, no subscriptions, no user profiles.
3. **Config discipline:** All branding/pricing from `src/config/site.ts`. Verify in CI.
4. **Privacy by design:** Code review checklist includes "no resume/JD in logs/D1".
5. **Engineering log:** CHANGELOG.md is not optional. CI fails if feature commit lacks entry.