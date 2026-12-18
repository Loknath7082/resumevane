# Architecture Patterns

**Domain:** ResumeVane — AI-powered resume auditing & optimization
**Researched:** 2026-12-18

---

## Executive Summary

- **Astro 5 + Cloudflare Workers** via `@astrojs/cloudflare` adapter (v15+) with `cloudflare.config.ts` for bindings, entrypoint `@astrojs/cloudflare/entrypoints/server`, assets served from `./dist` via `ASSETS` binding
- **Client-server boundary**: Browser runs PDF.js text extraction, audit rendering, Magic Pass crypto, export (PDF/HTML); Workers handle AI calls, payments, pass validation, rate limiting, credit deduction
- **Magic Pass**: Browser generates Ed25519 keypair via Web Crypto API → SHA-256 hash stored in D1 → pass token in `localStorage` → `Authorization: Bearer <token>` header validated server-side
- **Atomic credit deduction**: Single D1 `UPDATE credits SET balance = balance - 1 WHERE pass_hash = ? AND balance > 0` — SQLite transaction guarantees atomicity, race-condition free
- **Prompt injection defense**: XML-delimited inputs (`<resume>...</resume><jd>...</jd>`), strict JSON Schema output via `response_format: { type: "json_schema", schema: {...} }`
- **Rate limiting**: 2 req/min per pass via Cloudflare Workers built-in `RATE_LIMITER` binding (token bucket, distributed), fallback to D1 sliding window if binding unavailable
- **Security headers**: `_headers` file for static assets (CSP, HSTS, X-Frame-Options, etc.) + middleware for dynamic responses; `attachCustomHeaders` applies rules in order
- **Razorpay webhook idempotency**: UNIQUE constraint on `razorpay_payment_id`, status enum (`pending|captured|failed|refunded`), signature verified via HMAC-SHA256
- **Privacy-first**: Zero resume/JD persistence — ephemeral in-memory processing only, no logging of PII, `cache-control: no-store` on audit responses
- **Observability**: Structured JSON logs via `console.log(JSON.stringify({level, event, pass_hash, latency_ms, ...}))`, Cloudflare Workers tail workers for log shipping, error boundaries in Astro islands

---

## System Diagram Description

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BROWSER (Client)                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ PDF.js       │  │ Magic Pass   │  │ Audit UI     │  │ Export       │   │
│  │ Text Extract │  │ Crypto       │  │ (React/Svelte)│  │ (PDF/HTML)   │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │           │
│         └─────────────────┼─────────────────┼─────────────────┘           │
│                           ▼                 ▼                             │
│                    ┌─────────────────────────────────┐                    │
│                    │  localStorage: pass_token       │                    │
│                    │  Authorization: Bearer <token>  │                    │
│                    └─────────────────┬───────────────┘                    │
└──────────────────────────────────────┼────────────────────────────────────┘
                                       │ HTTPS (fetch)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE WORKERS (Edge)                           │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Astro SSR Entry (@astrojs/cloudflare/entrypoints/server)           │   │
