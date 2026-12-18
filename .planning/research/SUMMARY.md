# Research Synthesis: ResumeVane

**Generated:** 2026-12-18  
**Sources:** STACK.md, FEATURES.md, ARCHITECTURE.md, PITFALLS.md  
**Overall Confidence:** 8.5/10

---

## 1. Executive Summary (5 Key Takeaways)

- **Stack Locked:** Astro 5 + React Islands on Cloudflare Workers (`@astrojs/cloudflare` v15+) with `cloudflare.config.ts` bindings, Tailwind CSS v4, D1 (SQLite) database, Razorpay payments, pdfjs-dist/pdfmake/docx for client-side document processing.
- **Architecture Pattern:** Privacy-first client-server split — browser runs PDF extraction, audit rendering, crypto, and export; Workers handle AI calls, payments, auth validation, rate limiting, and atomic credit deduction via single D1 `UPDATE`.
- **Auth & Monetization:** Magic Pass (Ed25519 keypair → SHA-256 hash in D1) with 30-day rolling expiry; Razorpay webhook creates pass + credits atomically; 2 req/min rate limit per pass via Cloudflare Rate Limiter binding.
- **Critical Blocker:** Cloudflare Workers **free tier 10ms CPU limit cannot handle AI tailoring** — must upgrade to Workers Paid ($5/mo) or offload AI to AI Gateway/Workers AI before Phase 3.
- **Top Technical Risks:** pdfjs-dist worker CORS failures (same-origin fix required), 2-column PDF text extraction garbling (detect + warn), Razorpay webhook raw body loss (disable body parsing on webhook route), font licensing for ATS-safe export (use standard 14 PDF fonts only).

---

## 2. Consensus Architecture

### 2.1 Technology Stack (Locked Decisions)

| Layer | Decision | Version | Rationale |
|-------|----------|---------|-----------|
| **Framework** | Astro + React Islands | Astro 5.x, React 18.3 | SSG/SSR hybrid, island hydration for heavy PDF/AI UI |
| **Deployment** | Cloudflare Workers | `@astrojs/cloudflare` v15+ | Edge compute, D1/KV/AI bindings, free tier generous |
| **Config** | `cloudflare.config.ts` (cf/config) | — | Replaces `wrangler.toml`; type-safe bindings |
| **Styling** | Tailwind CSS v4 | `@tailwindcss/vite` | CSS-first `@theme`, no JS config, Vite-native |
| **Database** | Cloudflare D1 (SQLite) | — | Serverless SQL, Wrangler migrations, atomic batches |
| **Auth** | Magic Pass (Ed25519 + SHA-256) | Web Crypto API | Stateless, no sessions, quantum-resistant keys |
| **Client Storage** | IndexedDB via `idb` | v8.x | Typed schema, async, survives reload |
| **Payments** | Razorpay | Node SDK v2.9 | INR native, webhook idempotency via UNIQUE constraint |
| **Bot Protection** | Cloudflare Turnstile | Native fetch | No SDK needed, challenge-based, binary pass/fail |
| **PDF Parsing** | pdfjs-dist | v4.8.x | Client-side, same-origin worker, text + layout data |
| **PDF Generation** | pdfmake | v0.2.x | Browser-compatible, ATS-safe single-column default |
| **DOCX Generation** | docx | v9.x | Browser IIFE bundle, single-column via default section |
| **Diff Algorithm** | jsdiff | v8/v9 | Word-level diff for bullet accept/reject UI |
| **Keyword Matching** | Custom TF-IDF + Aho-Corasick | `natural`/`tfidf` + `aho-corasick` npm | Zero server cost, deterministic, offline-capable |
| **AI Provider** | OpenAI/Anthropic via AI Gateway | — | Structured outputs (`strict: true`), semantic caching |
| **Validation** | Zod | v3.23 | Schema validation for API + AI output |
| **Testing** | Vitest + @cloudflare/vitest-plugin | Latest | D1 migration apply in tests, Workers runtime |

### 2.2 System Boundaries

