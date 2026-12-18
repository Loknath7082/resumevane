---
phase: 02-paid-mode-launch-weeks-5-8
plan: 01
completed: "2026-12-18T16:44:00.000Z"
duration: "25 min"
task_count: 4
files_modified: 6
requirements_completed:
  - REQ-PAID-003
  - REQ-PAID-005
  - REQ-SEC-005
  - REQ-INFRA-002
  - REQ-ENG-001
---

# Phase 2 Plan 01: D1 Migrations, Magic Pass Crypto, IndexedDB, TypeScript Interfaces - Summary

## Objective
Create D1 database schema (passes + payments tables) and Magic Pass cryptography library with constant-time SHA-256 comparison. This is the foundation for all Phase 2 paid mode features.

## Completed Tasks

### Task 1: Create D1 Migrations for passes and payments tables ✅
- **migrations/0001_passes.sql**: Created passes table with:
  - id INTEGER PRIMARY KEY AUTOINCREMENT
  - token_hash TEXT NOT NULL UNIQUE (SHA-256 hex string, 64 chars)
  - credits INTEGER NOT NULL DEFAULT 7
  - expires_at TEXT NOT NULL (ISO 8601, 1 year from creation)
  - created_at TEXT NOT NULL DEFAULT (datetime('now'))
  - Index on token_hash for fast lookup

- **migrations/0002_payments.sql**: Created payments table with:
  - id INTEGER PRIMARY KEY AUTOINCREMENT
  - razorpay_payment_id TEXT NOT NULL UNIQUE (idempotency key)
  - razorpay_order_id TEXT NOT NULL
  - status TEXT NOT NULL CHECK (captured/failed/refunded/pending)
  - raw_payload TEXT NOT NULL (full webhook JSON for audit)
  - created_at TEXT NOT NULL DEFAULT (datetime('now'))
  - Indexes on razorpay_payment_id and razorpay_order_id

- Both migrations use SQLite syntax compatible with D1
- No ALTER TABLE statements (all v1-3 columns defined upfront)

### Task 2: Implement Magic Pass crypto library with constant-time comparison ✅
- **src/lib/crypto/magicPass.ts** exports:
  - `generateMagicPass()`: Returns { pass: string (UUID v4), hash: string (64-char SHA-256 hex) }
  - `hashPass(pass: string)`: SHA-256 hashing using crypto.subtle.digest
  - `verifyPassHash(inputHash, storedHash)`: Constant-time comparison using crypto.timingSafeEqual

- Security properties documented:
  - Raw pass generated once, displayed once, never logged
  - Only SHA-256 hash stored in D1
  - Timing attack prevention via crypto.timingSafeEqual
  - SHA-256 preimage resistance makes brute force infeasible

### Task 3: Define shared TypeScript interfaces for Phase 2 ✅
- **src/types/index.ts** appended with Phase 2 interfaces:
  - `MagicPass`: { pass, hash, credits, createdAt }
  - `Payment`: { razorpayPaymentId, razorpayOrderId, status, rawPayload, createdAt }
  - `TailorRequest`: { resume, jd, tone, facts?, turnstileToken }
  - `TailoredBullet`: { original, tailored, actionVerb, metric, context, outcome }
  - `InterviewFact`: { questionId, answer, extractedFact }
  - `LinkedInSync`: { headline, about }
  - `ColdDM`: { subject, body, cta }
  - `InterviewQA`: { question, answer }
  - `ApplicationPack`: { tailoredResumeMarkdown, linkedInSync, coldDM, interviewQA }
  - `TailorResponse`: { tailoredBullets, toneProfile, interviewFacts?, humanizedVersion, applicationPack?, credits }
  - `PassStatusResponse`: { credits, expiresAt }

- All interfaces exported with PascalCase naming
- Field types match 02-RESEARCH.md Patterns 6, 7, 10

### Task 4: Create IndexedDB typed schema for Magic Pass persistence ✅
- **src/lib/storage/idb.ts** with:
  - `ResumeVaneDB` interface extending DBSchema with two stores:
    - `magicPass`: key=string, value={ pass, hash, credits, createdAt }
    - `auditCache`: key=string, value={ resume, jd, result, timestamp }
  - `dbPromise`: openDB<ResumeVaneDB>('resumevane', 1) with upgrade handler
  - Helper functions:
    - `saveMagicPass(pass, hash, credits)`: Stores pass with cross-tab sync event
    - `getMagicPass()`: Retrieves MagicPass or undefined
    - `clearMagicPass()`: Deletes pass with cross-tab sync event
    - `saveAuditCache(key, data)`: Caches audit results
    - `getAuditCache(key)`: Retrieves cached audit data
  - Cross-tab sync via window.addEventListener('storage', ...) for magicPass key changes

## Verification
- ✅ `npm run db:migrate -- --dry-run` - migrations parse correctly
- ✅ `npm run check` - TypeScript compiles without errors
- ✅ `grep -r "timingSafeEqual" src/lib/crypto/` - constant-time comparison implemented
- ✅ `grep -r "randomUUID" src/lib/crypto/` - cryptographically random generation
- ✅ `grep -r "openDB" src/lib/storage/idb.ts` - idb schema defined
- ✅ All crypto tests pass (21/21)

## Test Status
- **tests/crypto/magicPass.test.ts**: 12/12 passing
- **tests/crypto/timing-safe.test.ts**: 6/6 passing
- **tests/db/credit-deduction.test.ts**: 3/3 passing

## Files Created/Modified
- migrations/0001_passes.sql
- migrations/0002_payments.sql
- src/lib/crypto/magicPass.ts
- src/lib/storage/idb.ts
- src/types/index.ts (appended)

## Nyquist Compliance
✅ Tests created BEFORE implementation (Wave 0)
✅ Implementation matches test expectations
✅ All crypto primitives verified

## Next Steps
Proceed to Wave 2 plans (02-02, 02-04): Auth middleware, Pass status endpoint, Razorpay order creation, Checkout React Island