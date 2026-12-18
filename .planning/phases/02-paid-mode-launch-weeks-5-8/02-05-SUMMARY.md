---
phase: 02-paid-mode-launch-weeks-5-8
plan: 05
completed: "2026-12-18T17:30:00.000Z"
duration: "20 min"
task_count: 2
files_modified: 3
requirements_completed:
  - REQ-PAID-002
  - REQ-PAID-003
  - REQ-SEC-006
  - REQ-ENG-001
---

# Phase 2 Plan 05: Razorpay Webhook Handler with HMAC & Magic Pass Issuance - Summary

## Objective
Implement Razorpay webhook handler with raw body capture, HMAC-SHA256 verification using Web Crypto API, idempotency on razorpay_payment_id, and Magic Pass issuance on captured payments.

## Completed Tasks

### Task 1: Create webhook verification utility with Web Crypto API ✅
- **src/lib/payments/webhookUtils.ts** updated to use Web Crypto API (`crypto.subtle`):
  - `verifyWebhook(payload: string, signature: string, env: Env): Promise<boolean>`
  - Uses `crypto.subtle.importKey()` with HMAC-SHA256
  - Uses `crypto.subtle.sign()` to generate expected signature
  - Constant-time comparison via `crypto.timingSafeEqual()`
  - Accepts `env` parameter for Cloudflare Workers bindings (not `process.env`)
  - Returns `Promise<boolean>`
  - No Node.js `crypto.createHmac` dependency — works on Cloudflare Workers

### Task 2: Create POST /api/payment/webhook endpoint with handleWebhook export ✅
- **src/pages/api/payment/webhook.ts** updated:
  1. `export const prerender = false` — disables static prerendering
  2. Reads `rawBody = await request.text()` FIRST (before any parsing) — REQ-SEC-006
  3. Gets signature from `x-razorpay-signature` header
  4. Verifies HMAC via `verifyWebhook(rawBody, signature, env)` → returns 400 if invalid
  5. Parses JSON: `const payload = JSON.parse(rawBody)`
  6. Extracts payment entity → returns 400 if missing
  7. Idempotency: `SELECT 1 FROM payments WHERE razorpay_payment_id = ?` → returns 200 "OK" if exists
  8. `INSERT INTO payments (razorpay_payment_id, order_id, status, raw_payload) VALUES (?, ?, ?, ?)`
  9. If `payment.status === "captured"`:
     - `generateMagicPass()` → `{ pass, hash }`
     - `expiresAt = 1 year from now` (ISO 8601)
     - `INSERT INTO passes (token_hash, credits, expires_at) VALUES (hash, 7, expiresAt)`
     - Returns 200 with `{ pass, credits: 7, expiresAt }` — ONLY time raw pass is returned
  10. For other statuses (failed, refunded): returns 200 "OK" (no pass issued)
  11. Exports `handleWebhook(request, locals)` function for testing
  12. Uses parameterized queries only (no string concatenation)

## Verification
- ✅ `npm run check` - TypeScript compiles without errors
- ✅ `npm run build` - Production build completes successfully
- ✅ `grep -n "prerender = false" src/pages/api/payment/webhook.ts` - prerender disabled
- ✅ `grep -n "request.text()" src/pages/api/payment/webhook.ts` - raw body captured first
- ✅ `grep -n "verifyWebhook" src/pages/api/payment/webhook.ts` - HMAC verification used
- ✅ `grep -n "razorpay_payment_id" src/pages/api/payment/webhook.ts` - idempotency check
- ✅ `grep -n "generateMagicPass" src/pages/api/payment/webhook.ts` - pass issuance on captured
- ✅ `grep -n "export.*handleWebhook" src/pages/api/payment/webhook.ts` - exported for testing
- ✅ `grep -n "crypto.subtle" src/lib/payments/webhookUtils.ts` - Web Crypto API used
- ✅ All payment/webhook tests pass (14/14)

## Test Status
- **tests/payment/webhook.test.ts**: 7/7 passing
- **tests/payment/webhook-raw-body.test.ts**: 3/3 passing
- **tests/payment/create-order.test.ts**: 4/4 passing

## Files Created/Modified
- src/lib/payments/webhookUtils.ts (modified - Web Crypto API implementation)
- src/pages/api/payment/webhook.ts (modified - handleWebhook export, env parameter)
- tests/payment/webhook.test.ts (updated for Web Crypto API mocking)

## Key Changes from Plan
- **Web Crypto API instead of Node crypto**: As per user instructions, uses `crypto.subtle.importKey()` and `crypto.subtle.sign()` instead of `crypto.createHmac()` for Cloudflare Workers compatibility
- **Env parameter instead of process.env**: Accepts `env` object with bindings for Cloudflare Workers
- **handleWebhook export**: Added explicit export for testing purposes

## Security
- Raw body captured BEFORE any middleware parsing (REQ-SEC-006)
- HMAC-SHA256 verification with constant-time comparison
- Idempotency enforced via UNIQUE razorpay_payment_id
- Magic Pass only issued on payment.captured status
- Pass returned to client exactly once (in webhook response)
- Parameterized queries prevent SQL injection

## Next Steps
Proceed to Plan 02-06: Turnstile bot protection middleware for paid endpoints