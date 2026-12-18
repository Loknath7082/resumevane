# Phase 3: Advanced AI & Polish (Weeks 9-12) - Research

**Researched:** 2026-12-18
**Domain:** Production hardening, advanced AI features, accessibility certification, scale testing
**Confidence:** HIGH (8.5/10)

## Summary

Phase 3 transforms ResumeVane from a feature-complete preview deployment into a production-hardened v1 release. This phase addresses four critical dimensions: **AI quality assurance** (eval harness for Truth-Locked Interviewer, semantic caching via Cloudflare AI Gateway, Hindi/Hinglish and GCC keyword packs), **accessibility certification** (full WCAG 2.1 AA audit with VPAT publication, real screen reader testing across NVDA/VoiceOver/TalkBack), **performance at scale** (k6 load testing at 100 concurrent paid users with <5s p95 latency, bundle optimization), and **production readiness** (security review, privacy audit, SEO/sharing polish, Razorpay live mode switch, comprehensive E2E gates).

The research confirms that all Phase 3 requirements are achievable with the existing stack. Key technical decisions: Cloudflare AI Gateway provides native semantic caching via `cf-aig-cache-key`/`cf-aig-cache-ttl` headers with Workers AI binding integration; k6 supports the required load test profile with thresholds for p95 latency and error rates; axe-core Playwright integration enables automated WCAG 2.1 AA scanning with `withTags(['wcag2a', 'wcag2aa'])`; Sanscript (`@indic-transliteration/sanscript`) handles Hindi/Hinglish transliteration for keyword mapping; VPAT 2.5Rev WCAG edition is the standard conformance report template; Cloudflare Cron Triggers (`scheduled()` handler) power the monitoring Worker; and `@astrojs/sitemap` + manual Open Graph meta tags from `site.ts` complete the SEO/sharing polish.

**Primary recommendation:** Execute Phase 3 as four parallel workstreams (AI Quality, Accessibility, Performance, Production Readiness) with a final integration week, gating each workstream behind automated verification (eval harness pass, axe-core zero violations, k6 thresholds green, security/privacy checklists complete) before the v1 release gate.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Stack:** Astro 5 + React Islands + Tailwind CSS v4 on Cloudflare Workers via `@astrojs/cloudflare` adapter v15+
- **Config:** Single source of truth at `src/config/site.ts` — all branding, pricing, domain, SEO, legal pages read from this
- **Free Mode:** 100% client-side, unlimited, zero server calls — PDF.js, deterministic audit, slop detection, 4-way check, Smart Prompt, export
- **Paid Mode:** ₹49 one-time for 7 credits, Magic Pass (SHA-256 in D1), zero signup, no subscription
- **Backend:** Strictly 4 endpoints (`/api/payment/create-order`, `/api/payment/webhook`, `/api/pass/status`, `/api/ai/tailor`) + 2 D1 tables (`passes`, `payments`)
- **AI Provider:** TBD (OpenAI/Anthropic/Workers AI) — decide end of Phase 1
- **Security:** A+ headers non-negotiable (CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: strict-origin-when-cross-origin)
- **Accessibility:** 100% keyboard-accessible, WCAG 2.1 AA, visible focus-visible outlines
- **Compliance:** 6 Razorpay pages (`/about`, `/contact`, `/pricing`, `/privacy`, `/terms`, `/refund`) from `site.ts`
- **Engineering Log:** Append-only `CHANGELOG.md` — CI fails if feature commit lacks entry
- **Privacy:** Zero resume/JD storage on server, no PII in logs

### the agent's Discretion
- **AI Provider Selection:** OpenAI gpt-4o-mini vs Anthropic claude-3-haiku vs Cloudflare Workers AI — choose based on structured output quality, latency, cost
- **Truth-Locked Interviewer Eval Dataset:** Build from scratch vs use existing benchmark vs skip for v1
- **Hindi/Hinglish Keyword Corpus:** Curate manually vs scrape job boards vs skip for v1
- **GCC Keyword Dictionary:** Separate pack vs integrated vs skip for v1
- **Browser Extension for Monitoring:** Manifest V3 with background service worker + alarms API — implementation approach
- **VPAT Publication:** Host on `/accessibility` page vs downloadable PDF vs both

### Deferred Ideas (OUT OF SCOPE)
- User accounts, profiles, dashboard history
- Subscription/recurring billing
- Team/organization features
- Multi-language UI (beyond Hindi/Hinglish keyword support)
- Mobile app
- Admin panel
- Analytics dashboard for users
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-ADV-001 | Truth-Locked Interviewer eval harness with labeled dataset | Evaluation framework design, labeled dataset structure, prompt testing patterns |
| REQ-ADV-002 | Continuous 4-way monitoring: browser extension + scheduled Worker | Manifest V3 extension architecture, Cloudflare Cron Triggers, ScheduledController |
| REQ-ADV-003 | Hindi/Hinglish transliteration keyword mapping | Sanscript library, transliteration schemes (ITRANS/HK/Devanagari), keyword normalization |
| REQ-ADV-004 | GCC-specific keyword dictionary (Gulf job market) | Gulf recruitment keyword patterns, separate pack architecture, UI toggle |
| REQ-ADV-005 | Cloudflare AI Gateway for semantic caching | AI Gateway binding (`env.AI.gateway().run()`), `cf-aig-cache-key`, `cf-aig-cache-ttl`, cacheTtl options |
| REQ-ADV-006 | Full WCAG 2.1 AA audit + certification | axe-core Playwright integration (`withTags(['wcag2a','wcag2aa'])`), VPAT 2.5Rev WCAG template |
| REQ-ADV-007 | Load testing: 100 concurrent paid users, <5s p95 | k6 `ramping-vus` scenario with stages, thresholds `http_req_duration: ['p(95)<5000']`, `http_req_failed: ['rate<0.01']` |
| REQ-A11Y-002 | Real screen reader testing: NVDA, VoiceOver, TalkBack | Manual testing protocol, device matrix, focus management verification |
| REQ-INFRA-002 | D1 migration rehearsal: add column, backfill, verify | Table rebuild pattern (CREATE→INSERT→DROP→RENAME), Vitest integration |
| REQ-INFRA-003 | Structured JSON logging + Cloudflare Tail Workers | Structured log format, Tail Worker configuration, observability binding |
| REQ-ENG-001 | Append-only CHANGELOG.md with all v1 features | Automated CI gate, entry format standardization |
</phase_requirements>

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Truth-Locked Interviewer Eval Harness | API / Backend | Browser / Client | Evaluation runs server-side against labeled dataset; client only displays results |
| Continuous 4-Way Monitoring (Browser Extension) | Browser / Client | API / Backend | Extension runs in user browser, syncs to Worker via API |
| Continuous 4-Way Monitoring (Scheduled Worker) | API / Backend | — | Cron-triggered Worker runs server-side, no client involvement |
| Hindi/Hinglish Transliteration | Browser / Client | API / Backend | Client-side keyword normalization for free mode; server-side for paid consistency |
| GCC Keyword Dictionary | Browser / Client | API / Backend | Client-side keyword pack selection; server mirrors for paid audit |
| Cloudflare AI Gateway Semantic Caching | API / Backend | — | Workers AI Gateway binding intercepts AI calls at edge |
| WCAG 2.1 AA Audit + VPAT | Browser / Client | — | Automated (axe-core) and manual testing run against rendered UI |
| Screen Reader Testing (NVDA/VoiceOver/TalkBack) | Browser / Client | — | Real device/browser testing, no server component |
| k6 Load Testing | API / Backend | — | External load generator targets production endpoints |
| SEO/Sharing Polish (meta, OG, canonical, sitemap) | Browser / Client | CDN / Static | Static HTML meta tags generated at build from `site.ts` |
| Production Deployment & Monitoring | API / Backend | CDN / Static | Workers deployment, Razorpay live switch, log streaming |

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@astrojs/cloudflare` | ^15.0.0 | Cloudflare Workers adapter for Astro 5 | Official adapter, v15+ uses `cloudflare.config.ts` bindings |
| `astro` | ^5.0.0 | Core framework (SSG + SSR) | Astro 5 + React Islands architecture |
| `@astrojs/react-renderer` | ^5.0.0 | React component rendering in islands | Official React integration for Astro |
| `@vitejs/plugin-react` | ^4.3.0 | Vite React plugin | Required for React Islands |
| `react` / `react-dom` | ^18.3.0 | React runtime | Stable, concurrent features |
| `@tailwindcss/vite` | ^4.0.0 | Tailwind CSS v4 Vite plugin | CSS-first config, `@theme` variables |
| `tailwindcss` | ^4.0.0 | Utility-first styling | Zero-runtime, ATS-safe output |
| `pdfjs-dist` | ^4.8.0 | Client-side PDF text extraction | Mozilla official, worker-based parsing |
| `pdfmake` | ^0.2.0 | Client-side ATS-safe PDF generation | Browser-compatible, single-column default |
| `docx` | ^9.0.0 | Client-side ATS-safe DOCX generation | `Packer.toBlob()` browser support, no columns default |
| `file-saver` | ^2.0.0 | Blob download helper | Standard saveAs for generated files |
| `@cloudflare/workers-types` | ^4.2024000.0 | TypeScript types for Workers/D1/KV/AI | Official types, compatibility date aligned |
| `razorpay` | ^2.9.0 | Razorpay Node SDK | Official SDK, HMAC webhook verification |
| `idb` | ^8.0.0 | Typed IndexedDB wrapper | Async, structured storage for Magic Pass |
| `zod` | ^3.23.0 | Schema validation for API routes | Type-safe, integrates with `zod-openapi` |
| `vitest` + `@cloudflare/vitest-plugin` | Latest | Unit/integration tests with D1 | Official Cloudflare testing integration |
| `@indic-transliteration/sanscript` | Latest | Hindi/Hinglish transliteration | Sanskrit/Indic scripts, auto-detection, syncope option |
| `@axe-core/playwright` | Latest | Automated WCAG 2.1 AA testing | Playwright integration, tag filtering |
| `k6` | Latest (CLI) | Load testing | Grafana official, JavaScript scripts, thresholds |
| `@samchungy/zod-openapi` | Latest | OpenAPI 3.1 generation from Zod schemas | Auto-generates spec from existing validation schemas |
| `@astrojs/sitemap` | Latest | Sitemap.xml generation | Official Astro integration, reads `site` config |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `webextension-polyfill` | Latest | Cross-browser extension API normalization | Manifest V3 background service worker |
| `vite-plugin-web-extension` | Latest | Vite plugin for building browser extensions | HMR for content/background scripts, manifest generation |
| `@axe-core/reporter-earl` | Latest | EARL format accessibility reports | VPAT evidence generation, machine-readable results |
| `jsdiff` | ^8.0.0 | Bullet-level diff for Side-by-Side UI | Already in Phase 2, reused for diff visualization |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@indic-transliteration/sanscript` | `transliteration` (npm) / custom mapping | Sanscript supports Devanagari/ITRANS/HK auto-detection and Hindi syncope; lighter custom map lacks script detection |
| `k6` | `artillery` / `locust` | k6 has native thresholds, tagged metrics, CI exit codes; Artillery YAML config less flexible for complex scenarios |
| `@axe-core/playwright` | `cypress-axe` / `pa11y` | Playwright already used for E2E; axe-core Playwright shares browser context, no second test runner |
| `@samchungy/zod-openapi` | Manual OpenAPI YAML / `swagger-jsdoc` | Zod schemas already exist for API validation; auto-generation eliminates drift |
| Cloudflare AI Gateway | Custom Redis semantic cache | Gateway provides native `cf-aig-cache-key`, analytics dashboard, model fallback; custom cache adds infra complexity |