```
┌─────────────────────────────────────────────────────────────────┐
│ BROWSER (Client)                                                │
│  • PDF.js text extraction (pdfjs-dist, same-origin worker)     │
│  • Magic Pass: Ed25519 keypair gen, SHA-256, localStorage/IDB  │
│  • Audit UI (React Island, client:visible)                     │
│  • Export: pdfmake (PDF) + docx (DOCX) — single-column only    │
│  • Diff UI: jsdiff word-level, accept/reject per hunk          │
│  • Turnstile widget (explicit render)                          │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS fetch + Authorization: Bearer <token>
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│ CLOUDFLARE WORKERS (Edge)                                       │
│  • Astro SSR entry: @astrojs/cloudflare/entrypoints/server     │
│  • Middleware chain: Security Headers → Rate Limit → Auth      │
│  • API Routes: /api/audit, /api/pass/validate, /api/payments/* │
│  • D1: passes, credits, payments (atomic UPDATE for credits)   │
│  • KV: sessions, rate limit fallback                           │
│  • AI Gateway: OpenAI/Anthropic, JSON Schema strict mode       │
│  • Razorpay webhook: raw body, HMAC-SHA256, idempotent insert  │
└─────────────────────────────────────────────────────────────────┘
```

### 2.3 Critical Data Flows

**Free Mode Audit:**
```
Upload PDF → PDF.js extracts text (client) → POST /api/audit {resume, jd} + Bearer token
  → Rate Limit (2/min per pass) → Pass Validation (SHA-256 hash lookup in D1)
  → Atomic Credit Deduction: UPDATE credits SET balance=balance-1 WHERE pass_hash=? AND balance>0
  → AI Call (XML-delimited prompt, strict JSON Schema, temp 0.1)
  → Return AuditResult (no storage) → Render in React Island
```

**Paid Mode Purchase:**
```
Select Plan → POST /api/payments/order → Razorpay Orders API → Return order_id
  → Client loads Razorpay Checkout → User pays → Webhook POST /api/payments/webhook
  → Verify HMAC-SHA256 (raw body!) → Idempotent INSERT payments (UNIQUE razorpay_payment_id)
  → If captured: Generate Ed25519 keypair → SHA-256 hash → INSERT pass + credits (D1 batch)
  → Return pass_token (public key) → Client stores in localStorage/IDB
```

---

## 3. Feature Priority Matrix (v1 Phases)

| Priority | Feature | Phase | Tier | Dependencies | Effort |
|----------|---------|-------|------|--------------|--------|
| **MUST** | Project scaffold + Astro/Cloudflare config | 1 | — | — | S |
| **MUST** | Magic Pass auth (Ed25519 + SHA-256 + D1) | 1 | Free | D1 schema, cf bindings | M |
| **MUST** | PDF upload + pdfjs-dist extraction (same-origin worker) | 1 | Free | pdf.worker.mjs in public/ | M |
| **MUST** | ATS Keyword Match (TF-IDF + Aho-Corasick, client-side) | 1 | Free | `natural`, `aho-corasick` | M |
| **MUST** | Knockout Questions (Indian market rules engine) | 1 | Free | JSON Logic or if/else | S |
| **MUST** | AI-Slop Detection (rule engine, 7 signal types) | 1 | Free | Custom rules, regex/word lists | M |
| **MUST** | ATS X-Ray: text preview + 2-column warning | 1 | Free | pdfjs-dist transform matrix | M |
| **MUST** | Smart Prompt (structured, few-shot, JSON output) | 1 | Free | AI provider, prompt templates | M |
| **MUST** | Tone Profiles (5 levels, vocab allow/block lists) | 1 | Free | Experience detection | S |
| **MUST** | Free Audit UI (React Island, client:visible) | 1 | Free | Astro islands, Zod schema | M |
| **MUST** | Security headers (_headers + middleware) | 1 | Both | CSP, HSTS, no-store | S |
| **MUST** | Rate limiting (Cloudflare Rate Limiter binding) | 1 | Both | RATE_LIMITER binding | S |
| **MUST** | Observability (structured JSON logs) | 1 | Both | Console.log JSON, tail workers | S |
| **SHOULD** | Razorpay integration (order + webhook + pass creation) | 2 | Paid | Razorpay account, secrets | M |
| **SHOULD** | Turnstile on paid actions (verify server-side) | 2 | Paid | TURNSTILE_SECRET binding | S |
| **SHOULD** | 4-Way Consistency Check (LinkedIn/GitHub/Portfolio) | 2 | Paid | cheerio, octokit, user-pasted HTML | L |
| **SHOULD** | Side-by-Side Diff (jsdiff, accept/reject per bullet) | 2 | Paid | jsdiff, bullet alignment | M |
| **SHOULD** | Chained Application Pack (LinkedIn, DM, Email, Interview) | 2 | Paid | Prompt chaining, shared context | M |
| **SHOULD** | ATS-Safe Export (pdfmake + docx, single-column) | 2 | Both | Standard 14 fonts only | M |
| **NICE** | Truth-Locked Interviewer (evidence checklist + follow-up) | 3 | Paid | Prompt tuning, eval harness | L |
| **NICE** | Continuous 4-way monitoring (extension/scheduled) | 3 | Paid | Browser extension, cron | L |
| **NICE** | Hindi/Hinglish resume support | 3 | Both | Transliteration + keyword dict | M |
| **NICE** | GCC-specific keyword dictionary | 3 | Both | Separate keyword corpus | S |

