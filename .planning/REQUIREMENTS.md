# Requirements: ResumeVane v1

**Version:** 1.0
**Status:** Draft — Pending Approval
**Derived From:** PROJECT.md + Research SUMMARY.md
**Traceability:** Each requirement maps to PROJECT.md section and Research finding

---

## 1. Requirement Catalog

### 1.1 Configuration & Branding (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-CFG-001 | Single source of truth config at `src/config/site.ts` with name, tagline, domain, supportEmail, priceInr (49), creditsPerPack (7) | PROJECT.md §1, §4 | P0 | 1 | All UI, SEO, pricing, legal pages import from this file; changing price updates everywhere | ✅ Complete |
| REQ-CFG-002 | Environment-specific builds via `CLOUDFLARE_ENV` (dev/staging/prod) | RESEARCH §PITFALLS | P0 | 1 | CI/CD builds per environment with correct bindings | ✅ Complete |

### 1.2 Security Headers & Compliance (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-SEC-001 | A+ security headers on all responses: CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin | PROJECT.md §5 | P0 | 1 | securityheaders.com grade A+; CSP allows only self + Razorpay + Turnstile domains | ✅ Complete |
| REQ-SEC-002 | Zero `innerHTML` / `dangerouslySetInnerHTML` on PDF or AI text | PROJECT.md §5 | P0 | 1,2 | ESLint rule `no-danger` passes; all text rendered via textContent or safe components | ✅ Complete |
| REQ-SEC-003 | Parameterized D1 queries only — no string concatenation | PROJECT.md §5 | P0 | 1,3 | All DB calls use `prepare().bind()`; lint rule forbids template literals in SQL | ✅ Complete |
| REQ-SEC-004 | Never store resume text or JD in D1 or server logs | PROJECT.md §4, §5 | P0 | 2,3,4 | Log sanitization verified; D1 schema has no text columns for resume/JD | ✅ Complete |
| REQ-SEC-005 | Constant-time SHA-256 comparison for Magic Pass lookup | RESEARCH §PITFALLS | P0 | 3 | Worker uses `crypto.subtle.timingSafeEqual` or equivalent | ⏳ Pending |
| REQ-SEC-006 | Raw body capture for Razorpay webhook BEFORE any middleware parsing | RESEARCH §PITFALLS | P0 | 3 | Webhook handler reads `request.text()` first; unit test verifies signature with raw body | ⏳ Pending |

### 1.3 Accessibility (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-A11Y-001 | 100% keyboard-accessible UI: semantic HTML, full Tab/Enter navigation, visible focus-visible outlines | PROJECT.md §5 | P0 | 1 | axe-core + manual test: all interactive elements reachable, operable, visible focus | ✅ Complete |
| REQ-A11Y-002 | Dynamic results use `aria-live` regions; form errors announced | RESEARCH §PITFALLS | P0 | 2,4 | Screen reader (NVDA/VoiceOver) announces results/errors | ✅ Complete |
| REQ-A11Y-003 | Color contrast ≥ 4.5:1 (WCAG AA) for all text; focus ring ≥ 3:1 | RESEARCH §PITFALLS | P0 | 1,4 | Automated contrast check passes; Tailwind config enforces | ✅ Complete |

### 1.4 Free Mode — PDF Parsing & ATS X-Ray (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-FREE-001 | Client-side PDF parsing via pdfjs-dist in React Island (`client:visible`) | PROJECT.md §3.1, RESEARCH §STACK | P0 | 2 | PDF ≤ 10MB extracts text in <2s on desktop; worker served from `/public/pdf.worker.min.mjs` | ✅ Complete |
| REQ-FREE-002 | ATS X-Ray View: exact plain text extracted, preserving line breaks | PROJECT.md §3.1 | P0 | 2 | Text matches pdfjs-dist `getTextContent()` output; copyable, scrollable | ✅ Complete |
| REQ-FREE-003 | 2-column layout detection: cluster x-coordinates, warn if >2 clusters | RESEARCH §FEATURES, §PITFALLS | P0 | 2 | Warning banner shows when 2+ column clusters detected; tested on 10 Canva templates | ✅ Complete |
| REQ-FREE-004 | Text paste fallback when PDF parsing fails or user prefers | PROJECT.md §3.1 | P0 | 2 | Textarea accepts raw text; same audit pipeline runs | ✅ Complete |