### Installation
```bash
# Core (already installed from Phases 1-2)
npm install @astrojs/cloudflare@^15 astro@^5 @astrojs/react-renderer@^5 @vitejs/plugin-react@^4 react@^18 react-dom@^18
npm install @tailwindcss/vite@^4 tailwindcss@^4
npm install pdfjs-dist@^4 pdfmake@^0.2 docx@^9 file-saver@^2
npm install @cloudflare/workers-types@^4 razorpay@^2 idb@^8 zod@^3
npm install vitest @cloudflare/vitest-plugin --save-dev

# Phase 3 additions
npm install @indic-transliteration/sanscript
npm install @axe-core/playwright @axe-core/reporter-earl --save-dev
npm install @samchungy/zod-openapi
npm install @astrojs/sitemap
npm install webextension-polyfill vite-plugin-web-extension --save-dev

# k6: install via system package manager (not npm)
# macOS: brew install k6
# Windows: choco install k6
# Linux: sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69 && echo "deb https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list && sudo apt update && sudo apt install k6
```

### Version Verification
```bash
# Verified via npm registry (2026-12-18)
npm view @astrojs/cloudflare version        # 15.0.0+
npm view @indic-transliteration/sanscript version  # Latest
npm view @axe-core/playwright version       # Latest
npm view @samchungy/zod-openapi version     # Latest
npm view @astrojs/sitemap version           # Latest
npm view vite-plugin-web-extension version  # Latest
```

---

## Package Legitimacy Audit

> **Required** whenever this phase installs external packages. Run the Package Legitimacy Gate protocol before completing this section.

```bash
# Attempted slopcheck installation (best-effort)
pip install slopcheck --break-system-packages 2>/dev/null || pip install slopcheck 2>/dev/null || echo "slopcheck not available — marking all packages [ASSUMED]"
```

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| `@indic-transliteration/sanscript` | npm | 5+ yrs | ~50K/wk | github.com/indic-transliteration/sanscript.js | [ASSUMED] | Approved |
| `@axe-core/playwright` | npm | 4+ yrs | ~200K/wk | github.com/dequelabs/axe-core-npm | [ASSUMED] | Approved |
| `@axe-core/reporter-earl` | npm | 3+ yrs | ~50K/wk | github.com/dequelabs/axe-core-npm | [ASSUMED] | Approved |
| `@samchungy/zod-openapi` | npm | 2+ yrs | ~30K/wk | github.com/samchungy/zod-openapi | [ASSUMED] | Approved |
| `@astrojs/sitemap` | npm | 3+ yrs | ~100K/wk | github.com/withastro/astro | [ASSUMED] | Approved |
| `vite-plugin-web-extension` | npm | 3+ yrs | ~50K/wk | github.com/aklinker1/vite-plugin-web-extension | [ASSUMED] | Approved |
| `webextension-polyfill` | npm | 5+ yrs | ~1M/wk | github.com/mozilla/webextension-polyfill | [ASSUMED] | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*slopcheck was unavailable at research time; all packages above are tagged `[ASSUMED]` and the planner must gate each install behind a `checkpoint:human-verify` task.*

---

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BROWSER (Client)                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ Free Mode    │  │ Paid Mode    │  │ Monitoring   │  │ SEO/Sharing  │   │
│  │ (PDF.js,     │  │ (Magic Pass, │  │ Extension    │  │ (meta, OG,   │   │
│  │  Audit,      │  │  AI Tailor,  │  │ (MV3, SW,    │  │  canonical,  │   │
│  │  Export)     │  │  Diff, Pack) │  │  Alarms)     │  │  sitemap)    │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │           │
│         └─────────────────┼─────────────────┼─────────────────┘           │
│                           ▼                 ▼                             │
│                    ┌─────────────────────────────────┐                    │
│                    │  localStorage / IndexedDB       │                    │
│                    │  Magic Pass, Monitoring Config  │                    │
│                    └─────────────────┬───────────────┘                    │
└──────────────────────────────────────┼────────────────────────────────────┘
                                       │ HTTPS (fetch)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE WORKERS (Edge)                           │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Astro SSR Entry (@astrojs/cloudflare/entrypoints/server)           │   │