**Phase Definitions:**
- **Phase 1 (Free Mode MVP):** All MUST features — working free audit with keyword match, slop detection, knockout check, X-ray, smart prompt, tone profiles. No payments, no AI tailoring.
- **Phase 2 (Paid Mode Launch):** Payments, Turnstile, 4-way consistency, diff UI, chained pack, ATS-safe export. AI tailoring via structured prompts.
- **Phase 3 (Advanced AI + Polish):** Truth-locked interviewer, monitoring, bilingual support, GCC keywords, accessibility audit, performance optimization.

---

## 4. Critical Risks & Mitigations (Top 5)

| # | Risk | Owner | Trigger | Mitigation |
|---|------|-------|---------|------------|
| **1** | **Cloudflare Workers Free Tier 10ms CPU Limit Exceeded** | Platform Lead | Any `/api/audit` or `/api/ai/tailor` call on free plan | **MANDATORY: Upgrade to Workers Paid ($5/mo) before Phase 2.** 5 min CPU limit on paid. Alternative: Offload AI to Cloudflare AI Gateway + Workers AI (separate service). Free tier cannot run AI tailoring. |
| **2** | **pdfjs-dist Worker CORS Failure → Fake Worker → Main Thread Freeze** | Frontend Lead | `GlobalWorkerOptions.workerSrc` points cross-origin or CSP blocks `blob:` | Host `pdf.worker.min.mjs` in `public/` (same origin). Set `workerSrc = '/pdf.worker.min.mjs'`. Add CSP `worker-src 'self'`. Enforce 5MB client-side limit. Test on mobile. |
| **3** | **Razorpay Webhook Signature Verification Fails (Raw Body Lost)** | Backend Lead | Astro middleware parses `request.json()` before webhook handler | Create webhook route with `export const prerender = false`. Read raw body via `request.text()` **before** any middleware. Disable body parsing for this route only. Test with extra whitespace. |
| **4** | **2-Column PDF Text Extraction Garbles Reading Order → False Keyword Misses** | Frontend Lead | User uploads Canva/2-column resume (common in India) | Detect column layout via glyph x-coordinate clustering (gap > 30% page width). Show warning: "2-column PDFs may not parse correctly — use 1-column or paste text". Provide text-paste fallback. |
| **5** | **Client-Side PDF/DOCX Export Rejected by ATS (Font Licensing + Structure)** | Frontend Lead | Generated PDF uses embedded subsets / non-standard fonts / columns | **Use only standard 14 PDF fonts (Helvetica, Times-Roman, Courier).** No embedding. Single-column only (pdfmake default, docx no `column.count`). No graphics, tables, headers/footers. Document: "Indian names transliterated to ASCII for ATS safety." |

---

## 5. Implementation Sequence (Phase-by-Phase)

### Phase 1: Free Mode MVP (Weeks 1-4)
**Goal:** Working free audit with all MUST features, zero server-side AI cost.