### 1.5 Free Mode — Deterministic ATS Audit (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-FREE-005 | JD keyword extraction: TF-IDF + phrase matching (Aho-Corasick) client-side | RESEARCH §FEATURES | P0 | 2 | Top 30 keywords extracted; phrase matching finds multi-word terms | ✅ Complete |
| REQ-FREE-006 | Match/Missing keywords display with counts | PROJECT.md §3.1 | P0 | 2 | Green check for matched, red X for missing; click to highlight in resume | ✅ Complete |
| REQ-FREE-007 | Indian knockout questionnaire: experience, location, visa, notice period, salary | RESEARCH §FEATURES, §PITFALLS | P0 | 2 | 5-question modal; Apply/Skip badge per question; stored in localStorage | ✅ Complete |
| REQ-FREE-008 | AI-slop detection: 7-signal rule engine (em-dash, buzzwords, reveal bridges, staged openers, forced triads, inflated claims, stock AI words) | PROJECT.md §3.1, RESEARCH §FEATURES | P0 | 2 | Flags render inline with tooltip explaining each signal; zero false positives on clean resumes | ⏳ Pending |
| REQ-FREE-009 | Optional 4-way consistency check: LinkedIn headline/about (pasted HTML), GitHub (API), Portfolio (fetch) | PROJECT.md §3.1, RESEARCH §FEATURES | P0 | 2 | Mismatch report with diffs; GitHub public repo validation; portfolio meta tag check | ⏳ Pending |

### 1.6 Free Mode — Smart Prompt & Export (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-FREE-010 | Free Smart Prompt: 1-click copy structured anti-slop prompt (Resume + JD + experience-level rules) | PROJECT.md §3.1 | P0 | 2 | Prompt includes: role, experience level, banned words, keyword injection, format constraints | ⏳ Pending |
| REQ-FREE-011 | Paste-back box for AI output → clean 1-column ATS PDF & DOCX export | PROJECT.md §3.1 | P0 | 2 | pdfmake (PDF) + docx (DOCX) generate single-column, standard fonts (Helvetica/Times), no graphics | ✅ Complete |
| REQ-FREE-012 | Export filenames: `ResumeVane_<role>_<date>.pdf/.docx` | PROJECT.md §1 | P0 | 2 | Downloads trigger correctly; files open in Word/Preview without corruption | ✅ Complete |

### 1.7 Paid Mode — Magic Pass & Payments (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-PAID-001 | Razorpay order creation: `POST /api/payment/create-order` uses server config price (4900 paise) | PROJECT.md §4, RESEARCH §ARCHITECTURE | P0 | 3 | Order created with amount=4900, currency=INR; client never sends price | ⏳ Pending |
| REQ-PAID-002 | Razorpay webhook: `POST /api/payment/webhook` verifies HMAC-SHA256, enforces idempotency on `razorpay_payment_id` | PROJECT.md §4, RESEARCH §ARCHITECTURE, §PITFALLS | P0 | 3 | Duplicate webhook returns 200; pass issued only once; payments table UNIQUE constraint | ⏳ Pending |
| REQ-PAID-003 | Magic Pass generation: 128-bit cryptographically random → SHA-256 stored in D1 → displayed once → auto-saved to IndexedDB (idb) | PROJECT.md §3.2, RESEARCH §STACK, §ARCHITECTURE | P0 | 3 | Token shown in modal with copy button; localStorage backup; never shown again | ⏳ Pending |
| REQ-PAID-004 | Pass status endpoint: `GET /api/pass/status` hashes token, returns credits | PROJECT.md §4 | P0 | 3 | Returns `{ credits: 7 }` for new pass; decrements after each AI call | ⏳ Pending |
| REQ-PAID-005 | No signup, no passwords, no user profiles — Magic Pass only | PROJECT.md §3.2 | P0 | 3 | No auth tables, no session cookies, no email required (optional for receipt) | ⏳ Pending |

