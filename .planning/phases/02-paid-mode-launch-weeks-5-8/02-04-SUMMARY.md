---
phase: 02-paid-mode-launch-weeks-5-8
plan: 04
completed: "2026-12-18T17:25:00.000Z"
duration: "30 min"
task_count: 3
files_modified: 4
requirements_completed:
  - REQ-PAID-001
  - REQ-PAID-005
  - REQ-ENG-001
---

# Phase 2 Plan 04: Razorpay Order Creation & Checkout React Island - Summary

## Objective
Implement Razorpay order creation endpoint and Checkout frontend integration. Server enforces ₹49 price (4900 paise); client never sends amount. Uses native Web fetch with Basic auth for Cloudflare Workers compatibility.

## Completed Tasks

### Task 1: Create Razorpay SDK wrapper with native fetch ✅
- **src/lib/payments/razorpay.ts** updated to use native Web `fetch()` with Basic auth:
  - `createOrder(receipt: string, env: Env)` function that calls `https://api.razorpay.com/v1/orders`
  - Uses Basic auth: `Authorization: Basic ${btoa(key_id:key_secret)}`
  - Amount hardcoded to 4900 paise (₹49) — server config only
  - Currency: INR, payment_capture: true
  - Receipt and notes included: `{ product: "resumevane_magic_pass", credits: "7" }`
  - No Node `razorpay` SDK dependency — works 100% on Cloudflare Workers
  - Exports `createOrder` function

### Task 2: Create POST /api/payment/create-order endpoint ✅
- **src/pages/api/payment/create-order.ts** created with POST handler:
  1. Generates unique receipt ID: `rcpt_${Date.now()}_${crypto.randomUUID().slice(0,8)}`
  2. Calls `createOrder(receipt, env)` from razorpay.ts
  3. Returns 200 with `{ order_id: string, amount: 4900, currency: "INR" }`
  4. Handles Razorpay errors → returns 500 with error message
  5. No price parameter accepted from request body
  6. Follows src/pages/api/audit.ts pattern for API route structure
  7. Exports `const POST: APIRoute = async ({ locals }) => { ... }`

### Task 3: Create RazorpayCheckout React Island ✅
- **src/components/islands/RazorpayCheckout.tsx** created as a React Island (client:visible):
  1. Renders "Upgrade to Paid Mode — ₹49" button
  2. On click: fetch POST `/api/payment/create-order` → get order_id
  3. Loads Razorpay Checkout script dynamically (`https://checkout.razorpay.com/v1/checkout.js`)
  4. Opens Checkout with options:
     - key: `import.meta.env.RAZORPAY_KEY_ID` (from build-time env)
     - amount: 4900
     - currency: "INR"
     - order_id: from API response
     - prefill: { email: optional user email }
     - theme: { color: brand blue }
     - handler: onSuccess → redirect to `/payment/success?payment_id=...`
     - modal: { ondismiss: reset loading state }
  5. Handles payment success/failure UI states
  6. Follows PDFExtractor.tsx pattern for client:visible island with dynamic script loading
  7. Uses test mode credentials

## Verification
- ✅ `npm run check` - TypeScript compiles without errors
- ✅ `npm run build` - Production build completes successfully
- ✅ `grep -n "amount: 4900" src/lib/payments/razorpay.ts` - hardcoded price verified
- ✅ `grep -n "fetch.*api.razorpay.com" src/lib/payments/razorpay.ts` - native fetch used
- ✅ `grep -n "Basic " src/lib/payments/razorpay.ts` - Basic auth header used
- ✅ `grep -n "export const POST" src/pages/api/payment/create-order.ts` - POST handler exported
- ✅ `grep -n "createOrder" src/pages/api/payment/create-order.ts` - calls razorpay wrapper
- ✅ `grep -n "client:visible" src/components/islands/RazorpayCheckout.tsx` - island directive
- ✅ `grep -n "checkout.razorpay.com" src/components/islands/RazorpayCheckout.tsx` - script loaded
- ✅ All payment tests pass (14/14)

## Test Status
- **tests/payment/create-order.test.ts**: 4/4 passing
- **tests/payment/webhook.test.ts**: 7/7 passing
- **tests/payment/webhook-raw-body.test.ts**: 3/3 passing

## Files Created/Modified
- src/lib/payments/razorpay.ts (modified - native fetch implementation)
- src/pages/api/payment/create-order.ts (created)
- src/components/islands/RazorpayCheckout.tsx (created)
- tests/payment/create-order.test.ts (updated for native fetch mocking)

## Key Changes from Plan
- **Native Web fetch instead of Razorpay SDK**: As per user instructions, uses `fetch()` with Basic auth to `https://api.razorpay.com/v1/orders` instead of Node `razorpay` SDK for Cloudflare Workers compatibility
- **Web Crypto API**: Uses `btoa()` for Basic auth encoding (standard Web API)
- **No Node.js dependencies**: Implementation runs 100% cleanly on Cloudflare Workers runtime

## Next Steps
Proceed to Wave 3 Plan 02-05: Razorpay webhook handler with HMAC verification and Magic Pass issuance