# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Project scaffold: Astro 5 + Cloudflare adapter v12 + React Islands + Tailwind v4
- Security headers (A+ grade) via _headers + middleware
- Single source of truth config at src/config/site.ts
- CI pipeline: lint, typecheck, test, build, accessibility (axe-core), changelog-check
- Accessibility audit with axe-core + Playwright across all pages (WCAG 2.1 AA)
- Preview deployment workflow (deploy-preview.yml) triggered on CI success for PRs
- wrangler.jsonc preview environment (resumevane-preview) for Cloudflare Workers
- Date: 2026-12-18

### Fixed
- TypeScript compilation errors across PDF extraction, export, algorithms, and middleware
- ESLint configuration with Astro parser and TypeScript rules
- pdfmake font registration using built-in vfs_fonts (Helvetica for ATS safety)
- PageData export from columnDetection for ATSXRay component
- PDFExtractor textContent filtering for TextItem vs TextMarkedContent types
- ExportBox async PDF generation with proper await
- Missing type declarations for file-saver, pdfmake, pdfkit

### Fixed
- Security hardening (Stage 3B): trust `CF-Connecting-IP` only for the client IP, real Razorpay `rawBody` logging in webhook audit, three defense-in-depth response headers, `acceptedBullets` capped at 100, and atomic Hold + Refund credit deduction.
- CI green: scoped ESLint flat config to `**/*.{ts,tsx}` (eliminated `.astro` parsing errors), removed unused imports/vars, replaced `no-explicit-any` with proper types, and skipped personal-resume PDF tests when the fixture is absent.
- a11y: fix axe-core violations — darken `--rv-warning` to `#92400e` (≥4.5:1 contrast on warning backgrounds) and remove nested `role="radio"` from template cards so the inner button is the sole accessible control.
- Date: 2026-12-31

### Added (Plan 02-06: Turnstile + Rate Limiter)
- Rate limiting middleware enforcing 6 req/min per Magic Pass via Cloudflare RATE_LIMITER binding
- TurnstileWidget React Island (src/components/islands/TurnstileWidget.tsx) with client:visible hydration

### Added (Plan 02-07: AI Tailor Endpoint)
- TailorOutput Zod schema with JSON Schema converter (src/lib/ai/tailorSchema.ts) for strict AI output
- XML-delimited prompt templates with 3 tone profiles (src/lib/ai/promptTemplates.ts)
- Provider-agnostic AI client using AI_BASE_URL, AI_API_KEY, AI_MODEL env vars (src/lib/ai/client.ts)
- POST /api/ai/tailor endpoint with full middleware chain: Auth → Atomic Credit → AI
- Payload caps: Resume ≤ 15KB, JD ≤ 10KB (413 for oversized)
- Atomic credit deduction with RETURNING credits
- Strict JSON Schema output (strict: true) for OpenAI-compatible APIs
- wrangler.jsonc updated with AI_BASE_URL, AI_API_KEY, AI_MODEL, RAZORPAY_KEY_ID

### Added (Plan 02-08a: AI Schemas)
- Interviewer schemas: InterviewQuestionsSchema (3 questions with id, question, field enum, context), InterviewAnswersSchema, InterviewFactsSchema (extractedFacts with confidence)
- Application Pack schema: ApplicationPackSchema with 4 artifacts (tailoredResumeMarkdown, linkedInSync, coldDM, interviewQA with 5 STAR Q&A)
- Character limits enforced: LinkedIn headline 220, about 2600, Cold DM subject 100, body 500, cta 50

### Added (Plan 02-08b: Prompt Templates + Humanizer)
- Extended promptTemplates with buildInterviewPrompt and buildFactExtractionPrompt (XML delimiters)
- Zero-Jargon Humanizer (src/lib/algorithms/slopRules.ts): humanizeText() implementing all 7 signal transformations
  - Em-dash replacement, buzzword removal, reveal bridge fixing, staged opener removal
  - Forced triad breaking (A, B, and C → A. B. C.), inflated verb deflation
  - Sentence splitting for long sentences, passive-to-active voice conversion
- Reuses Phase 1 constants (BUZZWORDS, REVEAL_BRIDGES, STAGED_OPENERS, INFLATED_VERBS)
- detectSlop() re-exported for compatibility

### Added (Plan 02-09: Server Orchestration + Side-by-Side Diff + PackDownloader)
- Server-side tailor orchestration (src/lib/ai/tailor.ts): multi-turn pipeline (interviewer → fact extraction → tailor → humanize → diff → pack)
- computeBulletDiffs() using jsdiff diffWords for bullet-level diffs
- SideBySideDiff React Island (src/components/islands/SideBySideDiff.tsx) with client:visible, inline diff view, per-bullet Accept/Reject
- PackDownloader React Island (src/components/islands/PackDownloader.tsx) with client:visible, 5 download buttons (PDF, DOCX, LinkedIn.txt, ColdDM.txt, InterviewQA.txt)
- Application pack generation with buildApplicationPack()

### Added (Plan 02-10a: Paid UI Components)
- MagicPassModal React Island (src/components/islands/MagicPassModal.tsx) with client:visible, copy button, IndexedDB save, cross-tab sync, focus trap
- ToneSelector React Island (src/components/islands/ToneSelector.tsx) with client:visible, 3 radio options with descriptions, keyboard accessible
- EvidenceInterviewer React Island (src/components/islands/EvidenceInterviewer.tsx) with client:visible, 2-3 questions, textareas, fact extraction display, LiveRegion
- LiveRegion React component (src/components/ui/LiveRegion.tsx) for screen reader announcements
- FocusRing styles applied to all interactive elements (WCAG AA 3:1 contrast)

### Added (Plan 02-10b: AITailorUI Orchestrator + index.astro Wiring)
- AITailorUI React Island (src/components/islands/AITailorUI.tsx) with client:load - orchestrates full paid flow: tone → interview → diff → pack
- State machine with 4 steps: tone → interview → diff → pack
- Integrates MagicPassModal, ToneSelector, EvidenceInterviewer, SideBySideDiff, PackDownloader, TurnstileWidget
- Turnstile token management for each AI call
- Pass status display with credits remaining
- Error handling for all failure modes
- index.astro updated with all paid mode islands (client:load): MagicPassModal, RazorpayCheckout, TurnstileWidget, AITailorUI
- FocusRing and LiveRegion accessibility components applied throughout paid mode UI
- Fixed IndexedDB SSR issue with lazy initialization

### Added (Plan 02-10c: Playwright E2E Test)
- Comprehensive E2E test (tests/e2e/paid-mode.spec.ts) covering:
  - Full paid flow verification: Payment → Pass → AI Tailor → Pack Download
  - Magic Pass persistence across tab refresh (IndexedDB)
  - Console error monitoring (0 critical errors)
  - Accessibility audit with axe-core (0 critical violations)
  - Component verification: RazorpayCheckout, AITailorUI, MagicPassModal, ToneSelector, EvidenceInterviewer, SideBySideDiff, PackDownloader
- Test runs against preview deployment with Razorpay test mode
- Verifies all paid mode components are properly wired in index.astro