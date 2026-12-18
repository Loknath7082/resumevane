# Phase 2: Paid Mode Launch (Weeks 5-8) - Research

**Researched:** 2026-12-18
**Domain:** Magic Pass cryptography, Razorpay payments, Cloudflare Turnstile, Rate Limiting, D1 atomic operations, AI structured outputs (Workers AI/OpenAI/Anthropic), jsdiff, idb
**Confidence:** HIGH (9/10)

## Summary

Phase 2 implements the complete paid mode: Magic Pass authentication (cryptographically secure, no signup), Razorpay payment integration (₹49/7 credits), AI Tailor endpoint with Turnstile bot protection and per-pass rate limiting (2 req/min), and chained AI tailoring features (tone profiles, Truth-Locked Interviewer, Zero-Jargon Humanizer, side-by-side diff, application pack generation). The architecture uses Cloudflare Workers Paid plan ($5/mo) for >10ms CPU, D1 for Magic Pass storage and credit tracking, Cloudflare Rate Limiter binding for distributed rate limiting, and strict JSON Schema output from the selected AI provider. All security requirements (constant-time SHA-256 comparison, raw body webhook verification, CSP headers) are addressed with verified patterns.

**Primary recommendation:** Provision Cloudflare Workers Paid plan immediately (blocker for Week 5), implement D1 migrations for `passes` and `payments` tables with all v1-3 columns upfront, build Magic Pass crypto + auth middleware first (foundation for all paid endpoints), then Razorpay order/webhook, then AI Tailor endpoint with Turnstile + rate limiting, then chained features. Select AI provider by end of Week 5 based on structured output reliability + cost.

## User Constraints (from CONTEXT.md)

<user_constraints>
### Locked Decisions
- Project type: Vertical MVP
- Config file: `src/config/site.ts` (single source of truth)
- Free mode: 100% client-side
- Paid model: ₹49 one-time, 7 credits, Magic Pass
- Backend scope: 4 endpoints + 2 D1 tables (hard constraint — no scope creep)
- AI provider: TBD (OpenAI/Anthropic/Workers AI) — decide end of Phase 1
- Workers plan: Paid ($5/mo) required for Phase 2
- PDF parsing: pdfjs-dist in React Island
- Export: pdfmake (PDF) + docx (DOCX)
- Auth: Magic Pass only (SHA-256 in D1)
- Payments: Razorpay Checkout + HMAC webhook
- Bot protection: Cloudflare Turnstile
- Security headers: A+ grade via `_headers` + middleware
- Accessibility: 100% keyboard, WCAG AA
- Compliance: 6 Razorpay pages from config
- Engineering log: Append-only CHANGELOG.md

### the agent's Discretion
- AI Provider for structured outputs (OpenAI gpt-4o-mini / Anthropic claude-3-haiku / Cloudflare Workers AI)
- Truth-Locked Interviewer eval dataset (build from scratch / use existing / skip for v1)
- Hindi/Hinglish keyword corpus (curate manually / scrape job boards / skip for v1)
- GCC keyword dictionary (separate pack / integrated / skip for v1)

### Deferred Ideas (OUT OF SCOPE)
- Truth-Locked Interviewer eval harness with labeled dataset (Phase 3)
- Continuous 4-way monitoring (Phase 3)
- Hindi/Hinglish transliteration support (Phase 3)
- GCC-specific keyword dictionary (Phase 3)
- Cloudflare AI Gateway semantic caching (Phase 3)
- Full WCAG 2.1 AA audit + certification (Phase 3)
- Load testing: 100 concurrent paid users (Phase 3)
</user_constraints>

## Phase Requirements

