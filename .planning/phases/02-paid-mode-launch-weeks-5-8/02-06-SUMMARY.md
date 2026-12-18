# Plan 02-06 Summary: Turnstile + Rate Limiter

**Phase:** 02-paid-mode-launch-weeks-5-8
**Plan:** 06
**Wave:** 3
**Status:** Complete
**Date:** 2026-12-18

---

## Files Created

| File | Purpose |
|------|---------|
| `src/middleware/turnstile.ts` | Turnstile verification middleware using Cloudflare siteverify API |
| `src/middleware/rateLimit.ts` | Rate limiting middleware (2 req/min per pass) using Cloudflare RATE_LIMITER binding |
| `src/components/islands/TurnstileWidget.tsx` | React Island for Turnstile challenge (client:visible) |

## Files Modified

| File | Changes |
|------|---------|
| `src/env.d.ts` | Added `passHash`, `passCredits`, `turnstileVerified` to Locals interface |
| `CHANGELOG.md` | Added Plan 02-06 entry |

---

## Implementation Details

### Turnstile Middleware (`src/middleware/turnstile.ts`)
- Extracts `cf-turnstile-response` header from request
- Returns 400 if token missing
- Verifies via Cloudflare siteverify API with secret, response, and remoteip
- 10-second timeout for siteverify call
- Returns 403 with error codes on verification failure
- Sets `locals.turnstileVerified = true` on success

### Rate Limit Middleware (`src/middleware/rateLimit.ts`)
- Reads `locals.passHash` (set by auth middleware)
- Skips rate limiting if no passHash (free mode endpoints)
- Calls `env.RATE_LIMITER.limit({ key: \`pass:${passHash}\` })`
- Returns 429 with `Retry-After: 60` header on limit exceeded

### TurnstileWidget (`src/components/islands/TurnstileWidget.tsx`)
- React Island with `client:visible` hydration
- Dynamically loads Turnstile script from `challenges.cloudflare.com`
- Renders widget with sitekey from `import.meta.env['TURNSTILE_SITEKEY']`
- Supports theme (light/dark/auto) and size (normal/compact) props
- Provides `onSuccess` callback for token retrieval
- Handles error/expired callbacks with user-friendly messages

---

## Verification

### Acceptance Criteria Met
- ✅ `src/middleware/turnstile.ts` exports `onRequest` middleware
- ✅ Extracts `cf-turnstile-response` header, returns 400 if missing
- ✅ Calls Cloudflare siteverify API with secret, response, remoteip
- ✅ Returns 403 with error codes on verification failure
- ✅ Sets `locals.turnstileVerified = true` on success
- ✅ TypeScript compiles (`npm run typecheck` passes)
- ✅ `src/middleware/rateLimit.ts` exports `onRequest` middleware
- ✅ Reads `locals.passHash`, skips if not present (free mode)
- ✅ Calls `env.RATE_LIMITER.limit({ key: \`pass:${passHash}\` })`
- ✅ Returns 429 with `Retry-After: 60` header on limit exceeded
- ✅ TypeScript compiles
- ✅ `src/components/islands/TurnstileWidget.tsx` exists with `client:visible`
- ✅ Loads Turnstile API script dynamically
- ✅ Renders widget with sitekey from env
- ✅ Provides `onSuccess` callback for token retrieval
- ✅ TypeScript compiles
- ✅ Build succeeds (`npm run build` passes)

### Verification Commands
```bash
# TypeScript check
npm run typecheck

# Build check
npm run build

# Lint check (new code only)
npm run lint  # Pre-existing errors only, no new errors from Plan 02-06 changes
```

---

## Key Links Established

| From | To | Via | Pattern |
|------|----|-----|---------|
| `src/middleware/turnstile.ts` | `cloudflare.config.ts` | `env.TURNSTILE_SECRET` | `env.TURNSTILE_SECRET` |
| `src/middleware/rateLimit.ts` | `cloudflare.config.ts` | `env.RATE_LIMITER` | `env.RATE_LIMITER` |
| `src/middleware/rateLimit.ts` | `src/middleware/auth.ts` | `locals.passHash` | `locals.passHash` |
| `src/components/islands/TurnstileWidget.tsx` | `src/pages/api/ai/tailor.ts` | `cf-turnstile-response` header | `cf-turnstile-response` |

---

## Threat Model Coverage

| Threat ID | Category | Component | Mitigation |
|-----------|----------|-----------|------------|
| T-02-21 | Spoofing | Fake Turnstile token | Siteverify API validates with secret + remoteip |
| T-02-22 | Denial of Service | Rate limiter bypass | Cloudflare Rate Limiter binding at edge; key = pass hash |
| T-02-23 | Tampering | Turnstile token replay | Siteverify tokens are single-use; Cloudflare handles replay |
| T-02-24 | Elevation of Privilege | Free mode endpoints rate limited | Rate limiter only applies when `locals.passHash` exists |

---

## Deviations

None. Implementation follows 02-RESEARCH.md Patterns 3 & 4 exactly.

---

## Next Steps

Plan 02-07 (AI Tailor endpoint) depends on this plan. The middleware chain (Turnstile → Rate Limit → Auth) is now ready for the `/api/ai/tailor` endpoint.