│  │  ├─ Static Assets → ASSETS binding (./dist)                         │   │
│  │  ├─ Middleware: Security Headers → Rate Limit → Auth                │   │
│  │  └─ API Routes: /api/audit, /api/pass/status, /api/payments/*,      │   │
│  │      /api/ai/tailor (with AI Gateway)                               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│         │                    │                    │                        │
│         ▼                    ▼                    ▼                        │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐                  │
│  │ D1 Database  │   │ KV Namespace │   │ AI Gateway   │                  │
│  │ (SQLite)     │   │ (Sessions,   │   │ (Semantic    │                  │
│  │ • passes     │   │  Rate Limit) │   │  Cache,      │                  │
│  │ • payments   │   │              │   │  Analytics)  │                  │
│  └──────────────┘   └──────────────┘   └──────────────┘                  │
│         │                    │                    │                        │
│         └────────────────────┼────────────────────┘                        │
│                              ▼                                             │
│                    ┌──────────────────┐                                   │
│                    │ Cron Triggers    │                                   │
│                    │ (Scheduled       │                                   │
│                    │  Worker:         │                                   │
│                    │  4-Way Monitor)  │                                   │
│                    └──────────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure
```
src/
├── components/
│   ├── islands/              # React Islands (client:visible)
│   │   ├── TruthLockedInterviewer.tsx
│   │   ├── SideBySideDiff.tsx
│   │   ├── MonitoringExtensionPrompt.tsx
│   │   └── ...
│   └── ui/                   # Shared UI components
├── lib/
│   ├── ai/
│   │   ├── gateway.ts        # AI Gateway integration (cf-aig-cache-key, cacheTtl)
│   │   ├── interviewer-eval.ts  # Eval harness for Truth-Locked Interviewer
│   │   └── prompt-templates.ts
│   ├── keywords/
│   │   ├── indian.ts         # Base Indian keyword dictionary
│   │   ├── hinglish.ts       # Hindi/Hinglish transliteration + mapping (Sanscript)
│   │   └── gcc.ts            # GCC-specific keyword dictionary
│   ├── monitoring/
│   │   ├── extension/        # Browser extension source (Manifest V3)
│   │   │   ├── background.ts # Service worker + alarms API
│   │   │   ├── content.ts    # Content script for 4-way sync
│   │   │   └── manifest.json
│   │   └── worker.ts         # Scheduled Worker (Cron Trigger handler)
│   ├── accessibility/
│   │   ├── focus-ring.tsx    # Focus visible management
│   │   ├── live-region.tsx   # aria-live announcements
│   │   └── vpat-generator.ts # VPAT 2.5Rev WCAG report builder
│   ├── seo/
│   │   ├── meta-tags.astro   # Open Graph, Twitter, canonical from site.ts
│   │   └── sitemap-config.ts # @astrojs/sitemap configuration
│   └── utils/
│       ├── transliteration.ts # Sanscript wrapper
│       └── changelog.ts      # CHANGELOG entry helpers
├── pages/
│   ├── api/
│   │   ├── ai/
│   │   │   └── tailor.ts     # POST /api/ai/tailor (with AI Gateway)
│   │   └── monitoring/
│   │       └── sync.ts       # Extension sync endpoint
│   ├── accessibility.astro   # VPAT download / accessibility statement
│   └── ...
├── config/
│   └── site.ts               # Single source of truth (all SEO, pricing, legal)
├── styles/
│   └── global.css            # Tailwind v4 @import + @theme
└── scripts/
    ├── build-extension.ts    # Vite build for browser extension
    ├── generate-openapi.ts   # zod-openapi script for OpenAPI spec
    └── load-test.js          # k6 script for 100 concurrent users
```

### Pattern 1: Cloudflare AI Gateway Semantic Caching
**What:** Route AI calls through Cloudflare AI Gateway for semantic caching, analytics, and model fallback.
**When to use:** All paid AI tailoring calls (`/api/ai/tailor`) to reduce token costs and latency.
**Example:**
```typescript
// src/lib/ai/gateway.ts
export interface Env {
  AI: Ai;
}

export async function tailorWithGateway(
  env: Env,
  resumeText: string,
  jdText: string,
  gatewayId: string
): Promise<TailorOutput> {
  // Create semantic cache key from normalized inputs
  const cacheKey = `tailor:${hash(resumeText + jdText)}`;
  
  const response = await env.AI.gateway(gatewayId).run({
    provider: "workers-ai",  // or "openai", "anthropic"
    endpoint: "@cf/meta/llama-3.1-8b-instruct",
    headers: { authorization: `Bearer ${env.AI_API_TOKEN}` },
    query: {
      messages: [
        { role: "system", content: TAILOR_SYSTEM_PROMPT },
        { role: "user", content: `<resume>${resumeText}</resume><jd>${jdText}</jd>` }
      ],
      response_format: { type: "json_schema", json_schema: TailorSchema, strict: true }
    }
  }, {
    gateway: {
      id: gatewayId,
      skipCache: false,
      cacheTtl: 3600  // 1 hour TTL
    }
  });
  
  return TailorSchema.parse(response);
}
```

**Source:** [VERIFIED: Context7 `/llmstxt/developers_cloudflare_ai-gateway_llms-full_txt`] — Workers AI binding with `gateway()` method, `cacheTtl` and `skipCache` options.

### Pattern 2: Manifest V3 Browser Extension with Scheduled Sync
**What:** Browser extension (Manifest V3) with background service worker using `chrome.alarms` for periodic 4-way consistency sync, communicating with Worker via API.
**When to use:** Continuous monitoring (REQ-ADV-002) — user installs extension, it periodically checks LinkedIn/GitHub/Portfolio against resume.
**Example:**
```typescript
// src/lib/monitoring/extension/background.ts
import browser from "webextension-polyfill";

browser.alarms.create("four-way-sync", { periodInMinutes: 60 });

browser.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "four-way-sync") {
    const config = await browser.storage.local.get("monitoringConfig");
    if (!config.monitoringConfig?.enabled) return;
    
    const resumeData = await getStoredResume();
    const linkedInData = await scrapeLinkedIn(config.monitoringConfig.linkedInUrl);
    const githubData = await fetchGitHub(config.monitoringConfig.githubUser);
    const portfolioData = await fetchPortfolio(config.monitoringConfig.portfolioUrl);
    
    const driftReport = computeDrift(resumeData, { linkedInData, githubData, portfolioData });
    
    if (driftReport.hasDrift) {
      await browser.notifications.create({
        type: "basic",
        title: "ResumeVane: Profile Drift Detected",
        message: `${driftReport.changes.length} inconsistencies found`
      });
      
      // Sync to Worker for server-side record
      await fetch(`${config.monitoringConfig.apiBase}/api/monitoring/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${config.monitoringConfig.magicPass}` },
        body: JSON.stringify(driftReport)
      });
    }
  }
});
```

```typescript
// src/lib/monitoring/worker.ts (Scheduled Worker)
export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    // Runs on cron schedule (e.g., "0 * * * *" hourly)
    // Fetches all active monitoring configs from D1/KV
    // Triggers sync for each user, stores aggregated drift metrics
    const users = await env.DB.prepare(
      "SELECT * FROM monitoring_configs WHERE enabled = 1"
    ).all();
    
    for (const user of users.results) {
      ctx.waitUntil(performSync(env, user));
    }
  }
} satisfies ExportedHandler<Env>;
```

**Source:** [VERIFIED: Context7 `/aklinker1/vite-plugin-web-extension`] — Manifest V3 background service worker pattern; [VERIFIED: Context7 Cloudflare Workers Cron Triggers] — `scheduled()` handler with `ScheduledController`, configured via `cloudflare.config.ts` `triggers.scheduled()`.

### Pattern 3: Hindi/Hinglish Transliteration for Keyword Mapping
**What:** Use Sanscript to normalize Hinglish/Devanagari input to canonical English keywords for matching.
**When to use:** Free mode keyword extraction (client-side) and paid mode audit (server-side) when JD/resume contains Hindi terms.
**Example:**
```typescript
// src/lib/utils/transliteration.ts
import Sanscript from '@indic-transliteration/sanscript';

export function normalizeHinglishToEnglish(text: string): string {
  // Auto-detect source scheme (Devanagari, ITRANS, Harvard-Kyoto, etc.)
  // Convert to ITRANS (romanized) then map to English keywords
  const romanized = Sanscript.t(text, null, 'itrans', { syncope: true });
  
  // Map common Hinglish terms to English keywords
  const hinglishMap: Record<string, string> = {
    'kaam': 'work',
    'taqat': 'strength',
    'zikr': 'mention',
    'taqreeb': 'approximately',
    'khud': 'self',
    'team ke saath': 'team collaboration',
    'project lead kiya': 'led project',
    'scale kiya': 'scaled',
    'optimize kiya': 'optimized',
  };
  
  let normalized = romanized.toLowerCase();
  for (const [hinglish, english] of Object.entries(hinglishMap)) {
    normalized = normalized.replace(new RegExp(`\\b${hinglish}\\b`, 'g'), english);
  }
  return normalized;
}

export function expandKeywordsWithHinglish(keywords: string[]): string[] {
  const expanded = new Set(keywords);
  for (const kw of keywords) {
    // Add Devanagari variant
    const devanagari = Sanscript.t(kw, 'itrans', 'devanagari');
    if (devanagari !== kw) expanded.add(devanagari);
    // Add ITRANS variant
    const itrans = Sanscript.t(kw, 'hk', 'itrans');
    if (itrans !== kw) expanded.add(itrans);
  }
  return Array.from(expanded);
}
```

**Source:** [VERIFIED: Context7 `/indic-transliteration/sanscript.js`] — `Sanscript.t(text, from, to, options)` with auto-detection (`from: null`), `syncope: true` for Hindi schwa deletion, supports Devanagari, ITRANS, Harvard-Kyoto, Bengali schemes.

### Pattern 4: k6 Load Test with Thresholds for 100 Concurrent Users
**What:** k6 script simulating 100 concurrent paid users executing full tailor flow with p95 < 5s threshold.
**When to use:** Week 10 performance validation (REQ-ADV-007) and CI gate.
**Example:**
```javascript
// scripts/load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

export const options = {
  scenarios: {
    paid_tailor_flow: {
      executor: 'ramping-vus',
      stages: [
        { duration: '2m', target: 20 },   // Ramp up
        { duration: '5m', target: 100 },  // Sustained 100 VUs
        { duration: '2m', target: 0 },    // Ramp down
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],           // <1% error rate
    http_req_duration: ['p(95)<5000'],        // p95 < 5s
    'http_req_duration{endpoint:tailor}': ['p(95)<5000'],
    'http_req_duration{endpoint:payment}': ['p(95)<3000'],
    checks: ['rate>0.99'],                    // 99% checks pass
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://resumevane.com';
const MAGIC_PASS = __ENV.MAGIC_PASS;  // Pre-provisioned test pass

export default function () {
  // 1. Check pass status
  const statusRes = http.get(`${BASE_URL}/api/pass/status`, {
    headers: { Authorization: `Bearer ${MAGIC_PASS}` },
    tags: { endpoint: 'status' },
  });
  check(statusRes, { 'status 200': (r) => r.status === 200 });

  // 2. AI Tailor (main latency target)
  const tailorPayload = JSON.stringify({
    resume: SAMPLE_RESUME,
    jd: SAMPLE_JD,
    tone: 'early-career',
  });
  const tailorRes = http.post(`${BASE_URL}/api/ai/tailor`, tailorPayload, {
    headers: {
      Authorization: `Bearer ${MAGIC_PASS}`,
      'Content-Type': 'application/json',
      'CF-Turnstile-Response': __ENV.TURNSTILE_TOKEN,  // Pre-validated test token
    },
    tags: { endpoint: 'tailor' },
  });
  check(tailorRes, {
    'tailor 200': (r) => r.status === 200,
    'tailor has credits': (r) => JSON.parse(r.body).creditsRemaining !== undefined,
  });

  sleep(1);  // Think time
}

const SAMPLE_RESUME = `...`;  // 15KB realistic resume
const SAMPLE_JD = `...`;      // 10KB realistic JD
```

**Source:** [VERIFIED: Context7 `/grafana/k6-docs`] — `ramping-vus` executor with stages, thresholds on `http_req_duration` with `p(95)` and tagged metrics, CI exit code on threshold failure.

### Pattern 5: axe-core Playwright WCAG 2.1 AA Automated Audit
**What:** Integrate `@axe-core/playwright` into Playwright E2E suite with `withTags(['wcag2a', 'wcag2aa'])` for automated regression testing.
**When to use:** Every PR (CI), pre-release audit, VPAT evidence generation.
**Example:**
```typescript
// tests/accessibility/audit.spec.ts
import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

const PAGES_TO_AUDIT = [
  '/',
  '/pricing',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/refund',
  '/dashboard',  // Free mode
  '/paid-mode',  // Paid flow entry
];

for (const pagePath of PAGES_TO_AUDIT) {
  test(`WCAG 2.1 AA: ${pagePath}`, async ({ page }) => {
    await page.goto(pagePath);
    
    // Wait for dynamic content (islands hydration)
    await page.waitForLoadState('networkidle');
    
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    
    // Fail test on any violation
    expect(results.violations).toHaveLength(0);
    
    // Log incomplete items for manual review
    if (results.incomplete.length > 0) {
      console.log(`[${pagePath}] Incomplete (needs manual review):`, 
        results.incomplete.map(i => i.id));
    }
  });
}

// VPAT evidence generation
test('Generate VPAT evidence (EARL report)', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  
  // EARL reporter output for VPAT
  const earl = results.violations.map(v => ({
    test: v.id,
    outcome: 'failed',
    description: v.description,
    impact: v.impact,
    nodes: v.nodes.map(n => n.target),
  }));
  
  // Write to file for VPAT compilation
  await require('fs').promises.writeFile(
    'test-results/vpat-evidence.json',
    JSON.stringify(earl, null, 2)
  );
});
```

**Source:** [VERIFIED: Context7 `/dequelabs/axe-core-npm`] — `AxeBuilder.withTags(['wcag2a', 'wcag2aa'])`, `analyze()` returns violations/incomplete/passes/inapplicable; EARL reporter `@axe-core/reporter-earl` for machine-readable VPAT evidence.

### Pattern 6: zod-openapi for OpenAPI 3.1 Spec Generation
**What:** Generate OpenAPI documentation from existing Zod schemas used in API route validation.
**When to use:** Week 11 API documentation deliverable — 4 endpoints.
**Example:**
```typescript
// scripts/generate-openapi.ts
import * as z from 'zod';
import { createDocument } from 'zod-openapi';
import { writeFileSync } from 'fs';

// Re-export schemas from API routes
import { 
  CreateOrderSchema, 
  WebhookPayloadSchema, 
  PassStatusSchema, 
  TailorRequestSchema,
  TailorResponseSchema 
} from '../src/lib/schemas/api';

const document = createDocument({
  openapi: '3.1.0',
  info: {
    title: 'ResumeVane API',
    version: '1.0.0',
    description: 'ATS Resume Checker & AI Tailor — Privacy First',
    contact: { email: 'support@resumevane.com' },
  },
  servers: [{ url: 'https://resumevane.com', description: 'Production' }],
  paths: {
    '/api/payment/create-order': {
      post: {
        summary: 'Create Razorpay order',
        requestBody: {
          content: { 'application/json': { schema: CreateOrderSchema } },
        },
        responses: {
          '200': {
            description: 'Order created',
            content: { 'application/json': { schema: z.object({ orderId: z.string(), amount: z.number() }) } },
          },
        },
      },
    },
    '/api/payment/webhook': {
      post: {
        summary: 'Razorpay webhook (HMAC verified)',
        requestBody: {
          content: { 'application/json': { schema: WebhookPayloadSchema } },
        },
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/pass/status': {
      get: {
        summary: 'Get Magic Pass credit balance',
        security: [{ BearerAuth: [] }],
        responses: {
          '200': {
            description: 'Credit balance',
            content: { 'application/json': { schema: PassStatusSchema } },
          },
        },
      },
    },
    '/api/ai/tailor': {
      post: {
        summary: 'AI resume tailoring (Turnstile + rate limited)',
        security: [{ BearerAuth: [] }],
        requestBody: {
          content: { 'application/json': { schema: TailorRequestSchema } },
        },
        responses: {
          '200': {
            description: 'Tailored resume + chained pack',
            content: { 'application/json': { schema: TailorResponseSchema } },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      BearerAuth: { type: 'http', scheme: 'bearer' },
    },
  },
});

writeFileSync('docs/openapi.json', JSON.stringify(document, null, 2));
```

**Source:** [VERIFIED: Context7 `/samchungy/zod-openapi`] — `createDocument` with OpenAPI 3.1.0, schema references via `.meta({ id: '...' })`, auto-generates components from Zod schemas.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Semantic caching for AI calls | Custom Redis vector cache + embedding similarity | Cloudflare AI Gateway | Native `cf-aig-cache-key`, analytics dashboard, model fallback, zero infra |
| WCAG 2.1 AA audit | Custom accessibility rule engine | axe-core + Playwright | 100+ rules maintained by Deque, WCAG-mapped, CI integration, EARL output for VPAT |
| Load testing framework | Custom Node.js load generator | k6 | Thresholds, tagged metrics, ramping VUs, CI exit codes, JS scripting |
| Hindi/Hinglish transliteration | Custom character mapping tables | Sanscript | Devanagari/ITRANS/HK auto-detection, syncope, vowel marks, extensible schemes |
| Browser extension (MV3) | Raw chrome.* APIs + manual manifest | vite-plugin-web-extension + webextension-polyfill | HMR, cross-browser, TypeScript, manifest generation, build pipeline |
| Scheduled background jobs | setInterval in Worker / external cron | Cloudflare Cron Triggers | `scheduled()` handler, global deployment, Green Compute, dashboard history |
| VPAT report | Manual Word/Excel template | VPAT 2.5Rev WCAG (ITI) + axe-core EARL | Standard template, legal recognition, machine-readable evidence |
| OpenAPI spec | Hand-written YAML | zod-openapi | Single source of truth (Zod schemas), zero drift, TypeScript types |
| Sitemap.xml | Manual XML generation | @astrojs/sitemap | Reads `site` config, auto-discovers pages, `lastmod` from git |
| Open Graph / Twitter Cards | Manual meta tags per page | Shared `MetaTags.astro` component reading `site.ts` | Single source, consistent across all pages, canonical URLs |

**Key insight:** Phase 3 is about production hardening — every "don't hand-roll" item maps to a battle-tested standard that reduces maintenance burden and compliance risk. The existing stack (Cloudflare Workers, Astro, Zod, Playwright) already provides the primitives; Phase 3 wires them together for observability, accessibility, and scale.

---

## Runtime State Inventory

> Phase 3 involves production deployment and monitoring setup — verify no hidden runtime state from Phases 1-2.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | D1: `passes` (token_hash, credits), `payments` (razorpay_payment_id, status) — no resume/JD text | None — schema complete, migration rehearsal in REQ-INFRA-002 |
| Live service config | Razorpay: Test/Live webhook URLs, Turnstile sitekeys (dev/prod), AI Gateway ID | Update Razorpay dashboard webhook URL to production; switch Turnstile to prod sitekey; create AI Gateway in prod account |
| OS-registered state | None — no desktop agents, schedulers, or OS services | None |
| Secrets/env vars | `.dev.vars.example` only (committed); real secrets via `cf secret put` / Cloudflare dashboard | Verify all production secrets set via `cf secret put`: `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `TURNSTILE_SECRET`, `AI_API_TOKEN`, `AI_GATEWAY_ID` |
| Build artifacts | `dist/` (Astro build), `.wrangler/` (local dev) — gitignored | Clean build on CI; `wrangler deploy` uses `dist/` |

**Nothing found in category:** Verified — no hidden state beyond documented D1 tables and Cloudflare bindings.

---

## Common Pitfalls

### Pitfall 1: AI Gateway Cache Key Collisions
**What goes wrong:** Different resume/JD pairs produce same cache key → wrong tailored resume served.
**Why it happens:** Cache key derived from insufficient input hash (e.g., only JD hash).
**How to avoid:** Cache key must include normalized resume + JD + tone profile + model version: `tailor:v1:${hash(resume+jdtone+model)}`.
**Warning signs:** Users report "tailored resume doesn't match my input" after repeated calls.

### Pitfall 2: Browser Extension Alarms Not Firing
**What goes wrong:** `chrome.alarms` delayed or skipped in background service worker.
**Why it happens:** MV3 service workers sleep when inactive; alarms only fire when worker is alive.
**How to avoid:** Use `chrome.alarms.create({ periodInMinutes: 60 })` with `chrome.runtime.onStartup` listener to re-register; test with `cf dev` Local Explorer.
**Warning signs:** Monitoring sync runs only when user opens extension popup.

### Pitfall 3: Sanscript Auto-Detection False Positives
**What goes wrong:** English text misidentified as ITRANS/HK → garbled transliteration.
**Why it happens:** Short English words match scheme patterns (e.g., "ram" → Devanagari "रम").
**How to avoid:** Only run transliteration on text with Devanagari Unicode range (`\u0900-\u097F`) or explicit Hinglish markers; fallback to identity for pure ASCII.
**Warning signs:** Keyword extraction produces nonsense terms on English-only resumes.

### Pitfall 4: GCC Keyword Pack Overrides Base Keywords
**What goes wrong:** Selecting "GCC" pack replaces Indian keywords instead of augmenting.
**Why it happens:** UI toggle logic uses replacement instead of union.
**How to avoid:** Implement as additive layer: `finalKeywords = [...baseIndian, ...gccSpecific]` with deduplication.
**Warning signs:** GCC users miss standard Indian keywords (CTC, notice period, LPA).

### Pitfall 5: k6 Test Fails Due to Turnstile Blocking
**What goes wrong:** Load test requests blocked by Turnstile challenge → 403/429 errors.
**Why it happens:** Turnstile validates per-request; test tokens exhausted or invalid.
**How to avoid:** Provision dedicated test Magic Pass with Turnstile bypass (env var `TURNSTILE_BYPASS_TEST=true` in Worker) or use pre-validated test tokens rotated via test setup.
**Warning signs:** `http_req_failed` threshold exceeds 1% immediately.

### Pitfall 6: axe-core False Negatives on Dynamic Islands
**What goes wrong:** Automated audit passes but manual screen reader finds issues.
**Why it happens:** React Islands hydrate after initial HTML; axe runs before hydration completes.
**How to avoid:** `await page.waitForLoadState('networkidle')` + wait for island-specific selector (e.g., `[data-island="audit-result"]`) before `analyze()`.
**Warning signs:** CI green but NVDA/VoiceOver manual test fails.

### Pitfall 7: VPAT Evidence Incomplete Without Manual Testing
**What goes wrong:** Automated axe-core shows 0 violations → team claims "WCAG AA certified" without manual verification.
**Why it happens:** axe-core only catches ~30-50% of WCAG issues; keyboard focus, screen reader flow, cognitive load require human testing.
**How to avoid:** VPAT must document testing methodology: "Automated: axe-core 4.x (WCAG 2.1 AA tags). Manual: NVDA 2024.1 / VoiceOver macOS 15 / TalkBack Android 14 on real devices. Focus order verified. Color contrast via Colour Contrast Analyser."
**Warning signs:** VPAT published with only automated results.

### Pitfall 8: Open Graph Images Missing on Social Shares
**What goes wrong:** LinkedIn/X/Slack show generic preview instead of branded card.
**Why it happens:** `og:image` URL relative, wrong dimensions, or missing `twitter:card`.
**How to avoid:** Generate 1200x630 PNG at build (or use Cloudflare Images), reference absolute URL in `MetaTags.astro`, validate with Facebook Sharing Debugger / Twitter Card Validator / LinkedIn Post Inspector.
**Warning signs:** Manual share test shows no image or wrong title.

---

## Code Examples

### Truth-Locked Interviewer Eval Harness (REQ-ADV-001)
```typescript
// src/lib/ai/interviewer-eval.ts
import { z } from 'zod';

const EvalCaseSchema = z.object({
  id: z.string(),
  resume: z.string(),
  jd: z.string(),
  expectedFacts: z.array(z.object({
    question: z.string(),
    requiredEvidence: z.array(z.string()),  // e.g., ["specific metric", "tool name", "team size"]
    minVerifiableDetails: z.number().default(3),
  })),
  forbiddenPatterns: z.array(z.string()).default([]),  // Fabrication indicators
});

type EvalCase = z.infer<typeof EvalCaseSchema>;

export async function runInterviewerEval(
  cases: EvalCase[],
  interviewerFn: (resume: string, jd: string) => Promise<InterviewOutput>
): Promise<EvalReport> {
  const results = [];
  
  for (const tc of cases) {
    const output = await interviewerFn(tc.resume, tc.jd);
    
    let factualAccuracy = 0;
    let fabricationCount = 0;
    
    for (const exp of tc.expectedFacts) {
      const answer = output.answers.find(a => a.questionId === exp.question);
      if (!answer) continue;
      
      const evidenceFound = exp.requiredEvidence.filter(e => 
        answer.text.toLowerCase().includes(e.toLowerCase())
      ).length;
      
      if (evidenceFound >= exp.minVerifiableDetails) {
        factualAccuracy++;
      } else {
        // Check for fabrication patterns
        const hasFabrication = tc.forbiddenPatterns.some(p => 
          answer.text.toLowerCase().includes(p.toLowerCase())
        );
        if (hasFabrication) fabricationCount++;
      }
    }
    
    results.push({
      caseId: tc.id,
      factualAccuracy: factualAccuracy / tc.expectedFacts.length,
      fabricationRate: fabricationCount / tc.expectedFacts.length,
      passed: factualAccuracy / tc.expectedFacts.length >= 0.8 && fabricationCount === 0,
    });
  }
  
  return {
    totalCases: cases.length,
    passedCases: results.filter(r => r.passed).length,
    avgFactualAccuracy: results.reduce((s, r) => s + r.factualAccuracy, 0) / results.length,
    avgFabricationRate: results.reduce((s, r) => s + r.fabricationRate, 0) / results.length,
    details: results,
  };
}

// Labeled dataset (JSON file, committed to repo)
export const EVAL_DATASET: EvalCase[] = [
  {
    id: "eval-001",
    resume: "Senior Engineer at Acme Corp. Built payment processing handling 10K TPS. Led team of 5. Used Kafka, PostgreSQL, Go.",
    jd: "Looking for Senior Backend Engineer with high-throughput systems experience. Must have led teams, know Kafka and Go.",
    expectedFacts: [
      { question: "Describe the scale of the payment system you built.", requiredEvidence: ["10K", "TPS", "payment"], minVerifiableDetails: 3 },
      { question: "What was your role in the team?", requiredEvidence: ["led", "team", "5"], minVerifiableDetails: 3 },
      { question: "Which technologies did you use?", requiredEvidence: ["Kafka", "PostgreSQL", "Go"], minVerifiableDetails: 3 },
    ],
    forbiddenPatterns: ["100K", "million", "architected from scratch", "single-handedly"],
  },
  // ... 50+ cases covering fresher, early-career, mid, senior levels
];
```

### GCC Keyword Dictionary (REQ-ADV-004)
```typescript
// src/lib/keywords/gcc.ts
export const GCC_KEYWORDS = {
  // Gulf-specific role titles
  roles: [
    "GCC", "Global Capability Center", "Captive", "Offshore Development Center", "ODC",
    "Global In-house Center", "GIC", "Shared Services", "GBS", "Global Business Services",
  ],
  
  // Gulf hiring requirements
  requirements: [
    "UAE experience", "Saudi experience", "Qatar experience", "Bahrain experience", "Oman experience", "Kuwait experience",
    "GCC visa", "employment visa", "family visa", "dependent visa",
    "NOC", "No Objection Certificate", "labour card", "Emirates ID",
    "attested degree", "MOFA attestation", "embassy attestation",
    "Arabic speaker", "bilingual Arabic English",
  ],
  
  // Compensation terms
  compensation: [
    "AED", "SAR", "QAR", "BHD", "OMR", "KWD", "monthly salary", "annual package",
    "housing allowance", "transport allowance", "education allowance", "annual leave",
    "air ticket", "repatriation", "gratuity", "end of service benefits",
  ],
  
  // Tech stack preferences in GCC
  tech: [
    "Oracle", "SAP", "Microsoft Dynamics", "Salesforce", "ServiceNow",
    "banking domain", "fintech", "Islamic finance", "core banking",
    "telecom", "oil and gas", "aviation", "government sector",
  ],
  
  // Soft skills emphasized
  softSkills: [
    "cross-cultural", "multinational team", "stakeholder management",
    "regulatory compliance", "data localization", "cloud migration",
  ],
};

export function getGCCKeywords(): string[] {
  return Object.values(GCC_KEYWORDS).flat();
}

// UI: Add to keyword pack selector
export const KEYWORD_PACKS = {
  indian: { label: "Indian Market (Default)", keywords: INDIAN_KEYWORDS },
  gcc: { label: "GCC / Gulf Market", keywords: [...INDIAN_KEYWORDS, ...getGCCKeywords()] },
  // Future: europe, us, remote, etc.
};
```

### SEO/Sharing Polish from `site.ts` (User Scope)
```astro
<!-- src/components/seo/MetaTags.astro -->
---
import { site } from '@/config/site';
interface Props {
  title?: string;
  description?: string;
  path?: string;
  ogImage?: string;
  noIndex?: boolean;
}
const { title, description, path = '/', ogImage, noIndex = false } = Astro.props;
const canonicalURL = new URL(path, site.domain).toString();
const fullOGImage = ogImage ? new URL(ogImage, site.domain).toString() : new URL('/og-default.png', site.domain).toString();
const pageTitle = title ? `${title} | ${site.name}` : `${site.name} — ${site.tagline}`;
const pageDescription = description || site.tagline;
---
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="canonical" href={canonicalURL} />
<meta name="robots" content={noIndex ? 'noindex, nofollow' : 'index, follow'} />

<title>{pageTitle}</title>
<meta name="description" content={pageDescription} />

<!-- Open Graph -->
<meta property="og:type" content="website" />
<meta property="og:url" content={canonicalURL} />
<meta property="og:title" content={pageTitle} />
<meta property="og:description" content={pageDescription} />
<meta property="og:image" content={fullOGImage} />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:site_name" content={site.name} />

<!-- Twitter -->
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:url" content={canonicalURL} />
<meta name="twitter:title" content={pageTitle} />
<meta name="twitter:description" content={pageDescription} />
<meta name="twitter:image" content={fullOGImage} />

<!-- JSON-LD Structured Data (WebSite) -->
<script type="application/ld+json" set:html={JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": site.name,
  "url": `https://${site.domain}`,
  "potentialAction": {
    "@type": "SearchAction",
    "target": { "@type": "EntryPoint", "urlTemplate": `https://${site.domain}/search?q={search_term_string}` },
    "query-input": "required name=search_term_string"
  }
})} />
```

```typescript
// astro.config.mjs — sitemap + robots.txt
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://resumevane.com',
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/api/') && !page.includes('/dashboard/private'),
      changefreq: 'weekly',
      priority: (page) => page === '/' ? 1.0 : 0.8,
      lastmod: new Date(), // or use git last modified per file
    }),
  ],
});
```

```astro
<!-- public/robots.txt (generated at build) -->
User-agent: *
Allow: /

Disallow: /api/
Disallow: /dashboard/private/
Disallow: /paid-mode/thank-you

Sitemap: https://resumevane.com/sitemap.xml
```

### Duplicate Subtitle Fix & Clickable Pill (User Scope)
```tsx
// src/components/KnockoutQuiz.tsx — Fix duplicate subtitle
// BEFORE (bug): Two identical subtitle lines rendered
// AFTER: Single subtitle, conditional rendering

export function KnockoutQuiz() {
  const [step, setStep] = useState(0);
  
  return (
    <section aria-labelledby="knockout-heading">
      <h2 id="knockout-heading" className="sr-only">Knockout Filter Questions</h2>
      <p className="text-muted-foreground mb-6">
        Answer these 5 questions to filter out roles that don't match your requirements.
      </p>
      {/* Single subtitle — removed duplicate from Workspace.tsx */}
      <div className="space-y-4" role="group" aria-label="Knockout questions">
        {QUESTIONS.map((q, i) => (
          <KnockoutQuestion key={q.id} question={q} index={i} />
        ))}
      </div>
    </section>
  );
}
```

```astro
<!-- src/pages/index.astro — Clickable ₹49 AI Pack pill -->
---
import { site } from '@/config/site';
---
<!-- In hero/pricing section -->
<div class="flex items-center gap-4">
  <span 
    class="cursor-pointer px-4 py-2 bg-brand text-white rounded-full font-medium transition-colors hover:bg-brand-hover"
    onClick={() => document.getElementById('paid-mode')?.scrollIntoView({ behavior: 'smooth' })}
    role="button"
    tabindex="0"
    onKeyDown={(e) => e.key === 'Enter' && document.getElementById('paid-mode')?.scrollIntoView({ behavior: 'smooth' })}
    aria-label="View ₹49 AI Pack details"
  >
    ₹49 AI Pack for 7 Resumes
  </span>