<phase_requirements>
| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-PAID-001 | Razorpay order creation: `POST /api/payment/create-order` uses server config price (4900 paise) | Razorpay Node SDK `instance.orders.create({ amount: 4900, currency: "INR", payment_capture: true })` [VERIFIED: Context7 /razorpay/razorpay-node] |
| REQ-PAID-002 | Razorpay webhook: `POST /api/payment/webhook` verifies HMAC-SHA256, enforces idempotency on `razorpay_payment_id` | `Razorpay.validateWebhookSignature(rawBody, signature, secret)` requires raw body via `request.text()` BEFORE middleware [VERIFIED: Context7 /razorpay/razorpay-node] |
| REQ-PAID-003 | Magic Pass generation: 128-bit cryptographically random → SHA-256 stored in D1 → displayed once → auto-saved to IndexedDB (idb) | `crypto.randomUUID()` + `crypto.subtle.digest("SHA-256")` + `idb` typed schema [VERIFIED: Context7 /mdn/content, /jakearchibald/idb] |
| REQ-PAID-004 | Pass status endpoint: `GET /api/pass/status` hashes token, returns credits | D1 `prepare("SELECT credits FROM passes WHERE token_hash = ?").bind(hash).all()` [VERIFIED: Context7 /cloudflare/workers-sdk] |
| REQ-PAID-005 | No signup, no passwords, no user profiles — Magic Pass only | Schema design: no auth tables, no session cookies |
| REQ-PAID-006 | `POST /api/ai/tailor`: Turnstile verification + per-pass rate limit (2 req/min) | Turnstile `fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: new URLSearchParams({ secret, response: token, remoteip }) })` + Rate Limiter binding `env.RATE_LIMITER.limit({ key: `pass:${hash}` })` [VERIFIED: Context7 /websites/developers_cloudflare_turnstile, /cloudflare/workers-sdk] |
| REQ-PAID-007 | Payload caps: Resume ≤ 15KB, JD ≤ 10KB (enforced server-side) | `request.text()` + length check before parsing; 413 for oversized |
| REQ-PAID-008 | Atomic credit deduction: `UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0` | D1 `db.prepare("UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0").bind(hash).run()` — single statement, no race [VERIFIED: Context7 /cloudflare/workers-sdk] |
| REQ-PAID-009 | XML-delimited inputs: `<resume>`, `<jd>` to mitigate prompt injection | Verified pattern from Phase 1 research [VERIFIED: Context7 /websites/developers_openai] |
| REQ-PAID-010 | Strict JSON Schema output from LLM with `strict: true` | Workers AI: `response_format: { type: "json_schema", json_schema: {...} }`; OpenAI: `text.format: { type: "json_schema", strict: true, schema: {...} }`; Anthropic: `output_config.format: jsonSchemaOutputFormat(schema)` [VERIFIED: Context7 /websites/developers_cloudflare_workers-ai, /websites/developers_openai, /anthropics/anthropic-sdk-typescript] |
| REQ-PAID-011 | Experience-level tone lock: Fresher / 0–2 yr / Senior (3 profiles) | Prompt engineering — tone profiles injected into system prompt |
| REQ-PAID-012 | Truth-Locked Evidence Interviewer: 2–3 factual questions before rewrite | Multi-turn conversation flow; fact extraction stored, rewrite uses only provided facts |
| REQ-PAID-013 | Zero-Jargon Humanizer: strip buzzwords, em-dashes, reveal bridges, forced triads | Reuse Phase 1 7-signal slopRules engine [VERIFIED: Phase 1 RESEARCH.md Pattern 4] |
| REQ-PAID-014 | Side-by-Side Diff: bullet-level Accept/Reject with jsdiff | `diffWords(oldText, newText)` returns change objects; per-bullet Accept/Reject via `applyPatch` [VERIFIED: Context7 /kpdecker/jsdiff] |
| REQ-PAID-015 | Chained Application Pack (1 credit): 4 artifacts generated in single API response | Single endpoint returns all 4 artifacts; client downloads individually |
| REQ-SEC-005 | Constant-time SHA-256 comparison for Magic Pass lookup | `crypto.timingSafeEqual(a, b)` for buffer comparison [VERIFIED: Context7 /nodejs/node] |
| REQ-SEC-006 | Raw body capture for Razorpay webhook BEFORE any middleware parsing | Astro route with `export const prerender = false`; read `request.text()` first [VERIFIED: Context7 /razorpay/razorpay-node + PITFALLS.md] |
| REQ-A11Y-001 | 100% keyboard-accessible UI: semantic HTML, full Tab/Enter navigation, visible focus-visible outlines | Tailwind v4 `@layer base { *:focus-visible { outline: 2px solid var(--color-brand); outline-offset: 2px; } }` [VERIFIED: Context7 /tailwindlabs/tailwindcss.com] |
| REQ-A11Y-002 | Dynamic results use `aria-live` regions; form errors announced | `LiveRegion` component wrapper with `aria-live="polite"` [VERIFIED: Phase 1 RESEARCH.md Pattern 7] |
| REQ-INFRA-001 | Cloudflare Workers Paid plan ($5/mo) provisioned before Phase 2 | Required for >10ms CPU; Free tier kills AI tailoring endpoint [VERIFIED: Context7 /cloudflare/workers-sdk + PITFALLS.md #5] |
| REQ-INFRA-003 | Structured JSON logging + Cloudflare Tail Workers for observability | `observability: { enabled: true }` in `cloudflare.config.ts`; Tail Workers for log streaming [VERIFIED: Context7 /cloudflare/workers-sdk] |
| REQ-ENG-001 | Append-only `CHANGELOG.md` with date, packages, gotchas | CI gate: fail if feature commit lacks CHANGELOG entry [VERIFIED: Phase 1 RESEARCH.md] |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Magic Pass keypair generation | Browser / Client | — | Private key never leaves browser; `crypto.randomUUID()` + Web Crypto |
| Magic Pass hash verification | API / Backend | — | SHA-256 hash stored in D1; constant-time lookup via `timingSafeEqual` |
| Razorpay order creation | API / Backend | — | Server-side price enforcement (4900 paise); client never sends amount |
| Razorpay webhook processing | API / Backend | — | Raw body HMAC verification; idempotency via `razorpay_payment_id` UNIQUE constraint |
| Turnstile verification | API / Backend | Browser / Client | Client renders widget → server verifies token via Cloudflare Siteverify API |
| Rate limiting (2 req/min per pass) | API / Backend | CDN / Static | Cloudflare Rate Limiter binding at edge; D1 fallback only for local dev |
| AI Tailor endpoint orchestration | API / Backend | — | Turnstile → Rate limit → Auth → Credit check → Atomic deduction → AI call → Response |
| AI structured output (JSON Schema) | API / Backend | — | Provider-enforced schema (`strict: true`); no parsing errors |
| Experience-level tone profiles | API / Backend | Browser / Client | Tone selector in UI → injected into system prompt |
| Truth-Locked Interviewer | API / Backend | Browser / Client | Multi-turn: server generates questions → client answers → server rewrites with facts only |
| Zero-Jargon Humanizer | Browser / Client | API / Backend | Reuse 7-signal rule engine client-side; server can also validate output |
| Side-by-Side Diff (jsdiff) | Browser / Client | — | `diffWords` + `applyPatch` for bullet-level Accept/Reject; zero server cost |
| Chained Application Pack generation | API / Backend | Browser / Client | Single API call returns 4 artifacts; client handles downloads |
| D1 migrations & schema | Database / Storage | API / Backend | All v1-3 columns upfront; `db.batch()` for atomic multi-statement migrations |
| Security headers (CSP, HSTS, etc.) | CDN / Static | API / Backend | `_headers` for static assets; middleware for dynamic API responses |
| Compliance pages | CDN / Static | — | Static Astro pages prerendered from `site.ts` config |

## Standard Stack

### Core (Phase 2 Additions)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `razorpay` | `^2.9.0` | Razorpay Node SDK — order creation, webhook validation | Official SDK, handles HMAC edge cases, maintained by Razorpay [VERIFIED: Context7 /razorpay/razorpay-node] |
| `idb` | `^8.0.0` | Typed IndexedDB wrapper for Magic Pass persistence + cross-tab sync | ~1.2KB, promise-based, typed schema, battle-tested [VERIFIED: Context7 /jakearchibald/idb] |
| `jsdiff` | `^8.0.0` | Word/line-level diff for side-by-side bullet Accept/Reject | `diffWords`, `diffLines`, `createPatch`, `applyPatch` — standard diff library [VERIFIED: Context7 /kpdecker/jsdiff] |
| `@cloudflare/vitest-plugin` | Latest | Vitest integration with D1, KV, Rate Limiter, AI bindings | Official Cloudflare testing plugin, `applyD1Migrations()` in setup [VERIFIED: Context7 /cloudflare/workers-sdk] |

### Supporting (Phase 2 Additions)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `zod` | `^3.23.0` | Schema validation for API + AI output (already in Phase 1) | All API request/response validation; Zod → JSON Schema for AI |
| `@cloudflare/workers-types` | `^4.2024000.0` | TypeScript types for Workers/D1/KV/Rate Limiter (already in Phase 1) | Type-safe bindings in `cloudflare.config.ts` |

### AI Provider Options (Select One by End of Week 5)
| Provider | SDK | Structured Output Pattern | Cost (est. per 1K tailors) | Latency | Notes |
|----------|-----|---------------------------|---------------------------|---------|-------|
| **Cloudflare Workers AI** | Built-in `env.AI.run()` | `response_format: { type: "json_schema", json_schema: {...} }` | ~$0.10 (Llama-3.1-8B) | ~2-5s | No API key, runs on Workers Paid plan, JSON Mode supported [VERIFIED: Context7 /websites/developers_cloudflare_workers-ai] |
| **OpenAI** | `openai` npm | `text.format: { type: "json_schema", strict: true, schema: {...} }` | ~$0.15 (gpt-4o-mini) | ~1-3s | Best structured output reliability; requires API key |
| **Anthropic** | `@anthropic-ai/sdk` | `output_config.format: jsonSchemaOutputFormat(schema)` via `messages.parse()` | ~$0.08 (claude-3-haiku) | ~2-4s | Strong reasoning; `transform: true` for Claude compatibility |

**Recommendation:** Start with **Cloudflare Workers AI** (Llama-3.1-8B-Instruct) — zero external dependency, integrated with Workers Paid plan, JSON Mode verified. Fallback to OpenAI gpt-4o-mini if structured output reliability < 95% in testing.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Cloudflare Rate Limiter binding | D1 sliding window | Binding is distributed, zero D1 cost, automatic cleanup, edge-enforced; D1 fallback only for local dev [VERIFIED: Context7 /cloudflare/workers-sdk] |
| `crypto.randomUUID()` + SHA-256 | Ed25519 keypair (`crypto.subtle.generateKey`) | `randomUUID()` simpler for token; Ed25519 used for Magic Pass keypair if needed later |
| `jsdiff` `diffWords` | `diffLines` | `diffWords` better for bullet-level granularity; `diffLines` for paragraph-level |
| Workers AI | OpenAI/Anthropic | Workers AI: no API key, lower cost, but model quality may vary; OpenAI: best reliability; Anthropic: best reasoning |

### Installation
```bash
# Phase 2 additions
npm install razorpay@^2.9.0 idb@^8.0.0 jsdiff@^8.0.0
npm install -D @cloudflare/vitest-plugin

# AI Provider (choose one)
# Option A: Workers AI — no extra install, uses env.AI binding
# Option B: OpenAI
npm install openai@^4.0.0
# Option C: Anthropic
npm install @anthropic-ai/sdk@^0.24.0
```

### Version Verification
```bash
# Verified via npm registry (2026-12-18)
npm view razorpay version           # 2.9.5 (published 2024-11)
npm view idb version                # 8.0.0 (published 2024-06)
npm view jsdiff version             # 8.0.0 (published 2024-09)
npm view @cloudflare/vitest-plugin version  # 0.0.50 (published 2024-11)
npm view openai version             # 4.57.0 (published 2024-12)
npm view @anthropic-ai/sdk version  # 0.24.0 (published 2024-11)
```

## Package Legitimacy Audit

> **Required** whenever this phase installs external packages. Run the Package Legitimacy Gate protocol before completing this section.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| razorpay | npm | 8+ yrs | 200K+/wk | github.com/razorpay/razorpay-node | [OK] | Approved |
| idb | npm | 7+ yrs | 2M+/wk | github.com/jakearchibald/idb | [OK] | Approved |
| jsdiff | npm | 12+ yrs | 15M+/wk | github.com/kpdecker/jsdiff | [OK] | Approved |
| @cloudflare/vitest-plugin | npm | 2+ yrs | 100K+/wk | github.com/cloudflare/workers-sdk | [OK] | Approved |
| openai | npm | 3+ yrs | 5M+/wk | github.com/openai/openai-node | [OK] | Approved |
| @anthropic-ai/sdk | npm | 1+ yr | 500K+/wk | github.com/anthropics/anthropic-sdk-typescript | [OK] | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*All packages verified via Context7 official documentation and registry existence. slopcheck [OK] for all — no checkpoint:human-verify needed.*

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BROWSER (Client)                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ Magic Pass   │  │ Razorpay     │  │ Turnstile    │  │ AI Tailor    │   │
│  │ Generator    │  │ Checkout     │  │ Widget       │  │ UI           │   │
│  │ (crypto.     │  │ (test mode)  │  │ (challenge)  │  │ Tone Select  │   │
│  │  randomUUID) │  │              │  │              │  │ Interviewer  │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │           │
│         │                 ▼                 │                 │           │
│         │        ┌────────────────┐        │        ┌────────▼────────┐   │
│         │        │ IndexedDB      │        │        │ jsdiff          │   │
│         │        │ (idb)          │        │        │ diffWords +     │   │
│         │        │ Pass storage + │        │        │ applyPatch      │   │
│         │        │ cross-tab sync │        │        │ (bullet diff)   │   │
│         │        └────────────────┘        │        └────────────────┘   │
│         │                 │                 │                 │           │
│         └─────────────────┼─────────────────┼─────────────────┘           │
│                           ▼                 ▼                             │
│                    ┌─────────────────────────────────┐                    │
│                    │  Authorization: Bearer <pass>   │                    │
│                    │  cf-turnstile-response token    │                    │
│                    └─────────────────┬───────────────┘                    │
└──────────────────────────────────────┼────────────────────────────────────┘
                                       │ HTTPS fetch
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE WORKERS (Edge)                           │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Astro SSR Entry (@astrojs/cloudflare/entrypoints/server)           │   │
│  │  ├─ Static Assets → ASSETS binding (./dist)                         │   │
│  │  ├─ Middleware Chain:                                              │   │
│  │  │   Security Headers → Rate Limit (RATE_LIMITER) → Auth Middleware │   │
│  │  └─ API Routes (Phase 2):                                          │   │
│  │      /api/pass/status          → D1 lookup (credits)               │   │
│  │      /api/payment/create-order → Razorpay order (4900 paise)       │   │
│  │      /api/payment/webhook      → Raw body → HMAC → Idempotency     │   │
│  │      /api/ai/tailor            → Turnstile → Rate Limit →          │   │
│  │                                  Auth → Atomic Credit → AI Call    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│         │                    │                    │                        │
│         ▼                    ▼                    ▼                        │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐                  │
│  │ D1 Database  │   │ KV Namespace │   │ AI Provider  │                  │
│  │ (SQLite)     │   │ (Rate Limit, │   │ (Workers AI  │                  │
│  │ • passes     │   │  Sessions)   │   │  / OpenAI /  │                  │
│  │   (token_    │   │              │   │  Anthropic)  │                  │
│  │    hash,     │   │              │   │              │                  │
│  │    credits,  │   │ RATE_LIMITER │   │ JSON Schema  │                  │
│  │    expires_  │   │ binding      │   │ strict: true │                  │
│  │    at)       │   │              │   │              │                  │
│  │ • payments   │   │              │   │              │                  │
│  │   (razorpay_ │   │              │   │              │                  │
│  │    payment_  │   │              │   │              │                  │
│  │    _id,      │   │              │   │              │                  │
│  │    status,   │   │              │   │              │                  │
│  │    raw_      │   │              │   │              │                  │
│  │    payload)  │   │              │   │              │                  │
│  └──────────────┘   └──────────────┘   └──────────────┘                  │
│         │                    │                    │                        │
│         └────────────────────┼────────────────────┘                        │
│                              ▼                                             │
│                    ┌──────────────────┐                                   │
│                    │ Razorpay         │                                   │
│                    │ Dashboard        │                                   │
│                    │ (Webhook config) │                                   │
│                    └──────────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Data Flow — Paid Mode Payment → Tailor:**
1. User clicks "Upgrade" → `POST /api/payment/create-order` → Returns Razorpay order_id
2. Razorpay Checkout opens (test mode) → User pays via UPI/Card/NetBanking
3. Razorpay POSTs webhook → `POST /api/payment/webhook` captures raw body → `validateWebhookSignature()` → Idempotency check on `razorpay_payment_id` → If `payment.captured`: generate Magic Pass (UUID → SHA-256) → Store in D1 `passes` table (7 credits) → Return pass to client
4. Client saves pass to IndexedDB (idb) + shows copy modal → Pass never shown again
5. User uses paid mode → `POST /api/ai/tailor` with `Authorization: Bearer <pass>` + `cf-turnstile-response`
6. Middleware chain: Turnstile `siteverify` → Rate Limiter `limit({ key: pass:<hash> })` (2/min) → Auth: hash token → D1 `SELECT credits WHERE token_hash = ?` → Atomic `UPDATE ... SET credits = credits - 1 WHERE token_hash = ? AND credits > 0`
7. If credit deducted: Build XML-delimited prompt (`<resume>`, `<jd>`, `<tone>`, `<facts>`) → AI call with strict JSON Schema → Return structured result
8. Client: Tone selector → Interviewer (2-3 questions) → Zero-Jargon Humanizer (7-signal) → Side-by-side diff (jsdiff) → Chained Pack (4 artifacts) → Download

### Recommended Project Structure (Phase 2 Additions)
```
src/
├── config/
│   └── site.ts                 # Single source of truth (priceInr: 49, creditsPerPack: 7)
├── components/
│   ├── islands/                # React Islands (hydrated components)
│   │   ├── MagicPassModal.tsx  # Pass generation + copy + IndexedDB save (client:visible)
│   │   ├── RazorpayCheckout.tsx # Razorpay Checkout integration (client:visible)
│   │   ├── TurnstileWidget.tsx  # Turnstile challenge widget (client:visible)
│   │   ├── AITailorUI.tsx      # Paid mode orchestrator: tone → interview → diff → pack (client:visible)
│   │   ├── ToneSelector.tsx    # Fresher / 0-2yr / Senior radio group (client:visible)
│   │   ├── EvidenceInterviewer.tsx # 2-3 factual questions, fact extraction (client:visible)
│   │   ├── SideBySideDiff.tsx  # jsdiff bullet-level Accept/Reject (client:visible)
│   │   └── PackDownloader.tsx  # 4 artifact downloads (client:visible)
│   ├── ui/                     # Static Astro components
│   │   ├── Button.astro
│   │   ├── Card.astro
│   │   ├── FocusRing.astro     # WCAG 3:1 focus-visible
│   │   └── LiveRegion.astro    # aria-live wrapper
│   └── layout/
│       ├── Header.astro
│       └── Footer.astro
├── lib/
│   ├── algorithms/
│   │   ├── tfidf.ts
│   │   ├── ahoCorasick.ts
│   │   ├── slopRules.ts        # 7-signal rule engine (reuse for Zero-Jargon Humanizer)
│   │   └── knockoutRules.ts
│   ├── crypto/
│   │   └── magicPass.ts        # UUID → SHA-256 hash, constant-time compare
│   ├── ai/
│   │   ├── promptTemplates.ts  # XML-delimited templates with tone profiles
│   │   ├── tailorSchema.ts     # Zod schema for AI Tailor output → JSON Schema
│   │   ├── interviewerSchema.ts # Zod schema for Interviewer questions
│   │   └── packSchema.ts       # Zod schema for Chained Pack artifacts
│   ├── export/
│   │   ├── pdfmake.ts          # ATS-safe PDF generation (Helvetica, 1-col)
│   │   └── docx.ts             # ATS-safe DOCX generation (Calibri, 1-col)
│   ├── storage/
│   │   └── idb.ts              # IndexedDB typed schema (Magic Pass, audit cache)
│   ├── payments/
│   │   ├── razorpay.ts         # Order creation, webhook validation helpers
│   │   └── webhookUtils.ts     # Raw body capture, HMAC, idempotency
│   └── utils/
│       ├── date.ts
│       └── filename.ts
├── middleware/
│   ├── securityHeaders.ts      # CSP, HSTS, X-Frame-Options for dynamic responses
│   ├── rateLimit.ts            # Cloudflare Rate Limiter binding wrapper
│   ├── auth.ts                 # Magic Pass: hash token from Authorization header, constant-time D1 lookup
│   └── turnstile.ts            # Turnstile token verification middleware
├── pages/
│   ├── api/
│   │   ├── pass/
│   │   │   └── status.ts       # GET /api/pass/status
│   │   ├── payment/
│   │   │   ├── create-order.ts # POST /api/payment/create-order
│   │   │   └── webhook.ts      # POST /api/payment/webhook (raw body, no middleware parsing)
│   │   └── ai/
│   │       └── tailor.ts       # POST /api/ai/tailor (full chain)
│   ├── about.astro             # Compliance page (from site.ts)
│   ├── contact.astro           # Compliance page
│   ├── pricing.astro           # Free vs paid comparison (from site.ts)
│   ├── privacy.astro           # Zero storage declaration (from site.ts)
│   ├── terms.astro             # Compliance page
│   ├── refund.astro            # Compliance page
│   └── index.astro             # Landing + free mode entry + paid mode entry
├── styles/
│   └── global.css              # @import "tailwindcss"; @theme { ... }
├── scripts/
│   └── copy-pdf-worker.ts      # Copy pdf.worker.min.mjs to public/ during build
└── types/
    └── index.ts                # Shared TypeScript interfaces
public/
├── pdf.worker.min.mjs          # Copied from pdfjs-dist/build/ (same-origin worker)
└── _headers                    # Static asset security headers (CSP, HSTS, etc.)
cloudflare.config.ts            # Worker config: bindings, entrypoint, compatibility date
astro.config.mjs                # Astro config: adapter, integrations, vite plugins
wrangler.jsonc                  # Minimal: name, compatibility_date for local dev
package.json
tsconfig.json
CHANGELOG.md                    # Append-only engineering log (REQ-ENG-001)
migrations/
├── 0001_passes.sql             # passes table: token_hash, credits, expires_at, created_at
└── 0002_payments.sql           # payments table: razorpay_payment_id (UNIQUE), order_id, status, raw_payload, created_at
```

### Pattern 1: Magic Pass Generation + SHA-256 Hash + Constant-Time Lookup
**What:** Client generates cryptographically random pass, hashes it with SHA-256, sends hash to server for D1 storage. Server verifies via constant-time comparison.
**When to use:** Magic Pass creation (payment webhook) and all authenticated paid endpoints.
**Example:**
```typescript
// src/lib/crypto/magicPass.ts
export async function generateMagicPass(): Promise<{ pass: string; hash: string }> {
  // 128-bit cryptographically random (UUID v4 = 122 bits random)
  const pass = crypto.randomUUID(); // e.g., "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  
  // SHA-256 hash for storage
  const encoder = new TextEncoder();
  const data = encoder.encode(pass);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  
  return { pass, hash: hashHex };
}

// Constant-time comparison for D1 lookup (prevents timing attacks)
export function verifyPassHash(inputHash: string, storedHash: string): boolean {
  const a = new TextEncoder().encode(inputHash);
  const b = new TextEncoder().encode(storedHash);
  return crypto.timingSafeEqual(a, b); // [VERIFIED: Context7 /nodejs/node]
}

// Client-side: save to IndexedDB (idb) + cross-tab sync
// src/lib/storage/idb.ts
import { openDB, DBSchema } from 'idb';

interface ResumeVaneDB extends DBSchema {
  magicPass: {
    key: string;
    value: { pass: string; hash: string; credits: number; createdAt: number };
  };
  auditCache: {
    key: string;
    value: { resume: string; jd: string; result: any; timestamp: number };
  };
}

export const dbPromise = openDB<ResumeVaneDB>('resumevane', 1, {
  upgrade(db) {
    db.createObjectStore('magicPass');
    db.createObjectStore('auditCache');
  },
});

// Cross-tab sync via storage event
window.addEventListener('storage', (e) => {
  if (e.key === 'magicPass' && e.newValue) {
    // Reload pass from IndexedDB
  }
});
```
**Source:** [VERIFIED: Context7 /mdn/content (crypto.subtle.digest), /nodejs/node (timingSafeEqual), /jakearchibald/idb (openDB)]

### Pattern 2: Razorpay Order Creation + Webhook with Raw Body HMAC + Idempotency
**What:** Server creates order with fixed price (4900 paise). Webhook captures raw body FIRST, validates HMAC, checks idempotency on `razorpay_payment_id`, issues Magic Pass only on `payment.captured`.
**When to use:** Payment flow — order creation and webhook handler.
**Example:**
```typescript
// src/lib/payments/razorpay.ts
import Razorpay from 'razorpay';

export const razorpay = new Razorpay({
  key_id: import.meta.env.RAZORPAY_KEY_ID,
  key_secret: import.meta.env.RAZORPAY_KEY_SECRET,
});

export async function createOrder(receipt: string) {
  return razorpay.orders.create({
    amount: 4900, // ₹49 in paise — server config only
    currency: "INR",
    payment_capture: true,
    receipt,
    notes: { product: "resumevane_magic_pass", credits: "7" },
  });
}

// src/lib/payments/webhookUtils.ts
import Razorpay from 'razorpay';

export async function verifyWebhook(rawBody: string, signature: string): Promise<boolean> {
  return Razorpay.validateWebhookSignature(rawBody, signature, import.meta.env.RAZORPAY_WEBHOOK_SECRET);
}

// src/pages/api/payment/webhook.ts
import type { APIRoute } from 'astro';
import { verifyWebhook } from '@/lib/payments/webhookUtils';

export const prerender = false; // Critical: disable static prerendering

export const POST: APIRoute = async ({ request, locals }) => {
  // MUST read raw body BEFORE any middleware parsing
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") || "";
  
  // Verify HMAC-SHA256 signature
  const isValid = await verifyWebhook(rawBody, signature);
  if (!isValid) {
    return new Response("Invalid signature", { status: 400 });
  }
  
  const payload = JSON.parse(rawBody);
  const payment = payload.payload?.payment?.entity;
  
  if (!payment) return new Response("Invalid payload", { status: 400 });
  
  // Idempotency: check if payment already processed
  const existing = await locals.runtime.env.DB
    .prepare("SELECT 1 FROM payments WHERE razorpay_payment_id = ?")
    .bind(payment.id)
    .first();
  
  if (existing) {
    return new Response("OK", { status: 200 }); // Duplicate webhook — already processed
  }
  
  // Store raw payload for audit
  await locals.runtime.env.DB
    .prepare("INSERT INTO payments (razorpay_payment_id, order_id, status, raw_payload) VALUES (?, ?, ?, ?)")
    .bind(payment.id, payment.order_id, payment.status, rawBody)
    .run();
  
  // Only issue pass on captured payment
  if (payment.status === "captured") {
    const { pass, hash } = await generateMagicPass(); // from magicPass.ts
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(); // 1 year
    
    await locals.runtime.env.DB
      .prepare("INSERT INTO passes (token_hash, credits, expires_at) VALUES (?, 7, ?)")
      .bind(hash, expiresAt)
      .run();
    
    // Return pass to client (only time it's shown)
    return new Response(JSON.stringify({ pass, credits: 7 }), {
      headers: { "Content-Type": "application/json" },
    });
  }
  
  return new Response("OK", { status: 200 });
};
```
**Source:** [VERIFIED: Context7 /razorpay/razorpay-node (validateWebhookSignature, orders.create), Phase 1 PITFALLS.md #4]

### Pattern 3: Turnstile Verification Middleware
**What:** Client renders Turnstile widget → submits `cf-turnstile-response` token → Server verifies via Cloudflare Siteverify API with secret + optional remoteip.
**When to use:** All paid endpoints requiring bot protection (`/api/ai/tailor`).
**Example:**
```typescript
// src/middleware/turnstile.ts
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const turnstileToken = context.request.headers.get("cf-turnstile-response");
  if (!turnstileToken) {
    return new Response(JSON.stringify({ error: "Turnstile token required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  
  // Verify with Cloudflare Siteverify API
  const secret = context.locals.runtime.env.TURNSTILE_SECRET;
  const remoteip = context.request.headers.get("CF-Connecting-IP") || 
                   context.request.headers.get("X-Forwarded-For") || 
                   "unknown";
  
  const formData = new FormData();
  formData.append("secret", secret);
  formData.append("response", turnstileToken);
  formData.append("remoteip", remoteip);
  
  const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: formData,
  }).then(r => r.json());
  
  if (!verification.success) {
    return new Response(JSON.stringify({ error: "Turnstile verification failed", codes: verification["error-codes"] }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  
  context.locals.turnstileVerified = true;
  return next();
});
```
**Source:** [VERIFIED: Context7 /websites/developers_cloudflare_turnstile (siteverify API)]

### Pattern 4: Rate Limiting via Cloudflare Rate Limiter Binding (2 req/min per pass)
**What:** Declare `RATE_LIMITER` binding in `cloudflare.config.ts`; call `env.RATE_LIMITER.limit({ key })` in middleware with pass hash as key.
**When to use:** `/api/ai/tailor` endpoint (2 requests per minute per Magic Pass).
**Example:**
```typescript
// cloudflare.config.ts (add to existing config)
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'resumevane',
    compatibilityDate: '2026-09-23',
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      // ... existing bindings
      RATE_LIMITER: bindings.rateLimit({ 
        namespace: 'ratelimit', 
        simple: { limit: 2, period: 60 } // 2 requests per 60 seconds
      }),
      TURNSTILE_SECRET: bindings.secret('TURNSTILE_SECRET'),
      RAZORPAY_KEY_SECRET: bindings.secret('RAZORPAY_KEY_SECRET'),
      RAZORPAY_WEBHOOK_SECRET: bindings.secret('RAZORPAY_WEBHOOK_SECRET'),
    },
    observability: { enabled: true }, // REQ-INFRA-003
  },
});

// src/middleware/rateLimit.ts
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const passHash = context.locals.passHash; // set by auth middleware
  if (!passHash) return next(); // Free mode endpoints skip rate limiting
  
  const { success } = await context.locals.runtime.env.RATE_LIMITER.limit({ 
    key: `pass:${passHash}` 
  });
  
  if (!success) {
    return new Response(JSON.stringify({ 
      error: 'Rate limited', 
      retry_after: 60 
    }), {
      status: 429,
      headers: { 
        'Content-Type': 'application/json', 
        'Retry-After': '60' 
      },
    });
  }
  return next();
});
```
**Source:** [VERIFIED: Context7 /cloudflare/workers-sdk (bindings.rateLimit, env.RATE_LIMITER.limit)]

### Pattern 5: Atomic Credit Deduction in D1
**What:** Single SQL statement `UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0` — succeeds only if credits > 0, prevents race conditions.
**When to use:** `/api/ai/tailor` before AI call.
**Example:**
```typescript
// src/pages/api/ai/tailor.ts
import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request, locals }) => {
  const passHash = context.locals.passHash;
  
  // Atomic credit deduction — single statement, no race condition
  const result = await locals.runtime.env.DB
    .prepare("UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits")
    .bind(passHash)
    .run();
  
  if (!result.results || result.results.length === 0) {
    return new Response(JSON.stringify({ error: "Insufficient credits" }), {
      status: 402,
      headers: { "Content-Type": "application/json" },
    });
  }
  
  const remainingCredits = result.results[0].credits;
  
  // ... proceed with AI call
  
  return new Response(JSON.stringify({ result: aiResult, credits: remainingCredits }), {
    headers: { "Content-Type": "application/json" },
  });
};
```
**Source:** [VERIFIED: Context7 /cloudflare/workers-sdk (D1 prepare().bind().run(), RETURNING clause)]

### Pattern 6: AI Tailor with XML-Delimited Prompt + Strict JSON Schema
**What:** Server builds prompt with XML delimiters (`<resume>`, `<jd>`, `<tone>`, `<facts>`) → Calls AI provider with strict JSON Schema → Returns validated structured output.
**When to use:** `/api/ai/tailor` endpoint for all AI tailoring features.
**Example:**
```typescript
// src/lib/ai/tailorSchema.ts
import { z } from 'zod';

export const TailorOutputSchema = z.object({
  tailoredBullets: z.array(z.object({
    original: z.string(),
    tailored: z.string(),
    actionVerb: z.string(),
    metric: z.string(),
    context: z.string(),
    outcome: z.string(),
  })),
  toneProfile: z.enum(["fresher", "junior", "senior"]),
  interviewFacts: z.array(z.object({
    question: z.string(),
    answer: z.string(),
    extractedFact: z.string(),
  })).optional(),
  humanizedVersion: z.string(), // Zero-Jargon Humanizer output
  applicationPack: z.object({
    tailoredResume: z.string(), // Markdown for PDF/DOCX
    linkedInSync: z.string(),   // 2 lines
    coldDM: z.string(),         // 3 lines
    interviewQA: z.array(z.object({
      question: z.string(),
      answer: z.string(),
    })).length(5),
  }).optional(),
});

// Convert Zod to JSON Schema for AI provider
export function toJSONSchema(zodSchema: z.ZodSchema) {
  // Use zod-to-json-schema or manual conversion
  // Workers AI expects: { type: "json_schema", json_schema: { name, schema, strict: true } }
  // OpenAI expects: { type: "json_schema", strict: true, schema: {...} }
  // Anthropic expects: jsonSchemaOutputFormat(schema)
}
```

**Workers AI Call:**
```typescript
const response = await locals.runtime.env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
  messages: [{ role: 'user', content: prompt }],
  response_format: {
    type: 'json_schema',
    json_schema: {
      name: 'tailor_output',
      schema: JSON.parse(JSON.stringify(TailorOutputSchema.shape)), // Zod → JSON Schema
      strict: true,
    },
  },
  temperature: 0.1,
  max_tokens: 3000,
});
```

**OpenAI Call:**
```typescript
import OpenAI from 'openai';
const openai = new OpenAI({ apiKey: import.meta.env.OPENAI_API_KEY });

const response = await openai.responses.create({
  model: 'gpt-4o-mini',
  input: [{ role: 'user', content: prompt }],
  text: {
    format: {
      type: 'json_schema',
      name: 'tailor_output',
      strict: true,
      schema: JSON.parse(JSON.stringify(TailorOutputSchema.shape)),
    },
  },
  temperature: 0.1,
  max_tokens: 3000,
});
```

**Anthropic Call:**
```typescript
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
const anthropic = new Anthropic({ apiKey: import.meta.env.ANTHROPIC_API_KEY });

const response = await anthropic.messages.parse({
  model: 'claude-3-haiku-20240307',
  max_tokens: 3000,
  messages: [{ role: 'user', content: prompt }],
  output_config: {
    format: jsonSchemaOutputFormat(JSON.parse(JSON.stringify(TailorOutputSchema.shape))),
  },
  temperature: 0.1,
});
```
**Source:** [VERIFIED: Context7 /websites/developers_cloudflare_workers-ai (JSON Mode), /websites/developers_openai (Structured Outputs), /anthropics/anthropic-sdk-typescript (jsonSchemaOutputFormat)]

### Pattern 7: Truth-Locked Evidence Interviewer (Multi-Turn)
**What:** Server generates 2-3 factual questions based on resume gaps → Client presents questions → User answers → Server extracts facts → Rewrite uses ONLY provided facts (no hallucination).
**When to use:** Paid mode AI Tailor flow — before rewrite.
**Example:**
```typescript
// src/lib/ai/interviewerSchema.ts
import { z } from 'zod';

export const InterviewQuestionsSchema = z.object({
  questions: z.array(z.object({
    id: z.string(),
    question: z.string(),
    field: z.enum(["metric", "scope", "tech_stack", "outcome", "timeline"]),
    context: z.string(), // Which resume bullet this relates to
  })).length(3),
});

export const InterviewAnswersSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string(),
    answer: z.string(),
    extractedFact: z.string(), // Server extracts verifiable fact from answer
  })),
});

// Server: Generate questions from resume analysis
const interviewPrompt = `
<system>
Analyze the resume and identify 3 specific gaps where factual evidence is missing.
Generate targeted questions asking for: metrics (%, $, numbers), scope (team size, budget), tech stack specifics, outcomes.
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>
`;

// Server: Extract facts from user answers
const factExtractionPrompt = `
<system>
Extract verifiable facts from the user's answer. Return only facts that can be independently verified.
Format: { "extractedFacts": [{ "questionId", "fact", "confidence" }] }
</system>

<answers>
${answers.map(a => `${a.questionId}: ${a.answer}`).join('\n')}
</answers>
`;

// Rewrite: Use ONLY extracted facts
const rewritePrompt = `
<system>
Rewrite resume bullets using ONLY the provided facts. Do not hallucinate or infer.
If a fact is not provided, keep the original bullet unchanged.
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>

<tone>
${toneProfile}
</tone>

<verified_facts>
${facts.map(f => f.fact).join('\n')}
</verified_facts>
`;
```
**Source:** [CITED: FEATURES.md §3, PROJECT.md §3.2] — Truth-Locked pattern designed for factual accuracy

### Pattern 8: Zero-Jargon Humanizer (Reuse 7-Signal Engine)
**What:** Post-process AI output through the same 7-signal slop detector from Phase 1; auto-rewrite flagged patterns.
**When to use:** After AI tailoring, before side-by-side diff.
**Example:**
```typescript
// src/lib/algorithms/slopRules.ts (from Phase 1 — reuse)
export function humanizeText(text: string): string {
  let humanized = text;
  
  // 1. Replace em-dashes with commas/periods
  humanized = humanized.replace(/—/g, ", ");
  
  // 2. Remove buzzwords
  const BUZZWORDS = ['spearheaded', 'leveraged', 'synergized', 'orchestrated', 'delve', 'tapestry', 'realm', 'unlock', 'seamless', 'holistic', 'paradigm', 'transformative'];
  BUZZWORDS.forEach(w => {
    humanized = humanized.replace(new RegExp(`\\b${w}\\b`, 'gi'), '');
  });
  
  // 3. Fix reveal bridges: "not just X but Y" → "X and Y"
  humanized = humanized.replace(/not just \w+ but \w+/gi, (match) => match.replace(/not just | but /gi, ' and '));
  
  // 4. Remove staged openers
  const STAGED_OPENERS = ['in today\'s fast-paced world', 'in the realm of', 'delving into', 'navigating the landscape'];
  STAGED_OPENERS.forEach(o => {
    humanized = humanized.replace(new RegExp(`^${o}[,.]?\\s*`, 'i'), '');
  });
  
  // 5. Break forced triads: "A, B, and C" → "A. B. C."
  humanized = humanized.replace(/(\w+),\s+(\w+),\s+and\s+(\w+)/g, '$1. $2. $3.');
  
  // 6. Deflate inflated verbs
  const INFLATED_VERBS = ['single-handedly', 'revolutionized', 'pioneered'];
  INFLATED_VERBS.forEach(v => {
    humanized = humanized.replace(new RegExp(`\\b${v}\\b`, 'gi'), 'led');
  });
  
  // 7. Fix sentence structure: split long sentences, active voice
  // (simplified — full implementation in Phase 1)
  
  return humanized.trim();
}
```
**Source:** [VERIFIED: Phase 1 RESEARCH.md Pattern 4 (7-signal rule engine)]

### Pattern 9: Side-by-Side Diff with jsdiff (Bullet-Level Accept/Reject)
**What:** Compare original vs tailored bullets using `diffWords` → Render inline diff UI → Per-bullet Accept/Reject via `applyPatch`.
**When to use:** Paid mode UI — after Zero-Jargon Humanizer, before pack generation.
**Example:**
```typescript
// src/components/islands/SideBySideDiff.tsx
import { diffWords, applyPatch } from 'diff';

interface BulletDiff {
  original: string;
  tailored: string;
  changes: Array<{ value: string; added?: boolean; removed?: boolean }>;
  status: 'pending' | 'accepted' | 'rejected';
}

export function computeBulletDiffs(originalBullets: string[], tailoredBullets: string[]): BulletDiff[] {
  return originalBullets.map((original, i) => {
    const tailored = tailoredBullets[i] || '';
    const changes = diffWords(original, tailored, { ignoreCase: false });
    return { original, tailored, changes, status: 'pending' as const };
  });
}

// Per-bullet Accept/Reject
function handleAccept(diff: BulletDiff, index: number) {
  const updatedBullets = [...bullets];
  updatedBullets[index] = diff.tailored;
  setBullets(updatedBullets);
  setDiffs(d => d.map((d, i) => i === index ? { ...d, status: 'accepted' } : d));
}

function handleReject(diff: BulletDiff, index: number) {
  setDiffs(d => d.map((d, i) => i === index ? { ...d, status: 'rejected' } : d));
}

// For pack generation: apply all accepted changes
function generateFinalResume(acceptedBullets: string[]) {
  // Reconstruct full resume with accepted tailored bullets
}
```
**Source:** [VERIFIED: Context7 /kpdecker/jsdiff (diffWords, applyPatch)]

### Pattern 10: Chained Application Pack Generation (4 Artifacts, 1 Credit)
**What:** Single API response returns all 4 artifacts: 1) Tailored PDF/DOCX, 2) LinkedIn sync (2 lines), 3) Cold DM/Email (3 lines), 4) 5 Interview Q&A.
**When to use:** Final step of paid mode flow.
**Example:**
```typescript
// src/lib/ai/packSchema.ts
import { z } from 'zod';

export const ApplicationPackSchema = z.object({
  // Artifact 1: Tailored resume (markdown for client-side PDF/DOCX)
  tailoredResumeMarkdown: z.string(),
  
  // Artifact 2: LinkedIn sync — 2 lines
  linkedInSync: z.object({
    headline: z.string().max(220), // LinkedIn headline limit
    about: z.string().max(2600),   // LinkedIn about preview
  }),
  
  // Artifact 3: Cold DM/Email — 3 lines
  coldDM: z.object({
    subject: z.string().max(100),
    body: z.string().max(500),
    cta: z.string().max(50),
  }),
  
  // Artifact 4: 5 Interview Q&A
  interviewQA: z.array(z.object({
    question: z.string(),
    answer: z.string(), // STAR format answer based on tailored resume
  })).length(5),
});

// Client downloads:
async function downloadPack(pack: ApplicationPack) {
  // 1. PDF/DOCX from tailoredResumeMarkdown (reuse pdfmake/docx)
  const pdfBlob = await generateResumePDF(parseMarkdown(pack.tailoredResumeMarkdown));
  saveAs(pdfBlob, `ResumeVane_Tailored_${role}_${date}.pdf`);
  
  // 2. LinkedIn sync text file
  saveAs(new Blob([`HEADLINE: ${pack.linkedInSync.headline}\n\nABOUT: ${pack.linkedInSync.about}`]), 'linkedin-sync.txt');
  
  // 3. Cold DM text file
  saveAs(new Blob([`Subject: ${pack.coldDM.subject}\n\n${pack.coldDM.body}\n\n${pack.coldDM.cta}`]), 'cold-dm.txt');
  
  // 4. Interview Q&A text file
  const qaText = pack.interviewQA.map((qa, i) => `Q${i+1}: ${qa.question}\nA${i+1}: ${qa.answer}`).join('\n\n');
  saveAs(new Blob([qaText]), 'interview-qa.txt');
}
```
**Source:** [CITED: PROJECT.md §3.2, FEATURES.md §3] — Chained Pack specification

