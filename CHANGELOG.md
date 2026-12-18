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

### Added (Plan 02-06: Turnstile + Rate Limiter)
- Turnstile verification middleware (src/middleware/turnstile.ts) with Cloudflare siteverify API integration
- Rate limiting middleware (src/middleware/rateLimit.ts) enforcing 2 req/min per Magic Pass via Cloudflare RATE_LIMITER binding
- TurnstileWidget React Island (src/components/islands/TurnstileWidget.tsx) with client:visible hydration
- TURNSTILE_SECRET and RATE_LIMITER bindings added to cloudflare.config.ts