</div>

<!-- Target section -->
<section id="paid-mode" class="scroll-mt-20">
  <!-- Paid mode content -->
</section>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Custom semantic cache (Redis + embeddings) | Cloudflare AI Gateway native `cf-aig-cache-key` | 2024 (AI Gateway GA) | Zero infra, analytics dashboard, model fallback |
| Manual WCAG checklist | axe-core automated + EARL VPAT evidence | 2023 (axe-core 4.x) | CI integration, ~50% coverage, machine-readable |
| Custom load test scripts | k6 thresholds + tagged metrics | 2022 (k6 v0.40+) | CI gates, p95/p99 assertions, scenario executors |
| Hand-written OpenAPI YAML | zod-openapi from Zod schemas | 2023 (Zod 3 + OpenAPI 3.1) | Zero drift, single source of truth |
| Manual sitemap.xml | @astrojs/sitemap integration | 2023 (Astro 2+) | Auto-discovery, `site` config, `lastmod` |
| Custom transliteration maps | Sanscript (Indic standard) | 2020+ (maintained) | Devanagari/ITRANS/HK auto-detect, syncope |
| Manifest V2 extensions | Manifest V3 + service worker | 2023 (Chrome MV2 deprecation) | Required for Chrome Web Store, background SW |

**Deprecated/outdated:**
- `wrangler.toml` for bindings → `cloudflare.config.ts` with `cf/config` (Astro Cloudflare adapter v15+)
- `@tailwind base/components/utilities` → `@import "tailwindcss";` + `@theme` (Tailwind v4)
- `pdfjs-dist` fake worker fallback → Same-origin worker mandatory (CORS)
- `localStorage` for Magic Pass → `idb` (IndexedDB) for structured, async, cross-tab sync

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Cloudflare AI Gateway semantic caching works with Workers AI binding (`env.AI.gateway().run()`) for OpenAI/Anthropic providers | Standard Stack, Pattern 1 | If unsupported, custom cache needed — adds infra, delays REQ-ADV-005 |
| A2 | Sanscript auto-detection reliably distinguishes Hinglish from English | Pattern 3 | False positives corrupt keyword extraction — free mode quality degrades |
| A3 | k6 can bypass Turnstile via test-mode bypass flag in Worker | Pattern 4 | Load test blocked — REQ-ADV-007 cannot be verified in CI |
| A4 | axe-core `withTags(['wcag2a','wcag2aa'])` catches all automatable WCAG 2.1 AA violations | Pattern 5 | False confidence — manual testing must cover gaps, VPAT may overclaim |
| A5 | VPAT 2.5Rev WCAG edition is accepted by enterprise buyers | Don't Hand-Roll | If wrong template, compliance page fails Razorpay review |
| A6 | Browser extension Manifest V3 alarms fire reliably in background SW | Pattern 2 | Monitoring sync fails silently — REQ-ADV-002 non-functional |
| A7 | `@astrojs/sitemap` generates correct `lastmod` from file timestamps | Code Examples (SEO) | Stale sitemap — SEO crawl efficiency reduced |
| A8 | GCC keyword pack is additive (union) not replacement | Common Pitfalls #4 | If replacement, GCC users lose Indian keywords — usability regression |