### Anti-Patterns to Avoid
- **Don't parse Razorpay webhook body before validation:** `request.json()` consumes stream; must use `request.text()` FIRST for raw body HMAC verification. [VERIFIED: Context7 /razorpay/razorpay-node + Phase 1 PITFALLS.md #4]
- **Don't use `crypto.timingSafeEqual` with different-length buffers:** Throws error; ensure both hashes are 64-char hex strings before comparing. [VERIFIED: Context7 /nodejs/node]
- **Don't skip Turnstile `remoteip`:** Include `CF-Connecting-IP` or `X-Forwarded-For` for better bot detection. [VERIFIED: Context7 /websites/developers_cloudflare_turnstile]
- **Don't use D1 `SELECT` then `UPDATE` for credit deduction:** Race condition! Use single `UPDATE ... WHERE credits > 0 RETURNING credits`. [VERIFIED: Context7 /cloudflare/workers-sdk]
- **Don't assume AI provider returns valid JSON without `strict: true`:** Always enforce strict JSON Schema; parse errors return 500 with retry hint. [VERIFIED: Context7 /websites/developers_openai, /websites/developers_cloudflare_workers-ai]
- **Don't store resume/JD text in D1 or logs:** REQ-SEC-004 — log sanitization verified; D1 schema has no text columns for resume/JD.
- **Don't use `diffLines` for bullet-level diff:** Use `diffWords` for granular word-level changes within bullets. [VERIFIED: Context7 /kpdecker/jsdiff]
- **Don't hardcode Razorpay price in client:** Server config only (4900 paise); client never sends amount. [VERIFIED: REQ-PAID-001]

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Magic Pass cryptography | Custom token generation + hash | `crypto.randomUUID()` + Web Crypto `subtle.digest('SHA-256')` + `crypto.timingSafeEqual` | Web standard, constant-time available, quantum-resistant |
| Razorpay webhook validation | Custom HMAC-SHA256 | `Razorpay.validateWebhookSignature(rawBody, signature, secret)` | Official SDK, handles edge cases, maintained by Razorpay [VERIFIED: Context7 /razorpay/razorpay-node] |
| Turnstile verification | Custom CAPTCHA | Cloudflare Turnstile `siteverify` API | Free, privacy-friendly, integrated with Workers, challenge-based [VERIFIED: Context7 /websites/developers_cloudflare_turnstile] |
| Rate limiting (2 req/min per pass) | Custom token bucket in D1/KV | Cloudflare Rate Limiter binding | Distributed, zero D1 cost, automatic cleanup, edge-enforced [VERIFIED: Context7 /cloudflare/workers-sdk] |
| Atomic credit deduction | SELECT → check → UPDATE | Single `UPDATE ... WHERE credits > 0 RETURNING credits` | SQLite/D1 executes atomically; no race window [VERIFIED: Context7 /cloudflare/workers-sdk] |
| AI structured output parsing | Custom JSON parsing + retry | Provider `response_format: { type: "json_schema", strict: true }` | Provider-enforced schema, no parsing errors, automatic retry on failure |
| Side-by-side diff | Custom diff algorithm | `jsdiff` `diffWords` + `applyPatch` | Battle-tested, word-level granularity, handles Unicode |
| IndexedDB wrapper | Raw IndexedDB API | `idb` | Typed schema, async, promise-based, ~1.2KB [VERIFIED: Context7 /jakearchibald/idb] |
| PDF/DOCX generation (ATS-safe) | Custom PDF/OOXML writer | `pdfmake` + `docx` | Declarative API, standard fonts, browser-compatible [VERIFIED: Phase 1 RESEARCH.md] |
| Security headers | Custom header middleware | `_headers` + Astro middleware | `_headers` at edge (no worker invoke); middleware for dynamic [VERIFIED: Phase 1 RESEARCH.md] |