| Week | Deliverable | Technical Decisions Locked |
|------|-------------|----------------------------|
| 1 | Project scaffold, Astro 5 + Cloudflare adapter, Tailwind v4, D1 schema, `cloudflare.config.ts` | `compatibilityDate: '2026-09-23'`, `entrypoint: '@astrojs/cloudflare/entrypoints/server'`, `prerenderEnvironment: 'node'`, D1 migrations (`0001_init.sql`: users, passes, credits, resumes, payments), bindings: DB, SESSIONS, TURNSTILE_SECRET, RAZORPAY_*_SECRET, MY_ASSETS |
| 2 | Magic Pass auth (Ed25519 gen → SHA-256 hash → D1), IndexedDB via `idb` with typed schema, rate limiter binding, security headers | `crypto.subtle.generateKey({name:"Ed25519"})`, `crypto.subtle.digest('SHA-256')`, `UPDATE credits SET balance=balance-1 WHERE pass_hash=? AND balance>0`, `RATE_LIMITER.limit({key:passHash})`, `_headers` CSP + middleware for dynamic |
| 3 | PDF upload → pdfjs-dist extraction (same-origin worker), ATS X-Ray (text preview + 2-column detection + warning), TF-IDF + Aho-Corasick keyword match, Knockout rules engine | `GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'` (copied to public), column detection via x-coordinate clustering, `natural`/`tfidf` for TF-IDF, `aho-corasick` for phrase match, JSON Logic for knockouts |
| 4 | AI-Slop detection (7 signals, rule engine), Smart Prompt (structured, few-shot, JSON Schema), Tone Profiles (5 levels), Free Audit React Island (`client:visible`), Observability | Slop rules: em-dash count, buzzword list, reveal bridges, staged openers, forced triads, inflated verbs, sentence metrics. Prompt: XML delimiters, `strict: true`, temp 0.1. Tone: vocab allow/block per level. Zod `AuditSchema`. JSON logs with `pass_hash` (truncated), `latency_ms`, `audit_id`. |

**Exit Criteria:** Free user uploads PDF → sees keyword coverage %, slop warnings, knockout risks, X-ray text, tailored bullets (3 variants) → all client-side except AI call for smart prompt.

---

### Phase 2: Paid Mode Launch (Weeks 5-8)
**Goal:** Monetization + premium features. **Requires Workers Paid plan.**

| Week | Deliverable | Technical Decisions Locked |
|------|-------------|----------------------------|
| 5 | Razorpay order creation + webhook, Magic Pass issuance on capture, Turnstile on paid actions | `razorpay.orders.create({amount: paise, currency:'INR', payment_capture:true})`, webhook: `request.text()` → `Razorpay.validateWebhookSignature(raw, sig, secret)`, `INSERT payments ON CONFLICT(razorpay_payment_id) DO UPDATE`, `INSERT passes (pass_hash, credits, expires_at) VALUES (?, ?, ?)` via D1 batch |
| 6 | 4-Way Consistency Check (LinkedIn cheerio parse, GitHub octokit, Portfolio fetch), Side-by-Side Diff (jsdiff word-level, bullet alignment by TF-IDF >0.7) | User-pasted LinkedIn HTML → cheerio. GitHub public API (no auth). `diffWords(old, new, {ignoreCase:true})`. Bullet alignment: TF-IDF cosine >0.7 or position. Per-hunk accept/reject → rebuild bullet. |
| 7 | Chained Application Pack (LinkedIn sync 2 lines, Cold DM template, Cold Email template, Interview Q&A pack), ATS-Safe Export (pdfmake + docx, single-column, standard fonts only) | Prompt chaining: Resume → Tailored → LinkedIn → Outreach → Interview. Shared keyword context. pdfmake: no `columns`, Helvetica only, 1in margins. docx: no `column.count`, Calibri/Arial, `SectionType.CONTINUOUS`. |
| 8 | Paid Audit UI (React Island), Credit balance display, Purchase flow, E2E test suite (Playwright), Accessibility audit (axe-core + NVDA) | `client:visible` for heavy islands. Focus management on MPA navigation. `aria-live="polite"` for dynamic results. Tailwind focus ring contrast ≥3:1. Playwright: free flow, paid flow, accessibility, deployment smoke. |