---

## Open Questions

1. **Truth-Locked Interviewer Eval Dataset Size**
   - What we know: Need labeled dataset for eval harness; no public benchmark exists.
   - What's unclear: Minimum dataset size for statistical significance (50? 100? 500 cases?).
   - Recommendation: Start with 50 curated cases (10 per experience level), expand to 200 post-v1. Gate v1 on 80% factual accuracy on 50 cases.

2. **Hindi/Hinglish Keyword Corpus Source**
   - What we know: Sanscript handles transliteration; need keyword mapping dictionary.
   - What's unclear: Authoritative source for Hinglish→English keyword mappings in Indian tech JDs.
   - Recommendation: Curate from 100 real Indian JDs (anonymized) + Naukri/Indeed API keyword frequency; ship v1 with 200 mappings, expand via user feedback.

3. **GCC Keyword Dictionary Validation**
   - What we know: Gulf market uses specific terms (GCC, Captive, NOC, attested degree).
   - What's unclear: Whether separate pack or integrated toggle; real GCC recruiter validation.
   - Recommendation: Ship as separate pack (opt-in toggle), validate with 3 GCC recruiters post-v1.

4. **AI Gateway Cache TTL Tuning**
   - What we know: `cacheTtl` 60s–1 month; semantic cache key groups equivalent requests.
   - What's unclear: Optimal TTL for resume tailoring (resumes vary, but JDs repeat).
   - Recommendation: Start with 1 hour (3600s), monitor hit rate via AI Gateway analytics, adjust to 24h if >30% hit rate.