### 1.8 Paid Mode — AI Tailor Endpoint (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-PAID-006 | `POST /api/ai/tailor`: Turnstile verification + per-pass rate limit (2 req/min) | PROJECT.md §4, RESEARCH §ARCHITECTURE | P0 | 4 | Turnstile token validated server-side; 3rd request in minute returns 429 | ⏳ Pending |
| REQ-PAID-007 | Payload caps: Resume ≤ 15KB, JD ≤ 10KB (enforced server-side) | PROJECT.md §4, §2 | P0 | 4 | 413 response for oversized payloads; client shows warning before submit | ⏳ Pending |
| REQ-PAID-008 | Atomic credit deduction: `UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0` | PROJECT.md §4, RESEARCH §ARCHITECTURE | P0 | 4 | Concurrent requests: only 1 succeeds per credit; race condition test passes | ⏳ Pending |
| REQ-PAID-009 | XML-delimited inputs: `<resume>`, `<jd>` to mitigate prompt injection | PROJECT.md §4, RESEARCH §ARCHITECTURE | P0 | 4 | Server wraps inputs in XML tags before LLM call; injection attempts blocked | ⏳ Pending |
| REQ-PAID-010 | Strict JSON Schema output from LLM with `strict: true` | PROJECT.md §2, RESEARCH §ARCHITECTURE | P0 | 4 | Response validates against schema; parse errors return 500 with retry hint | ⏳ Pending |

### 1.9 Paid Mode — AI Tailoring Features (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-PAID-011 | Experience-level tone lock: Fresher / 0–2 yr / Senior (3 profiles) | PROJECT.md §3.2, RESEARCH §FEATURES | P0 | 4 | Tone profile selected before interview; output matches profile guidelines | ⏳ Pending |
| REQ-PAID-012 | Truth-Locked Evidence Interviewer: 2–3 factual questions before rewrite | PROJECT.md §3.2, RESEARCH §FEATURES | P0 | 4 | Questions ask for metrics/scope; answers stored; rewrite uses only provided facts | ⏳ Pending |
| REQ-PAID-013 | Zero-Jargon Humanizer: strip buzzwords, em-dashes, reveal bridges, forced triads | PROJECT.md §3.2, RESEARCH §FEATURES | P0 | 4 | Output passes same 7-signal slop detector as free mode; zero flags | ⏳ Pending |
| REQ-PAID-014 | Side-by-Side Diff: bullet-level Accept/Reject with jsdiff | PROJECT.md §3.2, RESEARCH §FEATURES | P0 | 4 | Original ↔ Tailored diff; per-bullet buttons; Accept applies, Reject keeps original | ⏳ Pending |
| REQ-PAID-015 | Chained Application Pack (1 credit): 1) Tailored PDF/DOCX, 2) LinkedIn sync (2 lines), 3) 3-line Cold DM/Email, 4) 5 Interview Q&A | PROJECT.md §3.2, RESEARCH §FEATURES | P0 | 4 | All 4 artifacts generated in single API response; downloadable individually | ⏳ Pending |

### 1.10 Razorpay Compliance Pages (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-COMP-001 | 6 static pages: `/about`, `/contact`, `/pricing`, `/privacy`, `/terms`, `/refund` | PROJECT.md §5 | P0 | 1 | All pages render from `src/config/site.ts`; pricing shows ₹49/7 credits | ✅ Complete |
| REQ-COMP-002 | `/pricing` page shows free vs paid comparison table | PROJECT.md §1, §3 | P0 | 1 | Free features listed; paid pack features listed; CTA to payment | ✅ Complete |
| REQ-COMP-003 | `/privacy` declares zero resume/JD storage, Magic Pass hashing, data retention | PROJECT.md §5 | P0 | 1 | Matches actual architecture; no misleading claims | ✅ Complete |

### 1.11 Engineering Log (P0 — Must Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-ENG-001 | Append-only `CHANGELOG.md` with date, packages, gotchas, task completion only after build/test pass | PROJECT.md §5 | P0 | All | Every commit updates CHANGELOG; CI fails if CHANGELOG not updated for feature commits | ✅ Complete |