**Exit Criteria:** User buys credits → gets Magic Pass → runs paid audit with 4-way consistency → sees diff UI → downloads chained pack + ATS-safe PDF/DOCX → exports open in LibreOffice/Word correctly.

---

### Phase 3: Advanced AI + Polish (Weeks 9-12)
**Goal:** Differentiation, accessibility compliance, scale readiness.

| Week | Deliverable | Technical Decisions Locked |
|------|-------------|----------------------------|
| 9 | Truth-Locked Interviewer (evidence checklist + follow-up chain), Prompt evaluation harness (labeled dataset) | LLM generates question + "expected evidence checklist" (≥3 verifiable details: tool, number, name, date). Follow-up: "What version? What config?" Consistency check vs resume bullets. Eval: 50+ labeled good/fabricated answers. |
| 10 | Continuous 4-way monitoring (browser extension for LinkedIn, scheduled Worker for GitHub), Hindi/Hinglish support (transliteration + keyword dict) | Extension: content script + background. Worker cron: `0 */6 * * *` → fetch GitHub → diff → notify. `transliteration` npm for Indic → ASCII. Separate Hindi keyword dictionary. |
| 11 | GCC-specific keyword dictionary, Performance optimization (AI Gateway semantic cache, client-side audit cache), D1 migration rehearsal (table rebuild pattern) | Separate keyword corpus for Captive/GCC hiring. AI Gateway: `cache: true` + custom key (resume_hash + jd_hash). Client: IDB cache last 5 audits. D1 migration: `CREATE TABLE passes_v2... INSERT SELECT... ALTER TABLE passes RENAME TO passes_old; ALTER TABLE passes_v2 RENAME TO passes`. |
| 12 | Full accessibility audit (WCAG 2.1 AA), Load testing (50 concurrent tailors), Documentation sync, Release prep | axe-core + NVDA/VoiceOver/TalkBack manual test. Focus restoration on Astro navigation. Color contrast 3:1. k6/Artillery: 50 concurrent → p99 latency <2s. Update ARCHITECTURE.md, CHANGELOG.md. Tag v1.0.0. |

**Exit Criteria:** Truth-locked interviewer calibrated >80% precision on eval set. Monitoring extension installs + works. Load test passes. Accessibility score >95%. Docs current. Ready for public launch.

---

## 6. Open Decisions (Human Required)

| # | Decision | Context | Options | Recommendation |
|---|----------|---------|---------|----------------|
| **1** | **AI Provider for Structured Outputs** | Phase 1 smart prompt + Phase 2 AI tailoring need `strict: true` JSON Schema | OpenAI (gpt-4o-mini), Anthropic (claude-3-haiku), Cloudflare Workers AI (Llama 3.1 8B) | **OpenAI gpt-4o-mini** — best structured outputs support, cost-effective, low latency. Workers AI as fallback. |
| **2** | **LinkedIn Parsing Strategy** | No public API; user-pasted HTML fragile to DOM changes | (a) User-pasted HTML + cheerio (Phase 2), (b) Browser extension (Phase 3), (c) Partner with LinkedIn API (unlikely) | **Start with (a)**, build extension in Phase 3. Document DOM selectors as brittle. |
| **3** | **Indian Name Handling in ATS-Safe Export** | Standard 14 PDF fonts lack Indic glyphs; docx `CharacterSet` enum incomplete | (a) Transliterate to ASCII (Siddharth), (b) Embed Noto Sans (license OK, but ATS may reject), (c) Warn user "ATS expects ASCII names" | **(a) Transliterate + document** — ATS parsers universally expect ASCII. Use `transliteration` npm. |
| **4** | **Turnstile on Free Tier Actions?** | Free audit currently no bot protection; abuse risk | (a) Turnstile on every audit (adds friction), (b) Rate limit only (2/min per pass), (c) Turnstile after N free audits | **(b) Rate limit only for Phase 1** — Magic Pass already limits. Add Turnstile if abuse detected. |
| **5** | **Pricing Tiers & Credit Packs** | Razorpay integration needs plan definitions | (a) ₹499 / 10 audits, ₹999 / 25 audits, (b) ₹299 / 5, ₹799 / 15, ₹1499 / 40, (c) Subscription ₹199/mo | **Decide before Phase 2 Week 5** — impacts Razorpay order amounts, credit grants, webhook `planCredits` mapping. |
| **6** | **D1 Migration Strategy for Schema Changes** | D1 lacks `ALTER TABLE DROP/RENAME COLUMN` | (a) Design final v1 schema upfront (no changes), (b) Table rebuild pattern (tested), (c) Use Prisma (unsupported on D1) | **(a) Design final v1 schema** — include all Phase 1-3 columns now (e.g., `passes.expires_at`, `credits.version`, `payments.raw_payload`). Avoid migrations entirely. |