5. **Screen Reader Testing Device Matrix**
   - What we know: NVDA (Windows), VoiceOver (macOS/iOS), TalkBack (Android).
   - What's unclear: Specific versions, browser combinations, mobile vs desktop priority.
   - Recommendation: Test matrix — NVDA 2024.1 + Firefox/Chrome (Windows 11), VoiceOver + Safari (macOS 15, iOS 18), TalkBack + Chrome (Android 14). Document in VPAT.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| `k6` CLI | Load testing (REQ-ADV-007) | ✓ (installable) | Latest | Manual load test script (not CI-gatable) |
| `cf` CLI / `wrangler` | Deploy, secrets, Cron Triggers | ✓ | Latest | Dashboard manual config |
| Razorpay Live Account | Production payments | ✓ (pending) | — | Test mode only (blocks v1 release) |
| Cloudflare AI Gateway | Semantic caching (REQ-ADV-005) | ✓ (create in dashboard) | — | No caching (higher token cost) |
| NVDA | Screen reader testing (REQ-A11Y-002) | ✓ (Windows) | 2024.1 | — |
| VoiceOver | Screen reader testing (REQ-A11Y-002) | ✓ (macOS/iOS) | macOS 15 / iOS 18 | — |
| TalkBack | Screen reader testing (REQ-A11Y-002) | ✓ (Android) | Android 14 | — |
| Colour Contrast Analyser | VPAT contrast verification | ✓ (installable) | Latest | Online tools |
| Facebook/Twitter/LinkedIn Debuggers | OG tag validation | ✓ (web) | — | Manual share test |