### 1.12 Infrastructure & Deployment (P1 — Should Have)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-INFRA-001 | Cloudflare Workers Paid plan ($5/mo) provisioned before Phase 2 | RESEARCH §PITFALLS, §SUMMARY | P1 | 2 | AI tailoring endpoint responds <5s; CPU time >10ms allowed | ⏳ Pending |
| REQ-INFRA-002 | D1 migrations in `./migrations/` with vitest integration | RESEARCH §STACK | P1 | 1 | `npm run db:migrate` applies migrations; tests run against D1 | ✅ Complete |
| REQ-INFRA-003 | Structured JSON logging + Cloudflare Tail Workers for observability | RESEARCH §ARCHITECTURE | P1 | 3 | Logs queryable in Cloudflare dashboard; request IDs correlated | ⏳ Pending |
| REQ-INFRA-004 | GitHub Actions CI: lint, typecheck, test, build, deploy preview | RESEARCH §STACK | P1 | 1 | PR checks pass before merge; preview deployment on every PR | ✅ Complete |

### 1.13 Advanced Features (P2 — Nice to Have / Phase 3)

| ID | Requirement | Source | Priority | Phase | Acceptance Criteria | Status |
|----|-------------|--------|----------|-------|---------------------|
| REQ-ADV-001 | Truth-Locked Interviewer eval harness with labeled dataset | RESEARCH §FEATURES, §SUMMARY | P2 | 3 | 80%+ factual accuracy on test set; fabrication rate <5% | 📅 Phase 3 |
| REQ-ADV-002 | Continuous 4-way monitoring: browser extension + scheduled Worker | RESEARCH §SUMMARY | P2 | 3 | Weekly sync report; drift detection alerts | 📅 Phase 3 |
| REQ-ADV-003 | Hindi/Hinglish transliteration support for keywords | RESEARCH §SUMMARY | P2 | 3 | Common Hinglish terms mapped to English keywords | 📅 Phase 3 |
| REQ-ADV-004 | GCC-specific keyword dictionary (Gulf job market) | RESEARCH §SUMMARY | P2 | 3 | Separate keyword pack selectable in UI | 📅 Phase 3 |
| REQ-ADV-005 | Cloudflare AI Gateway semantic caching for AI calls | RESEARCH §ARCHITECTURE | P2 | 3 | 30%+ cache hit rate; reduced token costs | 📅 Phase 3 |
| REQ-ADV-006 | Full WCAG 2.1 AA audit + certification | RESEARCH §PITFALLS | P2 | 3 | Third-party audit passes; VPAT published | 📅 Phase 3 |
| REQ-ADV-007 | Load testing: 100 concurrent paid users, <5s p95 | RESEARCH §SUMMARY | P2 | 3 | k6 script passes; no credit deduction errors under load | 📅 Phase 3 |

---

## 2. Traceability Matrix

| PROJECT.md Section | Requirement IDs |
|--------------------|-----------------|
| §1 Vision & Config | REQ-CFG-001, REQ-CFG-002 |
| §2 Tech Stack | REQ-INFRA-001, REQ-INFRA-002, REQ-INFRA-004 |
| §3.1 Free Mode | REQ-FREE-001 through REQ-FREE-012 |
| §3.2 Paid Mode | REQ-PAID-001 through REQ-PAID-015 |
| §4 Backend | REQ-PAID-001 through REQ-PAID-010 |
| §5 Security/Accessibility/Compliance | REQ-SEC-001 through REQ-SEC-006, REQ-A11Y-001 through REQ-A11Y-003, REQ-COMP-001 through REQ-COMP-003 |
| §5 Engineering Log | REQ-ENG-001 |
| Research Pitfalls | REQ-SEC-005, REQ-SEC-006, REQ-A11Y-002, REQ-A11Y-003, REQ-INFRA-001 |

---

## 3. Acceptance Criteria Summary (v1 Release Gate)

**All P0 requirements MUST pass:**
- [ ] Security headers A+ grade
- [ ] 100% keyboard accessibility
- [ ] Zero resume/JD server storage verified
- [ ] Free mode: PDF parse, X-Ray, audit, slop detection, smart prompt, export — all client-side
- [ ] Paid mode: Razorpay order/webhook, Magic Pass, AI tailor with all features
- [ ] 6 Razorpay compliance pages live
- [ ] CHANGELOG.md maintained for every commit
- [ ] CI/CD pipeline green

**P1 requirements SHOULD pass for v1:**
- [ ] Workers Paid plan active
- [ ] D1 migrations tested
- [ ] Observability baseline
- [ ] CI/CD with preview deployments

**P2 requirements are Phase 3 (post-v1).**