│  │  ├─ Static Assets → ASSETS binding (./dist)                         │   │
│  │  ├─ Middleware Chain: Security Headers → Rate Limit → Auth          │   │
│  │  └─ API Routes: /api/audit, /api/pass/validate, /api/payments/*    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│         │                    │                    │                        │
│         ▼                    ▼                    ▼                        │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐                  │
│  │ D1 Database  │   │ KV Namespace │   │ AI Gateway   │                  │
│  │ (SQLite)     │   │ (Rate Limit, │   │ (OpenAI/     │                  │
│  │ • passes     │   │  Sessions)   │   │  Anthropic)  │                  │
│  │ • credits    │   │              │   │              │                  │
│  │ • payments   │   │              │   │              │                  │
│  └──────────────┘   └──────────────┘   └──────────────┘                  │
│         │                    │                    │                        │
│         └────────────────────┼────────────────────┘                        │
│                              ▼                                             │
│                    ┌──────────────────┐                                   │
│                    │ Razorpay Webhook │                                   │
│                    │ /api/payments/   │                                   │
│                    │ webhook          │                                   │
│                    └──────────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Data Flow Diagrams

### Free Mode (Magic Pass Only)

```
User                                         Cloudflare Worker
 │                                                │
 ├─ 1. Load page (static HTML from ASSETS) ────►│
 │                                                │
 ├─ 2. Upload PDF → PDF.js extracts text ◄──────│ (client-only)
 │                                                │
 ├─ 3. Click "Audit" ──────────────────────────►│
 │    POST /api/audit                              │
 │    Body: { resume_text, jd_text }              │
 │    Header: Authorization: Bearer <pass_token>  │
 │                                                │
 │         ┌─ Rate Limit Check (2/min per pass)   │
 │         │  └─ RATE_LIMITER.limit({key: pass})  │
 │         │                                      │
 │         ├─ Pass Validation                     │
 │         │  └─ SELECT * FROM passes             │
 │         │     WHERE pass_hash = SHA256(token)  │
 │         │     AND expires_at > NOW()           │
 │         │                                      │
 │         ├─ Atomic Credit Deduction             │
 │         │  └─ UPDATE credits                   │
 │         │     SET balance = balance - 1        │
 │         │     WHERE pass_hash = ? AND balance > 0
 │         │     (fails if 0 credits — race safe)  │
 │         │                                      │
 │         ├─ AI Call (OpenAI/Anthropic)          │
 │         │  └─ Prompt: XML-delimited inputs     │
 │         │     <resume>...</resume>             │
 │         │     <jd>...</jd>                     │
 │         │     JSON Schema output               │
 │         │                                      │
 │         └─ Return Audit Result (no storage) ───►│
 │                                                │
 └─ 4. Render Audit UI (island) ◄─────────────────│
      No resume/JD persisted anywhere
```

### Paid Mode (Razorpay Purchase → Magic Pass)

```
User                    Worker                    Razorpay                   D1
 │                      │                          │                          │
 ├─ 1. Select plan ───►│                          │                          │
 │                      │                          │                          │
 ├─ 2. Create Order ◄──│                          │                          │
 │    POST /api/payments/order                      │                          │
 │                      ├─ POST /orders ─────────►│                          │
 │                      │◄─ { order_id, amount }──┤                          │
 │                      │                          │                          │
 ├─ 3. Checkout UI ◄────│                          │                          │
 │    (Razorpay JS)     │                          │                          │
 │                      │                          │                          │
 ├─ 4. Payment ────────►│                          │                          │
 │                      │                          │                          │
 ├─ 5. Webhook ─────────────────────────────────►│                          │
 │    POST /api/payments/webhook                   │                          │
 │    Header: X-Razorpay-Signature                 │                          │
 │    Body: { payload: { payment: { entity: { id,  │                          │
 │              status: "captured", ... } } }      │                          │
 │                      │                          │                          │
 │         ┌─ Verify Signature (HMAC-SHA256)       │                          │
 │         │  Razorpay.validateWebhookSignature()  │                          │
 │         │                                      │                          │
 │         ├─ Idempotency Check                    │                          │
 │         │  INSERT INTO payments                 │                          │
 │         │  (razorpay_payment_id, status, ...)  │                          │
 │         │  ON CONFLICT DO NOTHING               │                          │
 │         │  (UNIQUE constraint on payment_id)    │                          │
 │         │                                      │                          │
 │         ├─ If captured: Create Pass             │                          │
 │         │  ├─ Generate Ed25519 keypair          │                          │
 │         │  ├─ pass_hash = SHA256(public_key)    │                          │
 │         │  ├─ INSERT INTO passes                │                          │
 │         │  │  (pass_hash, credits, expires_at)  │                          │
 │         │  │  (credits = plan_credits)          │                          │
 │         │  └─ Return pass_token to user        │                          │
 │         │                                      │                          │
 │         └─ 200 OK ────────────────────────────►│                          │
 │                      │                          │                          │
 └─ 6. Poll / Redirect ◄──│                          │                          │
      Receives pass_token, stores in localStorage
```

### Payment Flow Detail

```
Sequence:
1. User clicks "Buy Credits" → Worker creates Razorpay Order (server-side)
2. Worker returns order_id → Client loads Razorpay Checkout JS
3. User completes payment on Razorpay modal
4. Razorpay calls webhook URL (configured in dashboard)
5. Worker verifies HMAC signature → rejects invalid
6. Worker checks UNIQUE(razorpay_payment_id) → deduplicates retries
7. On "captured": INSERT pass + credits atomically (D1 batch)
8. Worker returns pass_token (public key) → Client stores in localStorage
9. Subsequent audits use pass_token for auth
```

---

## Critical Security Patterns

### 1. Magic Pass Cryptographic Flow

```typescript
// Client: Generate Ed25519 keypair (Web Crypto API)
const keyPair = await crypto.subtle.generateKey(
  { name: "Ed25519" },
  true, // extractable
  ["sign", "verify"]
);

const publicKeyRaw = await crypto.subtle.exportKey("raw", keyPair.publicKey);
const passToken = btoa(String.fromCharCode(...new Uint8Array(publicKeyRaw)));

// Store private key in localStorage (non-extractable in production)
localStorage.setItem("magic_pass_private", 
  btoa(String.fromCharCode(...new Uint8Array(
    await crypto.subtle.exportKey("pkcs8", keyPair.privateKey)
  )))
);

// Pass token sent as: Authorization: Bearer <passToken>

// Server: Validate
const passHash = await sha256(passToken); // Web Crypto subtle.digest
const pass = await db.prepare(
  "SELECT * FROM passes WHERE pass_hash = ? AND expires_at > datetime('now')"
).bind(passHash).first();

if (!pass) return 401;
```

**Why Ed25519**: Fast verification, small keys (32 bytes), no padding oracle attacks, built into Web Crypto API.

**SHA-256 hash storage**: Never store raw token — only hash. Token itself is the public key (non-secret).

### 2. Atomic Credit Deduction (Race-Condition Free)

```sql
-- Single statement, atomic in SQLite/D1
UPDATE credits 
SET balance = balance - 1, 
    last_used_at = datetime('now'),
    version = version + 1
WHERE pass_hash = ? 
  AND balance > 0
  AND version = ?;  -- optimistic lock optional
```

**Why this works**: D1 executes each batch in a single SQLite storage transaction. The `WHERE balance > 0` check and decrement happen atomically — no window for race conditions. If balance is 0, 0 rows affected → treat as "insufficient credits".

### 3. Prompt Injection Mitigation

```typescript
const prompt = `
<system>
You are a precise resume auditor. Output ONLY valid JSON matching the schema.
</system>

<resume>
${resumeText}
</resume>

<job_description>
${jdText}
</job_description>

<instructions>
Analyze and return structured audit per schema.
</instructions>
`;

const response = await ai.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [{ role: "user", content: prompt }],
  response_format: {
    type: "json_schema",
    json_schema: {
      name: "audit_result",
      schema: AuditSchema, // strict Zod/JSON Schema
      strict: true
    }
  },
  temperature: 0.1
});
```

**Defense layers**:
- XML delimiters prevent injection via resume/JD content
- `strict: true` enforces schema — model cannot output extra fields
- Low temperature reduces hallucination
- No conversation history — single-shot, stateless

### 4. Rate Limiting (2 req/min per Pass)

```typescript
// Option A: Cloudflare Built-in Rate Limiter Binding (recommended)
const { success } = await env.RATE_LIMITER.limit({ 
  key: `pass:${passHash}` 
});
if (!success) return new Response("Rate limited", { status: 429 });

// Option B: D1 Sliding Window (fallback)
const now = Date.now();
const windowStart = now - 60_000;

await db.batch([
  db.prepare(`DELETE FROM rate_limit WHERE pass_hash = ? AND timestamp < ?`)
    .bind(passHash, windowStart),
  db.prepare(`INSERT INTO rate_limit (pass_hash, timestamp) VALUES (?, ?)`)
    .bind(passHash, now),
  db.prepare(`SELECT COUNT(*) as cnt FROM rate_limit WHERE pass_hash = ?`)
    .bind(passHash)
]);

const { cnt } = await db.prepare(
  "SELECT COUNT(*) as cnt FROM rate_limit WHERE pass_hash = ?"
).bind(passHash).first();

if (cnt > 2) return new Response("Rate limited", { status: 429 });
```

**Tradeoffs**: Built-in binding = distributed, zero-D1-cost, automatic cleanup. D1 fallback = works in local dev, explicit control, costs D1 reads/writes.

### 5. Security Headers Implementation

**Static assets (`_headers` file in `public/`):**
```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.resumecraft.ai; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
```

**Dynamic responses (middleware):**
```typescript
export async function onRequest(context) {
  const response = await context.next();
  
  // Apply to all API responses
  response.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Cache-Control", "no-store, private");
  
  return response;
}
```

**Why both**: `_headers` handles static assets at edge (no worker invocation). Middleware handles dynamic API responses.

### 6. Razorpay Webhook Idempotency

```typescript
// D1 Schema
CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  razorpay_payment_id TEXT UNIQUE NOT NULL,  -- UNIQUE = idempotency key
  razorpay_order_id TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  credits INTEGER NOT NULL,
  amount INTEGER NOT NULL,  -- paise
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL CHECK (status IN ('pending','captured','failed','refunded')),
  raw_payload TEXT,  -- for debugging
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_payments_pass_hash ON payments(pass_hash);

// Webhook Handler
export async function onRequestPost(context) {
  const signature = context.request.headers.get("X-Razorpay-Signature");
  const body = await context.request.text();
  
  // 1. Verify signature
  const valid = Razorpay.validateWebhookSignature(body, signature, env.RAZORPAY_WEBHOOK_SECRET);
  if (!valid) return new Response("Invalid signature", { status: 400 });
  
  const event = JSON.parse(body);
  const payment = event.payload.payment.entity;
  
  // 2. Idempotent insert (UNIQUE constraint handles duplicates)
  const result = await context.env.DB.prepare(`
    INSERT INTO payments (razorpay_payment_id, razorpay_order_id, pass_hash, credits, amount, currency, status, raw_payload)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(razorpay_payment_id) DO UPDATE SET
      status = excluded.status,
      updated_at = datetime('now'),
      raw_payload = excluded.raw_payload
    WHERE excluded.status = 'captured'  -- only upgrade to captured
  `).bind(
    payment.id,
    payment.order_id,
    passHash,  // derived from order.notes or metadata
    planCredits,
    payment.amount,
    payment.currency,
    payment.status,
    body
  ).run();
  
  // 3. If newly captured, create pass
  if (payment.status === "captured" && result.meta.changes > 0) {
    await createMagicPass(passHash, planCredits);
  }
  
  return new Response("OK");
}
```

### 7. Privacy Architecture

| Layer | Implementation |
|-------|----------------|
| **Transport** | HTTPS only (Cloudflare enforces), `Secure` cookies if any |
| **Processing** | Resume/JD text never written to D1, KV, R2, logs |
| **AI Calls** | Ephemeral — prompt + response in memory only, no persistence |
| **Logging** | Structured logs contain: `pass_hash`, `latency_ms`, `credits_remaining`, `audit_id` — NO resume/JD content |
| **Caching** | `Cache-Control: no-store, private` on all audit responses |
| **Client** | PDF.js runs entirely in browser — file never uploaded |
| **Export** | Generated PDF/HTML created client-side (pdf-lib, html2pdf) |

**Audit ID**: UUID generated per request for traceability without PII.

### 8. Error Handling & Observability

```typescript
// Structured logging
function log(level: "info"|"warn"|"error", event: string, meta: Record<string, any>) {
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    pass_hash: meta.passHash?.slice(0, 8) + "...",  // truncated
    latency_ms: meta.latency,
    credits_remaining: meta.credits,
    audit_id: meta.auditId,
    error: meta.error?.message,
    stack: meta.error?.stack
  }));
}

// Error boundaries (Astro islands)
---
// components/AuditDisplay.astro
import { ErrorBoundary } from "astro:components";
---

<ErrorBoundary fallback={<AuditError />}>
  <AuditResult data={audit} client:visible />
</ErrorBoundary>

// User-facing messages (no internal details)
const USER_MESSAGES = {
  RATE_LIMITED: "Too many requests. Please wait a moment.",
  INSUFFICIENT_CREDITS: "No credits remaining. Purchase more to continue.",
  INVALID_PASS: "Session expired. Please refresh and try again.",
  AI_ERROR: "Analysis failed. Please try again in a moment.",
  PAYMENT_FAILED: "Payment could not be processed. Please try again.",
  NETWORK_ERROR: "Connection lost. Check your internet and retry."
};
```

**Tail Workers** (Cloudflare): Ship logs to external observability (Datadog, Grafana Loki, etc.) without code changes.

---

## Scalability & Cost Considerations (Cloudflare Free Tier)

| Resource | Free Tier Limit | ResumeVane Usage | Mitigation |
|----------|-----------------|------------------|------------|
| **Workers Requests** | 100,000/day | ~500 audits/day = ~1,500 req/day | Well within limits |
| **Workers CPU** | 10ms/request | ~50ms (AI call is external) | AI Gateway caches, streaming |
| **D1 Reads** | 5M/row/day | ~2 reads/audit (pass + credits) | 1,000 reads/day — trivial |
| **D1 Writes** | 100K/day | 1 write/audit (credit deduct) + payments | ~500 writes/day — trivial |
| **D1 Storage** | 5 GB | ~10 MB (passes, credits, payments) | Negligible |
| **KV Reads** | 100K/day | Rate limiting (if D1 fallback) | Use built-in rate limiter binding |
| **KV Writes** | 1K/day | Sessions, rate limit keys | Minimal |
| **AI Gateway** | 100K tokens/day | ~2K tokens/audit × 500 = 1M tokens | **Exceeds free tier** — needs paid plan or self-hosted model |
| **Bandwidth** | 1 TB/month | Static assets + API responses | Well within limits |

**Critical bottleneck**: AI tokens. Free tier 100K tokens/day ≈ 50 audits/day. For production:
- Upgrade to Workers Paid ($5/mo = 10M requests, 30M D1 reads, 1M D1 writes)
- Use AI Gateway with caching (semantic cache for similar resumes/JDs)
- Consider smaller models (gpt-4o-mini, claude-3-haiku) for cost efficiency
- Implement client-side caching of recent audits

**Durable Objects**: Not needed for current scale. Rate limiter binding is distributed. If per-pass state machines needed later (e.g., multi-step wizard), DO with SQLite storage.

---

## Recommended Middleware/Utilities

### 1. Auth Middleware (`middleware/auth.ts`)
```typescript
export async function authMiddleware(context, next) {
  const auth = context.request.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Missing pass token" }), { 
      status: 401, 
      headers: { "Content-Type": "application/json" } 
    });
  }
  
  const token = auth.slice(7);
  const passHash = await sha256(token);
  
  const pass = await context.env.DB.prepare(
    "SELECT * FROM passes WHERE pass_hash = ? AND expires_at > datetime('now')"
  ).bind(passHash).first();
  
  if (!pass) {
    return new Response(JSON.stringify({ error: "Invalid or expired pass" }), { 
      status: 401, 
      headers: { "Content-Type": "application/json" } 
    });
  }
  
  context.pass = pass;
  context.passHash = passHash;
  return next();
}
```

### 2. Rate Limit Middleware (`middleware/rateLimit.ts`)
```typescript
export async function rateLimitMiddleware(context, next) {
  const { success } = await context.env.RATE_LIMITER.limit({ 
    key: `pass:${context.passHash}` 
  });
  
  if (!success) {
    return new Response(JSON.stringify({ 
      error: "Rate limited", 
      retry_after: 60 
    }), { 
      status: 429, 
      headers: { 
        "Content-Type": "application/json",
        "Retry-After": "60"
      } 
    });
  }
  
  return next();
}
```

### 3. Credit Deduction Utility (`lib/credits.ts`)
```typescript
export async function deductCredit(db, passHash: string): Promise<boolean> {
  const result = await db.prepare(`
    UPDATE credits 
    SET balance = balance - 1, 
        last_used_at = datetime('now')
    WHERE pass_hash = ? AND balance > 0
  `).bind(passHash).run();
  
  return result.meta.changes > 0;
}

export async function getCreditBalance(db, passHash: string): Promise<number> {
  const row = await db.prepare(
    "SELECT balance FROM credits WHERE pass_hash = ?"
  ).bind(passHash).first();
  
  return row?.balance ?? 0;
}
```

### 4. Audit Schema (`schemas/audit.ts`)
```typescript
import { z } from "zod";

export const AuditSchema = z.object({
  overall_score: z.number().min(0).max(100),
  sections: z.array(z.object({
    name: z.string(),
    score: z.number().min(0).max(100),
    findings: z.array(z.object({
      severity: z.enum(["critical", "major", "minor", "suggestion"]),
      message: z.string(),
      location: z.string().optional()
    }))
  })),
  keywords_matched: z.array(z.string()),
  keywords_missing: z.array(z.string()),
  ats_compatibility: z.object({
    score: z.number().min(0).max(100),
    issues: z.array(z.string())
  }),
  recommendations: z.array(z.string())
});

export type AuditResult = z.infer<typeof AuditSchema>;
```

### 5. AI Client Wrapper (`lib/ai.ts`)
```typescript
export async function auditResume(env, resumeText: string, jdText: string): Promise<AuditResult> {
  const prompt = buildPrompt(resumeText, jdText);
  
  const response = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_schema", json_schema: AuditSchemaJSON, strict: true },
    temperature: 0.1,
    max_tokens: 2000
  });
  
  return AuditSchema.parse(response.response);
}
```

---

## Confidence Score (1-10) per Topic

| Topic | Confidence | Notes |
|-------|------------|-------|
| Astro 5 + Cloudflare Adapter Config | 9 | Official docs current, v15+ uses cloudflare.config.ts |
| Client-Server Boundary (PDF.js, Islands) | 9 | PDF.js browser-only well-documented; Astro islands pattern standard |
| Magic Pass Crypto Flow | 8 | Web Crypto API standard; Ed25519 + SHA-256 pattern sound |
| Atomic Credit Deduction (D1) | 9 | D1 batches = SQLite transactions; single UPDATE is atomic |
| Prompt Injection Mitigation | 8 | XML delimiters + strict JSON Schema + low temp = defense in depth |
| Rate Limiting (Binding vs D1) | 8 | Built-in binding documented; D1 sliding window is standard pattern |
| Security Headers (_headers + Middleware) | 9 | Cloudflare asset worker applies _headers; middleware for dynamic |
| Razorpay Webhook Idempotency | 9 | HMAC-SHA256 verification + UNIQUE constraint = standard pattern |
| Privacy Architecture | 8 | Zero-storage design achievable; requires discipline in logging |
| Error Handling & Observability | 8 | Structured JSON logs + tail workers = Cloudflare best practice |
| Scalability/Cost (Free Tier) | 7 | AI tokens are the real bottleneck; other resources generous |

---

## Sources

- Astro Cloudflare Adapter: https://github.com/withastro/docs/blob/main/src/content/docs/en/guides/integrations-guide/cloudflare.mdx
- Cloudflare Workers D1 Transactions: https://github.com/cloudflare/workers-sdk/blob/main/packages/miniflare/src/workers/d1/database.worker.ts
- Cloudflare Rate Limiter Binding: https://github.com/cloudflare/workers-sdk/blob/main/packages/vite-plugin-cloudflare/playground/bindings/src/index.ts
- Cloudflare Security Headers (_headers): https://github.com/cloudflare/workers-sdk/blob/main/packages/workers-shared/asset-worker/src/utils/headers.ts
- PDF.js Text Extraction: https://github.com/mozilla/pdfjs-dist/blob/master/_autodocs/api-reference/PDFPageProxy.md
- Razorpay Webhook Verification: https://github.com/razorpay/razorpay-node/blob/master/documents/paymentVerfication.md
- Web Crypto API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API
- Cloudflare Free Tier Limits: https://developers.cloudflare.com/workers/platform/limits/

---

*Generated by gsd-project-researcher for ResumeVane architecture research phase.*