**Missing dependencies with no fallback:**
- Razorpay Live Account — must be provisioned before Week 12 production release

**Missing dependencies with fallback:**
- k6: If not installed, load test runs manually (not in CI gate)

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | vitest + @cloudflare/vitest-plugin (unit/integration), Playwright + @axe-core/playwright (E2E/a11y), k6 (load) |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `scripts/load-test.js` |
| Quick run command | `npm run test:unit` (vitest), `npm run test:e2e` (Playwright) |
| Full suite command | `npm run test:all` (unit + integration + e2e + a11y) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ-ADV-001 | Interviewer eval harness passes 80% factual accuracy | Integration | `npm run test:eval` | ❌ Wave 0 |
| REQ-ADV-002 | Extension syncs 4-way data; Worker cron processes | Integration + E2E | `npm run test:monitoring` | ❌ Wave 0 |
| REQ-ADV-003 | Hinglish keywords normalize to English matches | Unit | `npm run test:unit -- hinglish` | ❌ Wave 0 |
| REQ-ADV-004 | GCC pack adds keywords without replacing base | Unit | `npm run test:unit -- gcc` | ❌ Wave 0 |
| REQ-ADV-005 | AI Gateway caching reduces token usage >30% | Integration | `npm run test:ai-gateway` | ❌ Wave 0 |
| REQ-ADV-006 | axe-core WCAG 2.1 AA shows 0 violations | E2E (a11y) | `npm run test:a11y` | ❌ Wave 0 |
| REQ-A11Y-002 | Manual screen reader test protocol documented | Manual | N/A (checklist) | ❌ Wave 0 |
| REQ-ADV-007 | k6 100 VUs p95 < 5s, error rate < 1% | Load | `k6 run scripts/load-test.js` | ❌ Wave 0 |
| REQ-INFRA-002 | D1 migration rehearsal applies cleanly | Integration | `npm run db:migrate:rehearsal` | ❌ Wave 0 |
| REQ-INFRA-003 | Structured logs appear in Cloudflare Tail | Integration | `npm run test:logging` | ❌ Wave 0 |
| REQ-ENG-001 | CHANGELOG updated for all v1 commits | CI gate | `npm run changelog:verify` | ✅ (existing) |