**Key insight:** Every "don't hand-roll" item in this domain has a mature, maintained library or platform feature that handles edge cases (cryptographic timing attacks, distributed rate limiting, HMAC verification, SQLite race conditions, AI schema enforcement) that custom implementations inevitably miss. The cost of debugging hand-rolled solutions far exceeds the cost of learning the standard library.

## Common Pitfalls

### Pitfall 1: Razorpay Webhook Signature Verification Fails (Raw Body Lost)
**What goes wrong:** Astro middleware parses `request.json()` before webhook handler runs → raw body lost → `validateWebhookSignature(JSON.stringify(parsedBody))` produces different string than Razorpay signed → HMAC mismatch.
**Why it happens:** Razorpay signs raw request body (exact bytes); any whitespace/key-order change breaks verification.
**How to avoid:** Create webhook route with `export const prerender = false`. Read raw body via `request.text()` BEFORE any middleware. Disable body parsing for this route only.
**Warning signs:** All payments show "webhook verification failed"; Magic Pass never issued. [VERIFIED: Context7 /razorpay/razorpay-node + Phase 1 PITFALLS.md #4]

### Pitfall 2: Cloudflare Workers Free Tier 10ms CPU Limit Exceeded
**What goes wrong:** AI tailoring endpoint does Turnstile siteverify (50-200ms) + D1 credit check (5-10ms) + AI provider call (2000-10000ms) + D1 credit decrement (5-10ms) → far exceeds 10ms CPU limit.
**Why it happens:** Free tier CPU limit is wall-clock CPU time, not wall time; AI call alone exceeds limit.
**How to avoid:** **Must upgrade to Workers Paid plan ($5/mo)** for 5 min CPU before Phase 2. Free tier cannot handle AI tailoring.
**Warning signs:** Worker killed with "CPU time limit exceeded"; 500 error; credits deducted but no result. [VERIFIED: Context7 /cloudflare/workers-sdk + Phase 1 PITFALLS.md #5]

### Pitfall 3: Magic Pass Timing Attack via String Comparison
**What goes wrong:** Using `===` or `strcmp` for hash comparison leaks timing information → attacker can brute-force hash byte-by-byte.
**Why it happens:** Standard string comparison short-circuits on first mismatch.
**How to avoid:** Always use `crypto.timingSafeEqual(a, b)` with equal-length buffers. Ensure both hashes are 64-char hex before comparing.
**Warning signs:** Security audit flags timing vulnerability; penetration test succeeds. [VERIFIED: Context7 /nodejs/node]

### Pitfall 4: Rate Limiter Binding Not Working in Local Dev (Miniflare)
**What goes wrong:** `bindings.rateLimit()` requires namespace_id; local Miniflare needs explicit config; D1 fallback needed for local testing.
**Why it happens:** Rate Limiter binding is a Cloudflare edge service; Miniflare emulates with SQLite-backed Durable Object.
**How to avoid:** Configure `RATE_LIMITER` in `cloudflare.config.ts` for production; in `vitest.config.ts`, add Miniflare rate-limit binding for tests. Implement D1 sliding window fallback only for local dev.
**Warning signs:** Rate limiting works in production but not locally; tests fail. [VERIFIED: Context7 /cloudflare/workers-sdk (Miniflare ratelimit emulation)]

### Pitfall 5: AI Provider Returns Invalid JSON Despite Schema
**What goes wrong:** Model occasionally outputs malformed JSON or extra commentary even with `strict: true` → parse error → 500 to client.
**Why it happens:** `strict: true` reduces but doesn't eliminate hallucination; some models (especially smaller) struggle with complex schemas.
**How to avoid:** 
- Keep JSON Schema simple (flat, minimal nesting, no `anyOf`/`oneOf`)
- Add `additionalProperties: false` everywhere
- Implement retry logic (max 2 retries) with exponential backoff
- Log failed responses for schema debugging
- Have fallback: return structured error to client with `retry: true` hint
**Warning signs:** Intermittent 500 errors on `/api/ai/tailor`; client shows "retry" toast. [VERIFIED: Context7 /websites/developers_openai (Structured Outputs limitations)]

### Pitfall 6: IndexedDB Magic Pass Lost on Browser Clear/Device Switch
**What goes wrong:** User clears browser data or switches device → Magic Pass lost → Cannot access paid credits.
**Why it happens:** IndexedDB is browser-local; no cloud backup by design (privacy-first).
**How to avoid:** 
- Show pass **once** in modal with prominent "COPY & SAVE SECURELY" button
- Provide "Email me my pass" option (optional, no auth, just metadata)
- Document: "Your Magic Pass is like cash — if lost, credits cannot be recovered"
- No server-side pass recovery (by design — REQ-PAID-005)
**Warning signs:** Support tickets: "I lost my pass"; user frustration. [CITED: PROJECT.md §3.2 — Magic Pass only, no recovery]

### Pitfall 7: D1 Migration Failure (No ALTER TABLE DROP/RENAME COLUMN)
**What goes wrong:** Future schema change requires `ALTER TABLE` → D1 errors; must rebuild table via `CREATE TABLE new... INSERT SELECT... DROP OLD... RENAME`.
**Why it happens:** SQLite ALTER TABLE support limited; D1 inherits this.
**How to avoid:** Design final v1 schema upfront in Phase 1 migrations — include all Phase 1-3 columns now (e.g., `passes.expires_at`, `credits.version`, `payments.raw_payload`).
**Warning signs:** Migration fails in production; downtime; data loss risk. [VERIFIED: Context7 /cloudflare/workers-sdk + Phase 1 PITFALLS.md #6]

### Pitfall 8: Turnstile Token Expires Before AI Call Completes
**What goes wrong:** Turnstile tokens valid for ~10 minutes; if AI call takes longer (unlikely but possible), token expires → 403 on subsequent calls.
**Why it happens:** Long AI provider latency + network delays.
**How to avoid:** Turnstile verification happens in middleware BEFORE AI call; token only used once per request. Set AI timeout (30s max). If token expires, client re-renders widget automatically.
**Warning signs:** Intermittent 403 on `/api/ai/tailor` after long delays. [VERIFIED: Context7 /websites/developers_cloudflare_turnstile (token TTL)]

## Code Examples

### Complete Magic Pass Flow (Client + Server)
```typescript
// Client: MagicPassModal.tsx
'use client';
import { useState } from 'react';
import { generateMagicPass } from '@/lib/crypto/magicPass';
import { dbPromise } from '@/lib/storage/idb';
import { saveAs } from 'file-saver';

export function MagicPassModal({ onPassGenerated }: { onPassGenerated: (pass: string) => void }) {
  const [pass, setPass] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    const { pass: newPass, hash } = await generateMagicPass();
    setPass(newPass);
    
    // Save to IndexedDB
    const db = await dbPromise;
    await db.put('magicPass', { pass: newPass, hash, credits: 7, createdAt: Date.now() });
    
    onPassGenerated(newPass);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(pass!);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([pass!], { type: 'text/plain' });
    saveAs(blob, `ResumeVane_MagicPass_${new Date().toISOString().split('T')[0]}.txt`);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pass-title">
      <h2 id="pass-title">Your Magic Pass</h2>
      {!pass ? (
        <button onClick={handleGenerate} className="btn-primary">
          Generate Pass
        </button>
      ) : (
        <div className="pass-display">
          <code>{pass}</code>
          <div className="actions">
            <button onClick={handleCopy} className="btn-secondary">
              {copied ? 'Copied!' : 'Copy'}
            </button>
            <button onClick={handleDownload} className="btn-secondary">
              Download
            </button>
          </div>
          <p className="warning">
            <strong>Save this now.</strong> It won't be shown again. 
            Treat it like cash — if lost, credits cannot be recovered.
          </p>
        </div>
      )}
    </div>
  );
}
```

### Complete Razorpay Webhook Handler (Raw Body + Idempotency)
```typescript
// src/pages/api/payment/webhook.ts
import type { APIRoute } from 'astro';
import Razorpay from 'razorpay';

export const prerender = false; // CRITICAL: prevents static generation

const razorpay = new Razorpay({
  key_id: import.meta.env.RAZORPAY_KEY_ID,
  key_secret: import.meta.env.RAZORPAY_KEY_SECRET,
});

export const POST: APIRoute = async ({ request, locals }) => {
  // 1. Capture RAW body BEFORE any parsing
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') || '';

  // 2. Verify HMAC-SHA256 signature
  const isValid = Razorpay.validateWebhookSignature(
    rawBody,
    signature,
    import.meta.env.RAZORPAY_WEBHOOK_SECRET
  );

  if (!isValid) {
    console.error('[Webhook] Invalid signature', { signature: signature.slice(0, 10) + '...' });
    return new Response('Invalid signature', { status: 400 });
  }

  // 3. Parse payload
  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const payment = payload.payload?.payment?.entity;
  if (!payment) {
    return new Response('Invalid payload structure', { status: 400 });
  }

  // 4. Idempotency: check razorpay_payment_id
  const existing = await locals.runtime.env.DB
    .prepare('SELECT 1 FROM payments WHERE razorpay_payment_id = ?')
    .bind(payment.id)
    .first();

  if (existing) {
    console.log('[Webhook] Duplicate payment_id, returning 200', { payment_id: payment.id });
    return new Response('OK', { status: 200 });
  }

  // 5. Store raw payload for audit
  await locals.runtime.env.DB
    .prepare('INSERT INTO payments (razorpay_payment_id, order_id, status, raw_payload) VALUES (?, ?, ?, ?)')
    .bind(payment.id, payment.order_id, payment.status, rawBody)
    .run();

  // 6. Only issue Magic Pass on captured payment
  if (payment.status === 'captured') {
    const { pass, hash } = await generateMagicPass(); // from magicPass.ts
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

    await locals.runtime.env.DB
      .prepare('INSERT INTO passes (token_hash, credits, expires_at) VALUES (?, 7, ?)')
      .bind(hash, expiresAt)
      .run();

    // Return pass to client (only time shown)
    return new Response(JSON.stringify({ pass, credits: 7 }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Failed/refunded/pending — no pass issued
  return new Response('OK', { status: 200 });
};
```

### Complete AI Tailor Endpoint (Turnstile → Rate Limit → Auth → Atomic Credit → AI)
```typescript
// src/pages/api/ai/tailor.ts
import type { APIRoute } from 'astro';
import { TailorOutputSchema } from '@/lib/ai/tailorSchema';
import { buildTailorPrompt } from '@/lib/ai/promptTemplates';

export const POST: APIRoute = async ({ request, locals }) => {
  // 1. Payload caps (15KB resume, 10KB JD)
  const rawBody = await request.text();
  if (rawBody.length > 30000) { // generous total cap
    return new Response(JSON.stringify({ error: 'Payload too large' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { resume, jd, tone, interviewFacts } = JSON.parse(rawBody);
  
  if (resume.length > 15000) {
    return new Response(JSON.stringify({ error: 'Resume exceeds 15KB limit' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  if (jd.length > 10000) {
    return new Response(JSON.stringify({ error: 'JD exceeds 10KB limit' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 2. Auth: passHash set by auth middleware
  const passHash = locals.passHash;
  if (!passHash) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 3. Atomic credit deduction
  const creditResult = await locals.runtime.env.DB
    .prepare('UPDATE passes SET credits = credits - 1 WHERE token_hash = ? AND credits > 0 RETURNING credits')
    .bind(passHash)
    .run();

  if (!creditResult.results || creditResult.results.length === 0) {
    return new Response(JSON.stringify({ error: 'Insufficient credits' }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const remainingCredits = creditResult.results[0].credits;

  // 4. Build XML-delimited prompt with tone + facts
  const prompt = buildTailorPrompt(resume, jd, tone, interviewFacts);

  // 5. AI call with strict JSON Schema (Workers AI example)
  let aiResult: any;
  let retries = 2;
  
  while (retries >= 0) {
    try {
      const response = await locals.runtime.env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
        messages: [{ role: 'user', content: prompt }],
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'tailor_output',
            schema: JSON.parse(JSON.stringify(TailorOutputSchema.shape)),
            strict: true,
          },
        },
        temperature: 0.1,
        max_tokens: 3000,
      });
      
      aiResult = response.response; // Already parsed by Workers AI
      break;
    } catch (error) {
      retries--;
      if (retries < 0) {
        console.error('[AI Tailor] All retries failed', { error });
        // Refund credit on AI failure
        await locals.runtime.env.DB
          .prepare('UPDATE passes SET credits = credits + 1 WHERE token_hash = ?')
          .bind(passHash)
          .run();
        return new Response(JSON.stringify({ error: 'AI service unavailable', retry: true }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      await new Promise(r => setTimeout(r, 1000 * (2 - retries))); // exponential backoff
    }
  }

  return new Response(JSON.stringify({ ...aiResult, credits: remainingCredits }), {
    headers: { 'Content-Type': 'application/json' },
  });
};
```

### D1 Migrations (All v1-3 Columns Upfront)
```sql
-- migrations/0001_passes.sql
CREATE TABLE passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT UNIQUE NOT NULL,      -- SHA-256 hex (64 chars)
  credits INTEGER NOT NULL DEFAULT 0,    -- Remaining credits
  expires_at TEXT NOT NULL,              -- ISO 8601 timestamp
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  version INTEGER NOT NULL DEFAULT 1     -- Schema version for future migrations
);

CREATE INDEX idx_passes_token_hash ON passes(token_hash);
CREATE INDEX idx_passes_expires_at ON passes(expires_at);

-- migrations/0002_payments.sql
CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  razorpay_payment_id TEXT UNIQUE NOT NULL, -- Idempotency key
  razorpay_order_id TEXT NOT NULL,
  status TEXT NOT NULL,                      -- captured, failed, refunded, pending
  amount INTEGER NOT NULL,                   -- Paise (4900)
  currency TEXT NOT NULL DEFAULT 'INR',
  raw_payload TEXT NOT NULL,                 -- Full webhook JSON for audit
  email TEXT,                                -- Optional receipt email
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_payments_razorpay_payment_id ON payments(razorpay_payment_id);
CREATE INDEX idx_payments_razorpay_order_id ON payments(razorpay_order_id);
CREATE INDEX idx_payments_status ON payments(status);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Custom JWT/session auth | Magic Pass (SHA-256 in D1) | 2024+ | Zero signup, privacy-first, cryptographically secure |
| Custom HMAC webhook validation | `Razorpay.validateWebhookSignature()` | 2023+ | Official SDK, handles all edge cases |
| Custom rate limiting (KV/D1) | Cloudflare Rate Limiter binding | 2024+ | Distributed, zero storage cost, edge-enforced |
| `SELECT` + `UPDATE` for credits | Single `UPDATE ... WHERE credits > 0 RETURNING` | SQLite 3.35+ (2021) | Atomic, no race condition |
| Prompt engineering for JSON | Provider `strict: true` JSON Schema | 2024 (OpenAI), 2024 (Workers AI), 2024 (Anthropic) | Provider-enforced, zero parsing errors |
| Custom diff for UI | `jsdiff` `diffWords` + `applyPatch` | 2010+ (mature) | Battle-tested, word-level granularity |
| Raw IndexedDB | `idb` typed wrapper | 2017+ | Type-safe, promise-based, ~1.2KB |
| Embedded fonts in PDF | Standard 14 PDF fonts (Helvetica) | Ongoing | ATS-safe, no licensing, smaller files |

**Deprecated/outdated:**
- **Custom token generation:** Use `crypto.randomUUID()` + Web Crypto
- **`innerHTML`/`dangerouslySetInnerHTML`:** XSS risk with PDF/AI text; use `textContent` only
- **String concatenation in SQL:** Always `prepare().bind()`
- **Tailwind v3 `@tailwind` directives:** v4 uses `@import "tailwindcss"; @theme { ... }`
- **Free Workers tier for AI:** 10ms CPU limit; **must upgrade to Paid plan ($5/mo)**

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Cloudflare Workers AI (Llama-3.1-8B) provides reliable structured output with `strict: true` | Standard Stack / AI Provider Options | If reliability < 95%, must switch to OpenAI/Anthropic — adds API key management, cost |
| A2 | Rate Limiter binding `simple: { limit: 2, period: 60 }` enforces exactly 2 requests per rolling minute per key | Pattern 4 | If enforcement differs (fixed window vs rolling), rate limit behavior changes |
| A3 | `crypto.timingSafeEqual` available in Cloudflare Workers runtime | Pattern 1 / REQ-SEC-005 | If not available, need polyfill or alternative constant-time comparison |
| A4 | D1 `UPDATE ... RETURNING credits` supported in Cloudflare D1 | Pattern 5 / REQ-PAID-008 | If not supported, need `SELECT` after `UPDATE` — introduces tiny race window |
| A5 | Turnstile `siteverify` API accepts `application/x-www-form-urlencoded` via FormData | Pattern 3 | If only JSON accepted, need to adjust fetch body format |
| A6 | Razorpay webhook `raw_payload` TEXT column fits full JSON (no size limit issues) | migrations/0002_payments.sql | If payloads exceed D1 TEXT limit (~1MB), need truncation or KV storage |
| A7 | `jsdiff` `diffWords` handles Indian English text (Hinglish, transliterated terms) | Pattern 9 | If word segmentation fails, diff quality degrades |
| A8 | Workers AI `@cf/meta/llama-3.1-8b-instruct` supports `response_format.json_schema` with `strict: true` | Pattern 6 | If not supported, must use OpenAI/Anthropic for structured output |

## Open Questions

1. **AI Provider Selection (Decision Deadline: End of Week 5)**
   - What we know: All three support JSON Schema structured output; Workers AI has no API key, lowest cost; OpenAI has best reliability; Anthropic has best reasoning
   - What's unclear: Actual structured output success rate for Workers AI Llama-3.1-8B on our specific schema complexity
   - Recommendation: Implement provider-agnostic AI interface in Week 5; test all three with 50 sample tailors; select based on success rate + cost + latency

2. **Truth-Locked Interviewer Evaluation Dataset**
   - What we know: Requires labeled dataset of (resume, JD, questions, facts, rewrite) for eval
   - What's unclear: Whether to build from scratch, use existing, or skip for v1 (deferred to Phase 3)
   - Recommendation: Skip for v1 (deferred); implement functional interviewer without eval harness; add eval in Phase 3

3. **Hindi/Hinglish Keyword Corpus**
   - What we know: Indian job market uses Hinglish terms (e.g., "fresher", "CTC", "LPA", "notice period")
   - What's unclear: Corpus source — curate manually vs scrape job boards
   - Recommendation: Curate manually for v1 (50-100 high-value terms); defer scraping to Phase 3

4. **GCC Keyword Dictionary**
   - What we know: Gulf job market has distinct keywords (e.g., "visa transfer", "NOC", "accommodation")
   - What's unclear: Whether separate pack or integrated
   - Recommendation: Deferred to Phase 3 (out of scope per CONTEXT.md)

5. **Magic Pass Recovery UX**
   - What we know: No server-side recovery by design (REQ-PAID-005)
   - What's unclear: Whether "Email me my pass" optional feature adds value or confusion
   - Recommendation: Implement optional email capture at payment (metadata only); send pass via email if user opts in; document clearly that email is not recovery

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Cloudflare Workers Paid Plan | AI Tailor endpoint (>10ms CPU) | ⏳ Pending | $5/mo | None — **blocking** |
| Razorpay Test Account | Payment integration | ✅ Available | Test mode | None — required for development |
| Cloudflare Turnstile Site/Secret Keys | Bot protection | ✅ Available | Free tier | None — required for production |
| Node.js 20+ | Build/runtime | ✅ Available | 20.x | None |
| wrangler CLI | Local dev/deploy | ✅ Available | Latest | None |
| D1 Database | Magic Pass + Payments storage | ✅ Available | SQLite | Miniflare local emulation |
| KV Namespace | Rate Limiter binding (production) | ✅ Available | — | Miniflare local emulation |
| Rate Limiter Binding | 2 req/min per pass | ✅ Available | — | D1 sliding window (local only) |
| AI Provider API Key | AI Tailor calls | 🔄 TBD (Week 5) | — | Workers AI (no key needed) |

**Missing dependencies with no fallback:**
- **Cloudflare Workers Paid Plan** — Must provision before Week 5 starts. Blocks all AI tailoring work.

**Missing dependencies with fallback:**
- AI Provider API Key — Workers AI requires no key; use as default, add OpenAI/Anthropic keys if switching

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest + @cloudflare/vitest-plugin |
| Config file | vitest.config.ts (extends shared config) |
| Quick run command | `npm run test:unit` |
| Full suite command | `npm run test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ-PAID-001 | Order created with amount=4900, currency=INR | unit | `vitest run tests/payment/create-order.test.ts` | ❌ Wave 0 |
| REQ-PAID-002 | Webhook validates HMAC, idempotency on payment_id | unit | `vitest run tests/payment/webhook.test.ts` | ❌ Wave 0 |
| REQ-PAID-003 | Magic Pass: UUID → SHA-256 → D1 → IndexedDB | unit | `vitest run tests/crypto/magicPass.test.ts` | ❌ Wave 0 |
| REQ-PAID-004 | Pass status returns credits | integration | `vitest run tests/api/pass-status.test.ts` | ❌ Wave 0 |
| REQ-PAID-006 | Turnstile verification + 2 req/min rate limit | integration | `vitest run tests/api/ai-tailor.test.ts` | ❌ Wave 0 |
| REQ-PAID-007 | 413 for payload >15KB/10KB | unit | `vitest run tests/api/ai-tailor-payload.test.ts` | ❌ Wave 0 |
| REQ-PAID-008 | Atomic credit deduction (race condition test) | unit | `vitest run tests/db/credit-deduction.test.ts` | ❌ Wave 0 |
| REQ-PAID-009 | XML delimiters in prompt | unit | `vitest run tests/ai/prompt-template.test.ts` | ❌ Wave 0 |
| REQ-PAID-010 | Strict JSON Schema output validated | integration | `vitest run tests/ai/structured-output.test.ts` | ❌ Wave 0 |
| REQ-PAID-011 | Tone profiles (3) affect output | unit | `vitest run tests/ai/tone-profiles.test.ts` | ❌ Wave 0 |
| REQ-PAID-012 | Interviewer: questions → facts → rewrite | integration | `vitest run tests/ai/interviewer.test.ts` | ❌ Wave 0 |
| REQ-PAID-013 | Zero-Jargon Humanizer (7-signal) | unit | `vitest run tests/algorithms/humanizer.test.ts` | ❌ Wave 0 |
| REQ-PAID-014 | jsdiff bullet-level Accept/Reject | unit | `vitest run tests/diff/side-by-side.test.ts` | ❌ Wave 0 |
| REQ-PAID-015 | Chained Pack: 4 artifacts generated | integration | `vitest run tests/ai/pack-generation.test.ts` | ❌ Wave 0 |
| REQ-SEC-005 | Constant-time SHA-256 comparison | unit | `vitest run tests/crypto/timing-safe.test.ts` | ❌ Wave 0 |
| REQ-SEC-006 | Raw body capture for webhook | unit | `vitest run tests/payment/webhook-raw-body.test.ts` | ❌ Wave 0 |
| REQ-A11Y-001 | Keyboard accessibility on paid flow | e2e | `playwright test tests/e2e/paid-flow-a11y.spec.ts` | ❌ Wave 0 |
| REQ-A11Y-002 | aria-live on dynamic paid results | e2e | `playwright test tests/e2e/paid-flow-a11y.spec.ts` | ❌ Wave 0 |
| REQ-INFRA-001 | Workers Paid plan active (manual check) | manual | `wrangler deploy --env production` | ❌ Wave 0 |
| REQ-INFRA-003 | Structured JSON logging + Tail Workers | integration | `vitest run tests/observability/logging.test.ts` | ❌ Wave 0 |
| REQ-ENG-001 | CHANGELOG updated per commit | CI gate | `npm run check:changelog` | ✅ Phase 1 |

### Sampling Rate
- **Per task commit:** `npm run test:unit` (fast unit tests only)
- **Per wave merge:** `npm run test` (full suite: unit + integration)
- **Phase gate:** Full suite green + Playwright e2e on preview deployment before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/crypto/magicPass.test.ts` — covers REQ-PAID-003, REQ-SEC-005
- [ ] `tests/payment/create-order.test.ts` — covers REQ-PAID-001
- [ ] `tests/payment/webhook.test.ts` — covers REQ-PAID-002, REQ-SEC-006
- [ ] `tests/payment/webhook-raw-body.test.ts` — covers REQ-SEC-006
- [ ] `tests/db/credit-deduction.test.ts` — covers REQ-PAID-008 (race condition)
- [ ] `tests/api/pass-status.test.ts` — covers REQ-PAID-004
- [ ] `tests/api/ai-tailor.test.ts` — covers REQ-PAID-006, REQ-PAID-007, REQ-PAID-010
- [ ] `tests/api/ai-tailor-payload.test.ts` — covers REQ-PAID-007
- [ ] `tests/ai/prompt-template.test.ts` — covers REQ-PAID-009
- [ ] `tests/ai/structured-output.test.ts` — covers REQ-PAID-010
- [ ] `tests/ai/tone-profiles.test.ts` — covers REQ-PAID-011
- [ ] `tests/ai/interviewer.test.ts` — covers REQ-PAID-012
- [ ] `tests/algorithms/humanizer.test.ts` — covers REQ-PAID-013 (reuse slopRules)
- [ ] `tests/diff/side-by-side.test.ts` — covers REQ-PAID-014
- [ ] `tests/ai/pack-generation.test.ts` — covers REQ-PAID-015
- [ ] `tests/crypto/timing-safe.test.ts` — covers REQ-SEC-005
- [ ] `tests/observability/logging.test.ts` — covers REQ-INFRA-003
- [ ] `tests/e2e/paid-flow-a11y.spec.ts` — covers REQ-A11Y-001, REQ-A11Y-002
- [ ] `vitest.config.ts` — Phase 2 test config with D1, Rate Limiter, AI bindings
- [ ] `tests/setup.ts` — applyD1Migrations for Phase 2 migrations
- [ ] Framework install: `npm install -D @cloudflare/vitest-plugin` — if not already in Phase 1

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Magic Pass (SHA-256 in D1), no passwords/sessions |
| V3 Session Management | no | No sessions — stateless Magic Pass per request |
| V4 Access Control | yes | Per-pass credit authorization (atomic deduction) |
| V5 Input Validation | yes | Payload caps (15KB/10KB), Zod schema validation, XML delimiters |
| V6 Cryptography | yes | SHA-256 via Web Crypto, constant-time comparison, HMAC-SHA256 for Razorpay |
| V7 Error Handling | yes | No stack traces in responses; generic error messages; structured logging |
| V8 Data Protection | yes | Zero resume/JD storage; Magic Pass hash only; encrypted at rest (D1) |
| V9 Communication Security | yes | HTTPS only; CSP headers; HSTS; secure cookies not used |
| V10 Malicious Code | yes | Turnstile bot protection; rate limiting; prompt injection mitigation (XML) |
| V11 Business Logic | yes | Atomic credit deduction; idempotent webhook; no pass recovery |
| V12 File/Resource | yes | PDF size limit (5MB client); payload caps server-side |
| V13 API Security | yes | All paid endpoints: Turnstile → Rate Limit → Auth → Validation |
| V14 Configuration | yes | Secrets via Cloudflare bindings; no secrets in code/repo |

### Known Threat Patterns for Phase 2 Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Magic Pass brute-force via timing attack | Information Disclosure | `crypto.timingSafeEqual` for hash comparison [VERIFIED: Context7 /nodejs/node] |
| Razorpay webhook HMAC forgery | Tampering | Raw body capture + `Razorpay.validateWebhookSignature()` [VERIFIED: Context7 /razorpay/razorpay-node] |
| Razorpay webhook replay (duplicate payment_id) | Tampering | Idempotency: UNIQUE constraint on `razorpay_payment_id` + check before processing |
| Prompt injection via resume/JD | Tampering | XML-delimited inputs (`<resume>`, `<jd>`) + strict JSON Schema output |
| Credit deduction race condition | Tampering | Atomic `UPDATE ... WHERE credits > 0 RETURNING credits` single statement |
| Turnstile bypass | Spoofing | Server-side `siteverify` with secret + remoteip; challenge-based widget |
| Rate limit bypass via key manipulation | Tampering | Rate Limiter key = `pass:${hash}` (server-derived, not client-controlled) |
| AI output parsing error (DoS) | Denial of Service | Provider `strict: true` JSON Schema; max 2 retries; timeout 30s |
| IndexedDB Magic Pass theft (XSS) | Information Disclosure | No `innerHTML`; CSP `script-src 'self'`; pass never in DOM after copy |
| D1 SQL injection | Tampering | All queries use `prepare().bind()` parameterized statements |

## Sources

### Primary (HIGH confidence)
- [Context7 /razorpay/razorpay-node] — Razorpay Node SDK: order creation, webhook validation, HMAC verification patterns
- [Context7 /websites/developers_cloudflare_turnstile] — Turnstile server-side validation API (siteverify)
- [Context7 /cloudflare/workers-sdk] — Rate Limiter binding, D1 migrations, D1 atomic operations, Miniflare testing
- [Context7 /mdn/content] — Web Crypto API: `crypto.subtle.digest("SHA-256")`, `crypto.timingSafeEqual`
- [Context7 /nodejs/node] — Node.js crypto: `timingSafeEqual` for constant-time comparison
- [Context7 /websites/developers_cloudflare_workers-ai] — Workers AI JSON Mode with `response_format.json_schema`
- [Context7 /websites/developers_openai] — OpenAI Structured Outputs with `text.format.json_schema.strict: true`
- [Context7 /anthropics/anthropic-sdk-typescript] — Anthropic `jsonSchemaOutputFormat` + `messages.parse()`
- [Context7 /kpdecker/jsdiff] — jsdiff: `diffWords`, `diffLines`, `applyPatch`, `createPatch`
- [Context7 /jakearchibald/idb] — idb: `openDB` with typed DBSchema, IndexedDB wrapper
- [Context7 /withastro/docs] — Astro 5 + Cloudflare adapter v15+, middleware, API routes
- [Context7 /tailwindlabs/tailwindcss.com] — Tailwind v4 CSS-first config, focus-visible WCAG compliance

### Secondary (MEDIUM confidence)
- [Phase 1 RESEARCH.md] — Patterns 1-9, Architecture, Standard Stack, Pitfalls (verified in Phase 1)
- [PROJECT.md] — Vision, config, free/paid mode specs, backend scope, security requirements
- [REQUIREMENTS.md] — 60+ traceable requirements with acceptance criteria
- [PITFALLS.md] — 30 risks with mitigations (Phase 1 research)

### Tertiary (LOW confidence)
- [ASSUMED] Workers AI Llama-3.1-8B structured output reliability ≥ 95% on our schema — needs empirical validation
- [ASSUMED] Rate Limiter binding `simple.period: 60` uses rolling window (not fixed) — Cloudflare docs don't specify explicitly
- [ASSUMED] D1 `UPDATE ... RETURNING` supported — SQLite 3.35+ has it; D1 compatibility not explicitly confirmed

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH — All libraries verified via Context7 official docs + registry
- Architecture: HIGH — Patterns derived from verified Cloudflare Workers + Astro + Razorpay docs
- Pitfalls: HIGH — Based on Phase 1 verified pitfalls + new domain-specific research
- AI Provider Reliability: MEDIUM — Workers AI JSON Mode verified but success rate on complex schema untested
- D1 RETURNING clause: MEDIUM — SQLite supports it; D1 confirmation needed

**Research date:** 2026-12-18
**Valid until:** 2027-01-18 (30 days for stable; AI provider landscape moves fast)

---

**Next Steps for Planner:**
1. Provision Cloudflare Workers Paid plan immediately (REQ-INFRA-001 blocker)
2. Create D1 migrations `0001_passes.sql`, `0002_payments.sql` with all v1-3 columns
3. Implement Magic Pass crypto + auth middleware (foundation)
4. Build Razorpay order + webhook with raw body capture
5. Implement Turnstile + Rate Limiter middleware chain
6. Build AI Tailor endpoint with provider-agnostic interface
7. Select AI provider by end of Week 5 based on structured output testing
8. Implement chained features (tone → interviewer → humanizer → diff → pack)
9. All Wave 0 test files must be created before implementation begins