---

## 7. Confidence Assessment

| Area | Confidence | Rationale |
|------|------------|-----------|
| **Stack Selection** | 9.5/10 | All libraries verified via Context7; Astro/Cloudflare adapter v15+ current; versions pinned |
| **Architecture Patterns** | 9/10 | Client-server boundary clear; Magic Pass crypto sound; Atomic D1 credit deduction proven; Security headers + rate limiting standard |
| **Feature Feasibility** | 8/10 | Core algorithms (TF-IDF, Aho-Corasick, jsdiff) verified; AI-slop heuristics need calibration; Truth-locked interviewer novel (6/10) |
| **Risk Mitigation** | 8.5/10 | Top 5 risks have concrete mitigations; pdfjs-dist CORS + Razorpay raw body + 10ms CPU are solved by config/decisions |
| **Indian Market Fit** | 8/10 | Knockout patterns, keywords, resume norms documented; GCC keywords + Hindi support need Phase 3 research |
| **Accessibility** | 7.5/10 | Known Astro island focus issues; Tailwind v4 contrast may fail; Requires dedicated audit in Phase 2-3 |
| **Cost/Scale Model** | 7/10 | Workers Paid required ($5/mo); AI tokens ~1M/day at scale → AI Gateway caching essential; D1/KV well within limits |

### Overall Project Confidence: **8.2/10**

**Key Gaps Requiring Phase-Specific Research:**
1. **Phase 1:** pdfjs-dist 2-column detection accuracy benchmark on 50 real Indian resumes
2. **Phase 2:** Razorpay webhook idempotency key handling; test vs live mode secret rotation
3. **Phase 2:** AI provider selection eval (structured outputs + latency + cost)
4. **Phase 3:** Truth-locked interviewer evaluation harness (labeled dataset)
5. **All Phases:** Real screen reader testing (NVDA, VoiceOver, TalkBack) on mobile

---

## 8. Sources Aggregated

- **STACK.md:** Astro Cloudflare adapter v15+, Tailwind v4, pdfjs-dist, D1, Razorpay, Turnstile, pdfmake, docx, Magic Pass, `idb`
- **FEATURES.md:** pdfjs-dist layout detection, jsdiff, docx/pdfmake ATS-safe, TF-IDF/RAKE/YAKE, aho-corasick, knockout patterns, AI-slop signals, prompt engineering, tone profiles, truth-locked interviewer, chained pack, Indian market keywords
- **ARCHITECTURE.md:** Client-server boundary, Magic Pass Ed25519+SHA-256, atomic credit deduction, XML prompt delimiters, strict JSON Schema, rate limiter binding, security headers, Razorpay idempotency, privacy architecture, observability, free tier limits
- **PITFALLS.md:** pdfjs-dist CORS/fake worker, 2-column extraction, font licensing, Razorpay raw body, 10ms CPU limit, D1 ALTER TABLE, Magic Pass timing attack, Turnstile reuse, AI prompt injection, Indian ATS parser failures, accessibility traps, deployment gotchas

---

## 9. Ready for Roadmapper

This SUMMARY.md provides:
- ✅ Locked technical decisions for Phases 1-2
- ✅ Phase structure with entry/exit criteria
- ✅ Top 5 risks with owner/trigger/mitigation
- ✅ 6 open decisions requiring human input
- ✅ Confidence levels per area with rationale
- ✅ Research flags for Phase 1 (pdfjs 2-col), Phase 2 (Razorpay, AI provider), Phase 3 (truth-lock eval, accessibility)

**Next Step:** Run `/gsd-roadmapper` to generate ROADMAP.md from this synthesis.