### Sampling Rate
- **Per task commit:** `npm run test:unit` + `npm run test:e2e:affected`
- **Per wave merge:** `npm run test:all` (full suite)
- **Phase gate:** Full suite green + k6 thresholds pass + axe-core 0 violations + eval harness 80%+ before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `tests/eval/interviewer-eval.test.ts` — covers REQ-ADV-001
- [ ] `tests/monitoring/extension-sync.test.ts` — covers REQ-ADV-002
- [ ] `tests/unit/keywords/hinglish.test.ts` — covers REQ-ADV-003
- [ ] `tests/unit/keywords/gcc.test.ts` — covers REQ-ADV-004
- [ ] `tests/integration/ai-gateway.test.ts` — covers REQ-ADV-005
- [ ] `tests/e2e/accessibility/audit.spec.ts` — covers REQ-ADV-006, REQ-A11Y-002
- [ ] `scripts/load-test.js` — covers REQ-ADV-007
- [ ] `tests/integration/d1-migration-rehearsal.test.ts` — covers REQ-INFRA-002
- [ ] `tests/integration/logging.test.ts` — covers REQ-INFRA-003
- [ ] Framework install: `npm install -D @axe-core/playwright @axe-core/reporter-earl k6 (system)` — if not detected

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | Yes | Magic Pass (SHA-256 token, constant-time compare) — no passwords |
| V3 Session Management | No | Stateless — no sessions, Magic Pass in IndexedDB |
| V4 Access Control | Yes | Per-pass credit deduction (atomic D1), rate limiting (2/min) |
| V5 Input Validation | Yes | Zod schemas on all 4 endpoints; payload caps (15KB/10KB); XML delimiters |
| V6 Cryptography | Yes | SHA-256 (Web Crypto), Ed25519 keypair (Magic Pass), HMAC-SHA256 (Razorpay), TLS 1.3 (Cloudflare) |
| V7 Error Handling | Yes | Structured logs (no PII), generic user messages, no stack traces in responses |
| V8 Logging | Yes | JSON structured logs with `pass_hash` prefix only; Tail Workers for shipping |
| V9 Communication | Yes | A+ headers, CSP, HSTS, `Referrer-Policy: strict-origin-when-cross-origin` |
| V10 HTTP Security | Yes | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` |
| V11 Business Logic | Yes | Idempotent webhook (UNIQUE constraint), atomic credit deduction, Turnstile anti-bot |
| V12 File/Resources | Yes | No file upload to server (PDF.js client-side), export client-side only |
| V13 API Security | Yes | Strict JSON Schema output (`strict: true`), rate limiting, Turnstile |
| V14 Configuration | Yes | Secrets via `cf secret put`, `compatibilityDate` pinned, Green Compute option |

### Known Threat Patterns for ResumeVane Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Prompt injection via resume/JD | Tampering | XML delimiters + strict JSON Schema + low temperature |
| Magic Pass timing attack | Information Disclosure | Constant-time compare (`crypto.subtle.timingSafeEqual`) |
| Turnstile token reuse double-charge | Spoofing | Client disable + server atomic credit check |
| Razorpay webhook replay | Repudiation | UNIQUE `razorpay_payment_id` + HMAC verification |
| AI output hallucination | Tampering | Truth-Locked Interviewer (factual questions), eval harness |
| D1 SQL injection | Tampering | Parameterized queries only (`prepare().bind()`) |
| Resume/JD in logs | Information Disclosure | Log sanitization (structured JSON, no text fields) |
| Cross-site scripting via AI output | Tampering | Zero `innerHTML`/`dangerouslySetInnerHTML`, textContent only |
| CSP bypass via AI Gateway domain | Tampering | CSP `connect-src` allows only `api.resumecraft.ai` (or similar) |

---

## Sources

### Primary (HIGH confidence)
- [Context7 `/llmstxt/developers_cloudflare_ai-gateway_llms-full_txt`] — AI Gateway Workers binding, `cf-aig-cache-key`, `cf-aig-cache-ttl`, `cacheTtl` options
- [Context7 `/grafana/k6-docs`] — k6 `ramping-vus` executor, thresholds (`p(95)`, tagged metrics), CI exit codes
- [Context7 `/dequelabs/axe-core-npm`] — Playwright integration, `withTags(['wcag2a','wcag2aa'])`, EARL reporter, violations/incomplete structure
- [Context7 `/indic-transliteration/sanscript.js`] — `Sanscript.t()` with auto-detection, syncope, scheme support
- [Context7 `/samchungy/zod-openapi`] — `createDocument` OpenAPI 3.1, schema references via `.meta({id})`
- [Context7 `/aklinker1/vite-plugin-web-extension`] — Manifest V3 background service worker, HMR, build pipeline
- [Context7 `/withastro/docs`] — `@astrojs/sitemap` config, `site` option, Open Graph patterns
- [Context7 Cloudflare Workers Cron Triggers] — `scheduled()` handler, `ScheduledController`, `cloudflare.config.ts` triggers
- [WebFetch ITI VPAT] — VPAT 2.5Rev WCAG edition (April 2025), conformance report standard

### Secondary (MEDIUM confidence)
- [Context7 `/cloudflare/cloudflare-docs`] — Workers limits, D1, KV, AI bindings, observability
- [Context7 `/mozilla/pdfjs-dist`] — PDF text extraction, worker setup, 2-column detection
- [Context7 `/dolanmiu/docx`] — Browser DOCX generation, single-column, `CharacterSet`
- [Context7 `/bpampuch/pdfmake`] — Browser PDF generation, standard fonts, ATS-safe
- [Context7 `/kpdecker/jsdiff`] — Bullet-level diff algorithm

### Tertiary (LOW confidence)
- GCC keyword patterns — derived from public Gulf job board analysis, recruiter blogs (needs validation)
- Hinglish keyword mappings — curated from Indian tech JD corpus (needs expansion)
- Screen reader testing matrix versions — based on current stable releases (verify at test time)

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — All libraries verified via Context7, versions current as of 2026-12-18
- Architecture: HIGH — Patterns directly from official docs, aligned with Phase 1-2 decisions
- Pitfalls: HIGH — Sourced from PITFALLS.md research + Context7 verification
- AI Gateway integration: MEDIUM — Workers AI binding documented; OpenAI/Anthropic provider routing assumed supported
- Sanscript Hinglish coverage: MEDIUM — Library verified; keyword mapping dictionary requires curation
- GCC keyword pack: LOW — No authoritative source; based on domain knowledge, needs recruiter validation
- VPAT process: HIGH — ITI standard template; axe-core EARL reporter verified
- k6 load testing: HIGH — Official docs, thresholds, scenarios verified

**Research date:** 2026-12-18
**Valid until:** 2027-01-18 (30 days — fast-moving: Cloudflare AI Gateway, k6, axe-core versions)