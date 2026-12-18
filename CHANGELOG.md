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
- Date: 2026-12-18