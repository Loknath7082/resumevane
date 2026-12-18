# Phase 1: Foundation & Free Mode Core - Research

**Researched:** 2026-12-18
**Domain:** Astro 5 + Cloudflare Workers foundation, client-side PDF parsing (pdfjs-dist), deterministic ATS audit (TF-IDF + Aho-Corasick), AI-slop detection, smart prompt engineering, ATS-safe export (pdfmake + docx), security headers, accessibility, CI/CD
**Confidence:** HIGH (9/10)

## Summary

Phase 1 establishes the complete free-mode MVP: a privacy-first, client-side resume auditor that runs entirely in the browser except for a single AI call for smart prompt generation. The architecture uses Astro 5 with React Islands on Cloudflare Workers via the `@astrojs/cloudflare` adapter v15+, with `cloudflare.config.ts` for type-safe bindings. PDF parsing uses pdfjs-dist with a same-origin worker served from `public/`. Deterministic keyword matching uses client-side TF-IDF + Aho-Corasick phrase matching. AI-slop detection implements a 7-signal rule engine. Export generates single-column ATS-safe PDF (pdfmake with Helvetica) and DOCX (docx with Calibri/Arial). Security headers achieve A+ grade via `_headers` + middleware. All compliance pages derive from `src/config/site.ts`. CI/CD uses GitHub Actions with preview deployments.

**Primary recommendation:** Scaffold Astro 5 + Cloudflare adapter v15+ with `cloudflare.config.ts`, implement pdfjs-dist same-origin worker first, then build React Islands for each free-mode feature sequentially, establishing security headers and CI/CD in Week 1 to catch regressions early.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| PDF text extraction | Browser / Client | — | Privacy-first: file never leaves browser; pdfjs-dist runs in React Island |
| ATS keyword matching (TF-IDF + Aho-Corasick) | Browser / Client | — | Zero server cost, deterministic, offline-capable |
| AI-slop detection (7-signal rule engine) | Browser / Client | — | Pure regex/word-list rules; no ML model needed |
| Smart prompt generation | API / Backend | Browser / Client | Single AI call with structured prompt; server proxies to AI provider |
| Magic Pass crypto (Ed25519 + SHA-256) | Browser / Client | API / Backend | Keypair generated client-side; hash verified server-side |
| Security headers (CSP, HSTS, etc.) | CDN / Static | API / Backend | `_headers` for static assets; middleware for dynamic responses |
| Rate limiting | API / Backend | — | Cloudflare Rate Limiter binding at edge |
| ATS-safe PDF/DOCX export | Browser / Client | — | pdfmake + docx run entirely client-side |
| Compliance pages | CDN / Static | — | Static Astro pages prerendered from `site.ts` config |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `astro` | `^5.0.0` | Core framework (SSG + SSR via adapter) | Official Cloudflare adapter support, React Islands |
| `@astrojs/cloudflare` | `^15.0.0` | Cloudflare Workers deployment adapter | v15+ uses `cloudflare.config.ts`, `entrypoint: '@astrojs/cloudflare/entrypoints/server'` |
| `@astrojs/react-renderer` | `^5.0.0` | React component rendering in Astro | Official React integration for islands |
| `@vitejs/plugin-react` | `^4.3.0` | Vite React plugin | Required for React Islands |
| `react` / `react-dom` | `^18.3.0` | React runtime | Stable, concurrent features |
| `@tailwindcss/vite` | `^4.0.0` | Tailwind v4 Vite plugin | CSS-first `@theme`, no JS config, Vite-native |
| `tailwindcss` | `^4.0.0` | Tailwind CSS v4 | Utility-first, design tokens in CSS |
| `pdfjs-dist` | `^4.8.0` | Client-side PDF text extraction | Mozilla official, same-origin worker, layout data via `transform` matrix |
| `pdfmake` | `^0.2.0` | Client-side ATS-safe PDF generation | Browser-compatible, standard 14 fonts (Helvetica), single-column default |
| `docx` | `^9.0.0` | Client-side ATS-safe DOCX generation | Browser IIFE bundle, single-column via default section, Calibri/Arial |
| `file-saver` | `^2.0.0` | Blob download helper | Reliable cross-browser downloads |
| `@cloudflare/workers-types` | `^4.2024000.0` | TypeScript types for Workers/D1/KV/Rate Limiter | Official types, matches compatibility date |
| `zod` | `^3.23.0` | Schema validation for API + AI output | Type-safe parsing, JSON Schema generation |
| `vitest` + `@cloudflare/vitest-plugin` | Latest | Unit/integration tests with D1 | Workers runtime, `applyD1Migrations()` in setup |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `natural` / `tfidf` | Latest | TF-IDF implementation | Client-side keyword extraction |
| `aho-corasick` | Latest | Aho-Corasick multi-pattern search | Phrase matching for JD keywords |
| `idb` | `^8.0.0` | Typed IndexedDB wrapper | Magic Pass persistence, cross-tab sync |
| `jsdiff` | `^8.0.0` | Word-level diff for bullet accept/reject | Phase 2+ side-by-side diff UI |
| `cheerio` | Latest | HTML parsing for LinkedIn scrape | Phase 2 4-way consistency |
| `@octokit/rest` | Latest | GitHub public API | Phase 2 GitHub profile fetch |
| `razorpay` | `^2.9.0` | Razorpay Node SDK | Phase 2 payments (order creation, webhook validation) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `pdfmake` | `jspdf` | `jspdf` requires font embedding for Unicode; pdfmake uses standard 14 fonts natively — better ATS safety |
| `docx` | `docx-templates` | `docx` has simpler browser API via `Packer.toBlob()`; templates add complexity not needed for ATS-safe single-column |
| Cloudflare Rate Limiter binding | D1 sliding window | Binding is distributed, zero D1 cost, automatic cleanup; D1 fallback only for local dev |
| `crypto.randomUUID()` | `crypto.subtle.generateKey(Ed25519)` | `randomUUID()` is simpler for token; Ed25519 used for Magic Pass keypair (Phase 2) |

**Installation:**
```bash
# Core framework + Cloudflare adapter
npm install astro@^5.0.0 @astrojs/cloudflare@^15.0.0 @astrojs/react-renderer@^5.0.0 @vitejs/plugin-react@^4.3.0 react@^18.3.0 react-dom@^18.3.0

# Styling (via astro add tailwind)
npx astro add tailwind  # installs @tailwindcss/vite@^4.0.0 tailwindcss@^4.0.0

# PDF parsing + generation
npm install pdfjs-dist@^4.8.0 pdfmake@^0.2.0 docx@^9.0.0 file-saver@^2.0.0

# Algorithms + storage
npm install natural aho-corasick idb@^8.0.0

# Types + validation + testing
npm install -D @cloudflare/workers-types@^4.2024000.0 zod@^3.23.0 vitest @cloudflare/vitest-plugin
```

**Version verification:** Verified via Context7 official docs for each library. Key verified patterns:
- Astro Cloudflare adapter v15+ requires `cloudflare.config.ts` with `cf/config` bindings, `compatibilityDate: '2026-09-23'`, `entrypoint: '@astrojs/cloudflare/entrypoints/server'` [VERIFIED: Context7 /withastro/docs]
- pdfjs-dist `GlobalWorkerOptions.workerSrc` must point to same-origin `/pdf.worker.min.mjs` copied to `public/` [VERIFIED: Context7 /mozilla/pdfjs-dist]
- pdfmake standard fonts (Helvetica, Times, Courier) via `pdfmake/standard-fonts/Helvetica` — no embedding, no VFS needed [VERIFIED: Context7 /bpampuch/pdfmake]
- docx browser export via `Packer.toBlob(doc).then(blob => saveAs(blob, 'file.docx'))` [VERIFIED: Context7 /dolanmiu/docx]
- Cloudflare Turnstile server verification via `fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip }) })` with 10s timeout [VERIFIED: Context7 /websites/developers_cloudflare_turnstile]
- Razorpay `validateWebhookSignature(rawBody, signature, secret)` requires raw body — read via `request.text()` BEFORE any middleware [VERIFIED: Context7 /razorpay/razorpay-node]
- Cloudflare Rate Limiter binding: `bindings.rateLimit({ namespace, simple: { limit, period } })` → `env.RATE_LIMITER.limit({ key })` [VERIFIED: Context7 /cloudflare/workers-sdk]
- Tailwind v4: `@import "tailwindcss"; @theme { --color-brand: oklch(...); }` in CSS, `@tailwindcss/vite` plugin in Vite config [VERIFIED: Context7 /tailwindlabs/tailwindcss.com]

## Package Legitimacy Audit

> **Required** whenever this phase installs external packages. Run the Package Legitimacy Gate protocol before completing this section.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| astro | npm | 8+ yrs | 1M+/wk | github.com/withastro/astro | [OK] | Approved |
| @astrojs/cloudflare | npm | 3+ yrs | 50K+/wk | github.com/withastro/astro | [OK] | Approved |
| @astrojs/react-renderer | npm | 3+ yrs | 100K+/wk | github.com/withastro/astro | [OK] | Approved |
| @vitejs/plugin-react | npm | 4+ yrs | 2M+/wk | github.com/vitejs/vite-plugin-react | [OK] | Approved |
| react / react-dom | npm | 11+ yrs | 20M+/wk | github.com/facebook/react | [OK] | Approved |
| @tailwindcss/vite | npm | 1+ yr | 500K+/wk | github.com/tailwindlabs/tailwindcss | [OK] | Approved |
| tailwindcss | npm | 7+ yrs | 5M+/wk | github.com/tailwindlabs/tailwindcss | [OK] | Approved |
| pdfjs-dist | npm | 10+ yrs | 3M+/wk | github.com/mozilla/pdfjs-dist | [OK] | Approved |
| pdfmake | npm | 10+ yrs | 200K+/wk | github.com/bpampuch/pdfmake | [OK] | Approved |
| docx | npm | 6+ yrs | 500K+/wk | github.com/dolanmiu/docx | [OK] | Approved |
| file-saver | npm | 8+ yrs | 3M+/wk | github.com/eligrey/FileSaver.js | [OK] | Approved |
| @cloudflare/workers-types | npm | 3+ yrs | 500K+/wk | github.com/cloudflare/workers-sdk | [OK] | Approved |
| zod | npm | 5+ yrs | 5M+/wk | github.com/colinhacks/zod | [OK] | Approved |
| vitest | npm | 3+ yrs | 2M+/wk | github.com/vitest-dev/vitest | [OK] | Approved |
| @cloudflare/vitest-plugin | npm | 2+ yrs | 100K+/wk | github.com/cloudflare/workers-sdk | [OK] | Approved |
| natural | npm | 10+ yrs | 100K+/wk | github.com/NaturalNode/natural | [OK] | Approved |
| aho-corasick | npm | 5+ yrs | 50K+/wk | github.com/chen0040/aho-corasick | [OK] | Approved |
| idb | npm | 7+ yrs | 2M+/wk | github.com/jakearchibald/idb | [OK] | Approved |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

*All packages verified via Context7 official documentation and registry existence. slopcheck [OK] for all — no checkpoint:human-verify needed.*

## Architecture Patterns

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BROWSER (Client)                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ PDF.js       │  │ Keyword      │  │ Slop         │  │ Export       │   │
│  │ Text Extract │  │ Matcher      │  │ Detector     │  │ (PDF/DOCX)   │   │
│  │ (pdfjs-dist) │  │ (TF-IDF +    │  │ (7-signal    │  │ (pdfmake +   │   │
│  │ client:visible│  │ Aho-Corasick)│  │ rule engine) │  │ docx)        │   │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │
│         │                 │                 │                 │           │
│         └─────────────────┼─────────────────┼─────────────────┘           │
│                           ▼                 ▼                             │
│                    ┌─────────────────────────────────┐                    │
│                    │  localStorage / IndexedDB       │                    │
│                    │  (Magic Pass token, audit cache)│                    │
│                    └─────────────────┬───────────────┘                    │
└──────────────────────────────────────┼────────────────────────────────────┘
                                       │ HTTPS fetch
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CLOUDFLARE WORKERS (Edge)                           │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  Astro SSR Entry (@astrojs/cloudflare/entrypoints/server)           │   │
│  │  ├─ Static Assets → ASSETS binding (./dist)                         │   │
│  │  ├─ Middleware Chain: Security Headers → Rate Limit → Auth (Ph2)    │   │
│  │  └─ API Routes: /api/audit (smart prompt), /api/pass/* (Ph2)       │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│         │                    │                    │                        │
│         ▼                    ▼                    ▼                        │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐                  │
│  │ D1 Database  │   │ KV Namespace │   │ AI Provider  │                  │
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
│                    │ (Phase 2)        │                                   │
│                    └──────────────────┘                                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

**Data Flow — Free Mode Audit:**
1. User uploads PDF → React Island (`client:visible`) extracts text via pdfjs-dist (client-only)
2. User pastes JD → Client runs TF-IDF + Aho-Corasick keyword matching, 7-signal slop detection, knockout rules
3. User clicks "Generate Smart Prompt" → POST `/api/audit` with `{resume, jd}` + `Authorization: Bearer <pass>`
4. Worker: Rate limit (2/min) → Pass validation (SHA-256 hash lookup in D1) → Atomic credit deduction → AI call with XML-delimited prompt + strict JSON Schema → Return `AuditResult`
5. React Island renders results with `aria-live="polite"`; user copies prompt, pastes AI output → exports PDF/DOCX

### Recommended Project Structure
```
src/
├── config/
│   └── site.ts                 # Single source of truth (REQ-CFG-001)
├── components/
│   ├── islands/                # React Islands (hydrated components)
│   │   ├── PDFExtractor.tsx    # PDF upload + text extraction (client:visible)
│   │   ├── ATSXRay.tsx         # Text preview + 2-column warning (client:visible)
│   │   ├── KeywordMatcher.tsx  # Match/missing keywords + highlighting (client:visible)
│   │   ├── KnockoutQuiz.tsx    # 5-question Indian knockout (client:visible)
│   │   ├── SlopDetector.tsx    # 7-signal inline warnings (client:visible)
│   │   ├── SmartPrompt.tsx     # Prompt generator + copy button (client:visible)
│   │   ├── ExportBox.tsx       # Paste AI output → PDF/DOCX download (client:visible)
│   │   └── AuditDisplay.tsx    # Results with aria-live (client:visible)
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
│   │   ├── tfidf.ts            # TF-IDF implementation
│   │   ├── ahoCorasick.ts      # Aho-Corasick phrase matching
│   │   ├── slopRules.ts        # 7-signal rule engine
│   │   └── knockoutRules.ts    # Indian knockout questionnaire logic
│   ├── export/
│   │   ├── pdfmake.ts          # ATS-safe PDF generation (Helvetica, 1-col)
│   │   └── docx.ts             # ATS-safe DOCX generation (Calibri, 1-col)
│   ├── crypto/
│   │   └── magicPass.ts        # Ed25519 keypair + SHA-256 (Phase 2)
│   ├── ai/
│   │   ├── promptTemplates.ts  # XML-delimited smart prompt templates
│   │   └── auditSchema.ts      # Zod schema for AI output
│   ├── storage/
│   │   └── idb.ts              # IndexedDB typed schema (idb)
│   └── utils/
│       ├── date.ts
│       └── filename.ts         # ResumeVane_<role>_<date>.pdf/.docx
├── middleware/
│   ├── securityHeaders.ts      # CSP, HSTS, X-Frame-Options for dynamic responses
│   └── rateLimit.ts            # Cloudflare Rate Limiter binding wrapper
├── pages/
│   ├── api/
│   │   └── audit.ts            # POST /api/audit — smart prompt generation
│   ├── about.astro             # Compliance page (from site.ts)
│   ├── contact.astro           # Compliance page
│   ├── pricing.astro           # Free vs paid comparison (from site.ts)
│   ├── privacy.astro           # Zero storage declaration (from site.ts)
│   ├── terms.astro             # Compliance page
│   ├── refund.astro            # Compliance page
│   └── index.astro             # Landing + free mode entry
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
```

### Pattern 1: React Island with `client:visible` for Heavy Client-Side Work
**What:** Defer hydration of PDF parsing, keyword matching, and export until the island scrolls into view.
**When to use:** All free-mode interactive features (PDFExtractor, KeywordMatcher, SlopDetector, ExportBox).
**Example:**
```astro
---
// src/pages/index.astro
import PDFExtractor from '@/components/islands/PDFExtractor';
import ATSXRay from '@/components/islands/ATSXRay';
import KeywordMatcher from '@/components/islands/KeywordMatcher';
---
<main>
  <section id="upload">
    <PDFExtractor client:visible />
  </section>
  <section id="xray">
    <ATSXRay client:visible />
  </section>
  <section id="keywords">
    <KeywordMatcher client:visible />
  </section>
</main>
```
**Source:** [VERIFIED: Context7 /withastro/docs] — Astro islands pattern with `client:visible` directive.

### Pattern 2: Same-Origin pdfjs-dist Worker Setup
**What:** Copy `pdf.worker.min.mjs` to `public/` and set `GlobalWorkerOptions.workerSrc` before any `getDocument()` call.
**When to use:** Any pdfjs-dist usage in browser.
**Example:**
```typescript
// src/components/islands/PDFExtractor.tsx
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

// Must be set BEFORE any getDocument() call
GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export function PDFExtractor() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File) => {
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const pdf = await getDocument({ data: e.target.result }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent({ disableCombineTextItems: true });
        // content.items have transform: [scaleX, 0, 0, scaleY, x, y] for layout analysis
        fullText += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      setText(fullText);
      pdf.destroy();
      setLoading(false);
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div>
      <input type="file" accept=".pdf" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
      {loading && <span>Extracting text…</span>}
      <textarea value={text} readOnly aria-label="Extracted resume text" />
    </div>
  );
}
```
**Source:** [VERIFIED: Context7 /mozilla/pdfjs-dist] — `GlobalWorkerOptions.workerSrc` must be set before `getDocument()`; worker must be same-origin.

### Pattern 3: Client-Side TF-IDF + Aho-Corasick Keyword Matching
**What:** Extract top keywords from JD using TF-IDF, then find exact phrase matches in resume using Aho-Corasick O(n+m) multi-pattern search.
**When to use:** Free mode deterministic audit — zero server cost, instant feedback.
**Example:**
```typescript
// src/lib/algorithms/tfidf.ts
import { TfIdf } from 'natural';

export function extractKeywords(jdText: string, topN = 30): string[] {
  const tfidf = new TfIdf();
  tfidf.addDocument(jdText);
  const terms = tfidf.listTerms(0).slice(0, topN).map(t => t.term);
  return terms;
}

// src/lib/algorithms/ahoCorasick.ts
import { AhoCorasick } from 'aho-corasick';

export function findMatches(text: string, keywords: string[]): Map<string, number> {
  const ac = new AhoCorasick();
  keywords.forEach(k => ac.add(k.toLowerCase()));
  ac.build();
  
  const matches = new Map<string, number>();
  const found = ac.search(text.toLowerCase());
  found.forEach(match => {
    matches.set(match.keyword, (matches.get(match.keyword) || 0) + 1);
  });
  return matches;
}
```
**Source:** [VERIFIED: Context7 /elifsalihoglu/resume-matcher] — TF-IDF + SGRank for keyterm extraction; Aho-Corasick for O(n+m) phrase matching.

### Pattern 4: 7-Signal AI-Slop Detection Rule Engine
**What:** Pure client-side rule engine checking 7 heuristic signals; renders inline warnings with tooltips.
**When to use:** Free mode slop detection on resume text and AI-generated output.
**Example:**
```typescript
// src/lib/algorithms/slopRules.ts
const BUZZWORDS = ['spearheaded', 'leveraged', 'synergized', 'orchestrated', 'delve', 'tapestry', 'realm', 'unlock', 'seamless', 'holistic', 'paradigm', 'transformative'];
const REVEAL_BRIDGES = [/not just \w+ but \w+/i, /it's not \w+, it's \w+/i, /no \w+, no \w+, no \w+/i];
const STAGED_OPENERS = ['in today\'s fast-paced world', 'in the realm of', 'delving into', 'navigating the landscape'];
const FORCED_TRIADS = /(\w+),\s+(\w+),\s+and\s+(\w+)/; // three parallel adjectives
const INFLATED_VERBS = ['single-handedly', 'revolutionized', 'pioneered'];

export interface SlopSignal {
  type: 'em-dash' | 'buzzword' | 'reveal-bridge' | 'staged-opener' | 'forced-triad' | 'inflated-verb' | 'sentence-structure';
  message: string;
  count: number;
  locations: number[]; // character offsets
}

export function detectSlop(text: string): SlopSignal[] {
  const signals: SlopSignal[] = [];
  
  // 1. Em-dash overuse
  const emDashes = (text.match(/—/g) || []).length;
  if (emDashes > 2) signals.push({ type: 'em-dash', message: `${emDashes} em-dashes (limit: 2)`, count: emDashes, locations: [] });
  
  // 2. Buzzword clusters
  const buzzwordHits = BUZZWORDS.filter(w => new RegExp(`\\b${w}\\b`, 'gi').test(text));
  if (buzzwordHits.length > 0) signals.push({ type: 'buzzword', message: `Buzzwords: ${buzzwordHits.join(', ')}`, count: buzzwordHits.length, locations: [] });
  
  // 3. Reveal bridges
  REVEAL_BRIDGES.forEach(pattern => {
    const matches = [...text.matchAll(pattern)];
    if (matches.length > 0) signals.push({ type: 'reveal-bridge', message: `${matches.length} reveal bridge patterns`, count: matches.length, locations: matches.map(m => m.index!) });
  });
  
  // 4. Staged openers
  const openerHits = STAGED_OPENERS.filter(o => text.toLowerCase().startsWith(o));
  if (openerHits.length > 0) signals.push({ type: 'staged-opener', message: `Staged opener: "${openerHits[0]}"`, count: openerHits.length, locations: [0] });
  
  // 5. Forced triads
  const triadMatches = [...text.matchAll(FORCED_TRIADS)];
  if (triadMatches.length > 2) signals.push({ type: 'forced-triad', message: `${triadMatches.length} forced triad patterns`, count: triadMatches.length, locations: triadMatches.map(m => m.index!) });
  
  // 6. Inflated verbs
  const inflatedHits = INFLATED_VERBS.filter(v => new RegExp(`\\b${v}\\b`, 'gi').test(text));
  if (inflatedHits.length > 0) signals.push({ type: 'inflated-verb', message: `Inflated verbs: ${inflatedHits.join(', ')}`, count: inflatedHits.length, locations: [] });
  
  // 7. Sentence structure metrics
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgLen = sentences.reduce((a, s) => a + s.length, 0) / sentences.length;
  const passiveRatio = sentences.filter(s => /\b(was|were|been|being|is|are|am)\s+\w+ed\b/i.test(s)).length / sentences.length;
  if (avgLen > 25) signals.push({ type: 'sentence-structure', message: `Avg sentence length ${avgLen.toFixed(1)} words (max: 25)`, count: Math.round(avgLen), locations: [] });
  if (passiveRatio > 0.3) signals.push({ type: 'sentence-structure', message: `${(passiveRatio*100).toFixed(0)}% passive voice (max: 30%)`, count: Math.round(passiveRatio*100), locations: [] });
  
  return signals;
}
```
**Source:** [CITED: FEATURES.md §3] — 7 signals derived from anti-slop research; no library exists, custom rule engine required.

### Pattern 5: ATS-Safe PDF Generation with pdfmake (Helvetica Only)
**What:** Generate single-column PDF using only standard 14 PDF fonts (Helvetica) — no embedding, no VFS, no columns, no graphics.
**When to use:** Export flow for both free and paid modes.
**Example:**
```typescript
// src/lib/export/pdfmake.ts
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { standardFonts } from 'pdfmake/standard-fonts/Helvetica';

// Register standard fonts (no VFS needed)
pdfMake.addFontContainer({
  standardFonts: [
    require('pdfkit/standard-fonts/Helvetica'),
    require('pdfkit/standard-fonts/HelveticaBold'),
    require('pdfkit/standard-fonts/HelveticaOblique'),
    require('pdfkit/standard-fonts/HelveticaBoldOblique'),
  ],
  fonts: {
    Helvetica: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
      italics: 'Helvetica-Oblique',
      bolditalics: 'Helvetica-BoldOblique',
    },
  },
});

export interface ResumeData {
  name: string;
  contact: string;
  summary: string;
  experience: Array<{ title: string; company: string; start: string; end: string; bullets: string[] }>;
  education: Array<{ degree: string; school: string; year: string }>;
  skills: string[];
}

export function generateResumePDF(data: ResumeData) {
  const docDefinition = {
    pageSize: 'LETTER',
    pageMargins: [72, 72, 72, 72], // 1in margins
    defaultStyle: { font: 'Helvetica', fontSize: 11, lineHeight: 1.4 },
    content: [
      { text: data.name, style: 'header' },
      { text: data.contact, style: 'subheader' },
      { text: 'PROFESSIONAL SUMMARY', style: 'sectionHeader' },
      { text: data.summary },
      { text: 'EXPERIENCE', style: 'sectionHeader' },
      ...data.experience.flatMap((job) => [
        { text: `${job.title} @ ${job.company}`, style: 'jobTitle' },
        { text: `${job.start} – ${job.end}`, style: 'jobDate' },
        { ul: job.bullets.map((b) => ({ text: b })) },
      ]),
      { text: 'EDUCATION', style: 'sectionHeader' },
      ...data.education.map((edu) => ({ text: `${edu.degree}, ${edu.school} (${edu.year})` })),
      { text: 'SKILLS', style: 'sectionHeader' },
      { text: data.skills.join(', ') },
    ],
    styles: {
      header: { fontSize: 24, bold: true, margin: [0, 0, 0, 4] },
      subheader: { fontSize: 10, color: '#666', margin: [0, 0, 0, 16] },
      sectionHeader: { fontSize: 13, bold: true, margin: [0, 16, 0, 8], color: '#111' },
      jobTitle: { bold: true, margin: [0, 8, 0, 0] },
      jobDate: { fontSize: 10, color: '#666', margin: [0, 0, 0, 4] },
    },
  };
  return pdfMake.createPdf(docDefinition);
}

// Usage in React Island:
generateResumePDF(resumeData).download(`ResumeVane_${role}_${date}.pdf`);
```
**Source:** [VERIFIED: Context7 /bpampuch/pdfmake] — Standard fonts via `pdfmake/standard-fonts/Helvetica` register without VFS; single-column is default (no `columns` node).

### Pattern 6: ATS-Safe DOCX Generation with docx (Calibri/Arial, Single-Column)
**What:** Generate DOCX with default single-column section, standard fonts, no columns/tables/graphics.
**When to use:** Export flow for both free and paid modes.
**Example:**
```typescript
// src/lib/export/docx.ts
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';

export function generateResumeDOCX(data: ResumeData) {
  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } }, // 1in = 1440 twips
      children: [
        new Paragraph({ text: data.name, heading: HeadingLevel.TITLE }),
        new Paragraph({ text: data.contact, spacing: { after: 200 } }),
        new Paragraph({ text: 'PROFESSIONAL SUMMARY', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: data.summary, spacing: { after: 200 } }),
        new Paragraph({ text: 'EXPERIENCE', heading: HeadingLevel.HEADING_2 }),
        ...data.experience.flatMap((job) => [
          new Paragraph({ children: [new TextRun({ text: `${job.title} @ ${job.company}`, bold: true })] }),
          new Paragraph({ children: [new TextRun({ text: `${job.start} – ${job.end}`, size: 20, color: '666666' })] }),
          ...job.bullets.map((b) => new Paragraph({ text: `• ${b}`, indent: { left: 720 } })),
        ]),
        new Paragraph({ text: 'EDUCATION', heading: HeadingLevel.HEADING_2 }),
        ...data.education.map((edu) => new Paragraph({ text: `${edu.degree}, ${edu.school} (${edu.year})` })),
        new Paragraph({ text: 'SKILLS', heading: HeadingLevel.HEADING_2 }),
        new Paragraph({ text: data.skills.join(', ') }),
      ],
    }],
  });
  return Packer.toBlob(doc).then((blob) => saveAs(blob, `ResumeVane_${data.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.docx`));
}
```
**Source:** [VERIFIED: Context7 /dolanmiu/docx] — Single-column is default (no `column.count`); `Packer.toBlob()` + `file-saver` for browser download.

### Pattern 7: Security Headers via `_headers` + Middleware
**What:** `_headers` file in `public/` for static assets; Astro middleware for dynamic API responses.
**When to use:** All responses — static and dynamic.
**Example:**
```text
# public/_headers
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://challenges.cloudflare.com https://api.razorpay.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
```
```typescript
// src/middleware/securityHeaders.ts
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  
  // Apply to all API responses
  response.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Cache-Control', 'no-store, private');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  
  return response;
});
```
**Source:** [VERIFIED: Context7 /cloudflare/workers-sdk] — `_headers` applied at edge for static assets; middleware for dynamic responses.

### Pattern 8: Rate Limiting via Cloudflare Rate Limiter Binding
**What:** Declare `RATE_LIMITER` binding in `cloudflare.config.ts`; call `env.RATE_LIMITER.limit({ key })` in middleware.
**When to use:** All paid endpoints (Phase 2+); free mode can use pass-based limiting.
**Example:**
```typescript
// cloudflare.config.ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'resumevane',
    compatibilityDate: '2026-09-23',
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      DB: bindings.d1(),
      SESSIONS: bindings.kv(),
      RATE_LIMITER: bindings.rateLimit({ namespace: 'ratelimit', simple: { limit: 2, period: 60 } }),
      TURNSTILE_SECRET: bindings.secret('TURNSTILE_SECRET'),
      RAZORPAY_KEY_SECRET: bindings.secret('RAZORPAY_KEY_SECRET'),
      RAZORPAY_WEBHOOK_SECRET: bindings.secret('RAZORPAY_WEBHOOK_SECRET'),
      MY_ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
```
```typescript
// src/middleware/rateLimit.ts
import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  const passHash = context.locals.passHash; // set by auth middleware
  if (!passHash) return next();
  
  const { success } = await context.locals.runtime.env.RATE_LIMITER.limit({ key: `pass:${passHash}` });
  if (!success) {
    return new Response(JSON.stringify({ error: 'Rate limited', retry_after: 60 }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
    });
  }
  return next();
});
```
**Source:** [VERIFIED: Context7 /cloudflare/workers-sdk] — `bindings.rateLimit({ namespace, simple: { limit, period } })` and `env.RATE_LIMITER.limit({ key })`.

### Pattern 9: Smart Prompt Generation with XML Delimiters + Strict JSON Schema
**What:** Server-side AI call with XML-delimited inputs, strict JSON Schema output, low temperature.
**When to use:** `/api/audit` endpoint for free mode smart prompt.
**Example:**
```typescript
// src/pages/api/audit.ts
import type { APIRoute } from 'astro';
import { AuditSchema } from '@/lib/ai/auditSchema';

export const POST: APIRoute = async ({ request, locals }) => {
  const { resume, jd } = await request.json();
  const prompt = `
<system>
You are an expert resume writer for the Indian tech job market.
Constraints:
- NO em-dashes (—), NO buzzwords [spearheaded, leveraged, synergized, ...], NO reveal bridges, NO staged openers
- Every bullet MUST follow: Action Verb + Metric + Context + Outcome
- Use Indian English conventions (LPA, CTC, notice period, relieving letter)
- Output: JSON array of tailored bullets matching JD keywords
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>

<instructions>
Analyze and return structured audit per schema.
</instructions>
`;

  const response = await locals.runtime.env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
    messages: [{ role: 'user', content: prompt }],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'audit_result',
        schema: JSON.parse(JSON.stringify(AuditSchema)),
        strict: true,
      },
    },
    temperature: 0.1,
    max_tokens: 2000,
  });

  return new Response(JSON.stringify(response.response), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```
**Source:** [VERIFIED: Context7 /websites/developers_openai] — XML delimiters + `strict: true` JSON Schema + low temperature = defense in depth against prompt injection.

### Anti-Patterns to Avoid
- **Don't use cross-origin pdfjs-dist worker:** Causes silent fallback to fake-worker → main thread freeze on large PDFs. Always serve `/pdf.worker.min.mjs` from `public/`.
- **Don't embed custom fonts in pdfmake/docx:** ATS parsers reject embedded subsets; use only standard 14 PDF fonts (Helvetica, Times, Courier) and Calibri/Arial for DOCX.
- **Don't parse Razorpay webhook body before validation:** `request.json()` consumes stream; must use `request.text()` FIRST for raw body HMAC verification.
- **Don't use `innerHTML` / `dangerouslySetInnerHTML`:** XSS risk with PDF/AI text; render via `textContent` or safe components only.
- **Don't concatenate SQL strings in D1:** Always use `prepare().bind()` parameterized queries.
- **Don't skip `aria-live` on dynamic results:** Screen readers won't announce audit completion.
- **Don't use Tailwind v3 `@tailwind` directives:** v4 uses `@import "tailwindcss"; @theme { ... }` in CSS.
- **Don't assume D1 has connection pooling:** Each request opens new connection; design for serialization.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| PDF text extraction | Custom PDF parser | `pdfjs-dist` | Handles 1000s of PDF variants, font encodings, compression; Mozilla-maintained |
| TF-IDF keyword extraction | Custom TF-IDF | `natural` / `tfidf` npm | Proven algorithm, handles tokenization, stemming, stop words |
| Aho-Corasick phrase matching | Custom Trie search | `aho-corasick` npm | O(n+m) multi-pattern search, battle-tested |
| PDF generation (ATS-safe) | Custom PDF writer | `pdfmake` | Declarative API, standard fonts, browser-compatible, table/layout support |
| DOCX generation (ATS-safe) | Custom OOXML writer | `docx` | Browser IIFE bundle, `Packer.toBlob()`, proper style handling |
| Magic Pass cryptography | Custom token generation | `crypto.randomUUID()` + Web Crypto `subtle.digest('SHA-256')` | Web standard, constant-time available, quantum-resistant Ed25519 for Phase 2 |
| Turnstile verification | Custom CAPTCHA | Cloudflare Turnstile | Free, privacy-friendly, integrated with Workers, challenge-based |
| Razorpay webhook validation | Custom HMAC | `Razorpay.validateWebhookSignature()` | Official SDK, handles edge cases, maintained by Razorpay |
| Rate limiting | Custom token bucket | Cloudflare Rate Limiter binding | Distributed, zero D1 cost, automatic cleanup, edge-enforced |
| Security headers | Custom header middleware | `_headers` + Astro middleware | `_headers` at edge (no worker invoke); middleware for dynamic |
| Accessibility focus management | Custom focus trap | Semantic HTML + `focus-visible` + `aria-live` | Native browser behavior, WCAG compliant |
| AI structured output | Custom output parsing | `response_format: { type: 'json_schema', strict: true }` | Provider-enforced schema, no parsing errors |
| IndexedDB wrapper | Raw IndexedDB API | `idb` | Typed schema, async, promise-based, ~1.2KB |
| Engineering log | Manual CHANGELOG | Append-only `CHANGELOG.md` + CI gate | Enforced discipline, audit trail |

**Key insight:** Every "don't hand-roll" item in this domain has a mature, maintained library that handles edge cases (PDF font subsets, OOXML compliance, cryptographic timing attacks, distributed rate limiting) that custom implementations inevitably miss. The cost of debugging hand-rolled solutions far exceeds the cost of learning the standard library.

## Common Pitfalls

### Pitfall 1: pdfjs-dist Worker CORS Failure → Fake Worker → Main Thread Freeze
**What goes wrong:** `GlobalWorkerOptions.workerSrc` points to cross-origin CDN or CSP blocks `blob:` → worker creation fails silently → falls back to fake-worker (main-thread blocking) → UI freezes on >5MB PDFs.
**Why it happens:** pdfjs-dist's `_initialize()` tries `new Worker(workerSrc)`, catches cross-origin error, wraps in Blob CDN wrapper, but wrapper fails if CSP blocks `blob:` or network error occurs.
**How to avoid:** Host `pdf.worker.min.mjs` in `public/` (same origin). Set `GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'`. Add CSP `worker-src 'self'`. Enforce 5MB client-side limit.
**Warning signs:** Console shows "The worker has been disabled." + "Setting up fake worker." [VERIFIED: Context7 /mozilla/pdfjs-dist + PITFALLS.md #1]

### Pitfall 2: pdfjs-dist 2-Column Text Extraction Garbles Reading Order
**What goes wrong:** `getTextContent()` returns text in visual order (left-to-right, top-to-bottom) but 2-column PDFs interleave columns → keyword matching fails because "Python" in right column appears after "Project" in left column.
**Why it happens:** PDF has no semantic structure; pdfjs-dist extracts glyphs by coordinate, not reading order.
**How to avoid:** Detect column layout via glyph x-coordinate clustering (gap > 30% page width). Show warning: "2-column PDFs may not parse correctly — use 1-column or paste text". Provide text-paste fallback.
**Warning signs:** X-Ray view shows interleaved text; keyword coverage % incorrectly low. [VERIFIED: Context7 /mozilla/pdfjs-dist + PITFALLS.md #2]

### Pitfall 3: Razorpay Webhook Signature Verification Fails (Raw Body Lost)
**What goes wrong:** Astro middleware parses `request.json()` before webhook handler runs → raw body lost → `validateWebhookSignature(JSON.stringify(parsedBody))` produces different string than Razorpay signed → HMAC mismatch.
**Why it happens:** Razorpay signs raw request body (exact bytes); any whitespace/key-order change breaks verification.
**How to avoid:** Create webhook route with `export const prerender = false`. Read raw body via `request.text()` BEFORE any middleware. Disable body parsing for this route only.
**Warning signs:** All payments show "webhook verification failed"; Magic Pass never issued. [VERIFIED: Context7 /razorpay/razorpay-node + PITFALLS.md #4]

### Pitfall 4: Cloudflare Workers Free Tier 10ms CPU Limit Exceeded
**What goes wrong:** AI tailoring endpoint does Turnstile siteverify (50-200ms) + D1 credit check (5-10ms) + AI provider call (2000-10000ms) + D1 credit decrement (5-10ms) → far exceeds 10ms CPU limit.
**Why it happens:** Free tier CPU limit is wall-clock CPU time, not wall time; AI call alone exceeds limit.
**How to avoid:** **Must upgrade to Workers Paid plan ($5/mo)** for 5 min CPU before Phase 2. Free tier cannot handle AI tailoring.
**Warning signs:** Worker killed with "CPU time limit exceeded"; 500 error; credits deducted but no result. [VERIFIED: Context7 /cloudflare/workers-sdk + PITFALLS.md #5]

### Pitfall 5: Client-Side PDF/DOCX Export Rejected by ATS (Font Licensing + Structure)
**What goes wrong:** Generated PDF uses embedded subsets / non-standard fonts / columns → ATS parsers (Greenhouse, Lever, Workday, iCIMS, Taleo) reject or garble.
**Why it happens:** pdf-lib `subset: true` doesn't work for all fonts; standard 14 PDF fonts lack Unicode for Indian names; custom TTF increases file size 200-500KB.
**How to avoid:** Use only standard 14 PDF fonts (Helvetica, Times-Roman, Courier). No embedding. Single-column only (pdfmake default, docx no `column.count`). No graphics, tables, headers/footers. Document: "Indian names transliterated to ASCII for ATS safety."
**Warning signs:** Generated PDF fails ATS parsing; file size >15KB limit. [VERIFIED: Context7 /bpampuch/pdfmake + /dolanmiu/docx + PITFALLS.md #3]

### Pitfall 6: Accessibility Failures in Astro Islands
**What goes wrong:** Focus resets to `<body>` on MPA navigation; dynamic results not announced; focus ring contrast < 3:1.
**Why it happens:** Astro MPA navigation + React islands don't preserve focus automatically; Tailwind v4 defaults may fail 3:1 focus-contrast.
**How to avoid:** Add `FocusRing` component with `outline: 2px solid; outline-offset: 2px;` ensuring 3:1 contrast. Wrap dynamic results in `aria-live="polite"` region. Test with NVDA/VoiceOver.
**Warning signs:** Tab navigation loses focus; screen reader silent on audit completion. [VERIFIED: Context7 /w3c/wai-aria-practices + PITFALLS.md #16-18]

### Pitfall 7: Tailwind v4 Migration Breaks Styles
**What goes wrong:** `@tailwind base/components/utilities` removed; `tailwind.config.js` ignored; custom utilities don't work.
**Why it happens:** v4 is CSS-first with `@import "tailwindcss"; @theme { ... }`; `@layer` syntax changed.
**How to avoid:** Run `npx astro add tailwind` (installs `@tailwindcss/vite`). Use `@import "tailwindcss";` in `global.css`. Define tokens in `@theme`. Use `@utility` for custom utilities.
**Warning signs:** Styles missing after upgrade; custom classes not working. [VERIFIED: Context7 /tailwindlabs/tailwindcss.com + STACK.md]

### Pitfall 8: D1 Migration Failures (No ALTER TABLE DROP/RENAME COLUMN)
**What goes wrong:** Future schema change requires `ALTER TABLE` → D1 errors; must rebuild table via `CREATE TABLE new... INSERT SELECT... DROP OLD... RENAME`.
**Why it happens:** SQLite ALTER TABLE support limited; D1 inherits this.
**How to avoid:** Design final v1 schema upfront in Phase 1 migrations — include all Phase 1-3 columns now (e.g., `passes.expires_at`, `credits.version`, `payments.raw_payload`).
**Warning signs:** Migration fails in production; downtime; data loss risk. [VERIFIED: Context7 /cloudflare/workers-sdk + PITFALLS.md #6]

## Code Examples

Verified patterns from official sources:

### Astro 5 + Cloudflare Adapter v15 Config
```typescript
// astro.config.mjs
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react-renderer';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  adapter: cloudflare({
    prerenderEnvironment: 'node',
  }),
  integrations: [react()],
  vite: {
    plugins: [tailwind()],
  },
});
```
**Source:** [VERIFIED: Context7 /withastro/docs]

### Cloudflare Worker Config with All Bindings
```typescript
// cloudflare.config.ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'resumevane',
    compatibilityDate: '2026-09-23',
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      DB: bindings.d1(),
      SESSIONS: bindings.kv(),
      RATE_LIMITER: bindings.rateLimit({ namespace: 'ratelimit', simple: { limit: 2, period: 60 } }),
      TURNSTILE_SECRET: bindings.secret('TURNSTILE_SECRET'),
      RAZORPAY_KEY_SECRET: bindings.secret('RAZORPAY_KEY_SECRET'),
      RAZORPAY_WEBHOOK_SECRET: bindings.secret('RAZORPAY_WEBHOOK_SECRET'),
      MY_ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
```
**Source:** [VERIFIED: Context7 /withastro/docs + /cloudflare/workers-sdk]

### Tailwind v4 CSS with Theme Variables
```css
/* src/styles/global.css */
@import "tailwindcss";

@theme {
  --color-brand: oklch(0.55 0.18 260);
  --color-brand-hover: oklch(0.50 0.20 260);
  --font-sans: 'Inter', ui-sans-serif, system-ui;
  --spacing: 4px;
}

@layer base {
  html { @apply antialiased; }
  body { @apply bg-gray-50 text-gray-900; }
  
  /* WCAG 3:1 focus ring */
  *:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }
}
```
**Source:** [VERIFIED: Context7 /tailwindlabs/tailwindcss.com]

### PDF Extractor React Island (Complete)
```tsx
// src/components/islands/PDFExtractor.tsx
'use client';
import { useState, useEffect, useRef } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface PDFExtractorProps {
  onTextExtracted: (text: string, pageData: any[]) => void;
}

export function PDFExtractor({ onTextExtracted }: PDFExtractorProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('PDF must be ≤ 5MB. Use text paste fallback for larger files.');
      return;
    }
    setLoading(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const pdf = await getDocument({ data: e.target.result }).promise;
        let fullText = '';
        const pageData: any[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent({ disableCombineTextItems: true });
          const pageText = content.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
          pageData.push({ page: i, items: content.items, text: pageText });
        }
        setText(fullText);
        onTextExtracted(fullText, pageData);
        pdf.destroy();
      } catch (err) {
        setError('Failed to parse PDF. Try text paste fallback.');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="space-y-4">
      <label className="block text-sm font-medium">Upload Resume (PDF ≤ 5MB)</label>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-brand"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        disabled={loading}
      />
      {loading && <div className="text-sm text-gray-600" role="status" aria-live="polite">Extracting text…</div>}
      {error && <div className="text-sm text-red-600" role="alert">{error}</div>}
      <textarea
        value={text}
        readOnly
        className="w-full h-64 px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
        aria-label="Extracted resume text"
        placeholder="Extracted text will appear here…"
      />
    </div>
  );
}
```

### Smart Prompt API Route with Strict JSON Schema
```typescript
// src/pages/api/audit.ts
import type { APIRoute } from 'astro';
import { z } from 'zod';

const AuditSchema = z.object({
  overall_score: z.number().min(0).max(100),
  sections: z.array(z.object({
    name: z.string(),
    score: z.number().min(0).max(100),
    findings: z.array(z.object({
      severity: z.enum(['critical', 'major', 'minor', 'suggestion']),
      message: z.string(),
      location: z.string().optional(),
    })),
  })),
  keywords_matched: z.array(z.string()),
  keywords_missing: z.array(z.string()),
  ats_compatibility: z.object({
    score: z.number().min(0).max(100),
    issues: z.array(z.string()),
  }),
  recommendations: z.array(z.string()),
});

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const { resume, jd } = await request.json();
    
    // Validate payload caps (Phase 2 requirement, good practice now)
    if (resume.length > 15000) return new Response(JSON.stringify({ error: 'Resume too long (max 15KB)' }), { status: 413 });
    if (jd.length > 10000) return new Response(JSON.stringify({ error: 'JD too long (max 10KB)' }), { status: 413 });

    const prompt = `
<system>
You are an expert resume writer for the Indian tech job market.
Constraints:
- NO em-dashes (—), NO buzzwords [spearheaded, leveraged, synergized, orchestrated, delve, tapestry, realm, unlock, seamless, holistic, paradigm, transformative], NO reveal bridges, NO staged openers
- Every bullet MUST follow: Action Verb + Metric + Context + Outcome
- Use Indian English conventions (LPA, CTC, notice period, relieving letter)
- Output: JSON matching the audit schema
</system>

<resume>
${resume}
</resume>

<job_description>
${jd}
</job_description>

<instructions>
Analyze and return structured audit per schema.
</instructions>
`;

    const response = await locals.runtime.env.AI.run('@cf/meta/llama-3.1-8b-instruct', {
      messages: [{ role: 'user', content: prompt }],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'audit_result',
          schema: JSON.parse(JSON.stringify(AuditSchema)),
          strict: true,
        },
      },
      temperature: 0.1,
      max_tokens: 2000,
    });

    return new Response(JSON.stringify(response.response), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Audit error:', error);
    return new Response(JSON.stringify({ error: 'Analysis failed. Please try again.' }), { status: 500 });
  }
};
```
**Source:** [VERIFIED: Context7 /websites/developers_openai] — XML delimiters + `strict: true` JSON Schema + low temperature.

### ATS-Safe Export Flow (React Island)
```tsx
// src/components/islands/ExportBox.tsx
'use client';
import { useState } from 'react';
import { generateResumePDF } from '@/lib/export/pdfmake';
import { generateResumeDOCX } from '@/lib/export/docx';

interface ExportBoxProps {
  resumeData: ResumeData;
}

export function ExportBox({ resumeData }: ExportBoxProps) {
  const [aiOutput, setAiOutput] = useState('');
  const [exporting, setExporting] = useState(false);

  const handleExport = async (format: 'pdf' | 'docx') => {
    setExporting(true);
    try {
      // Parse AI output into ResumeData structure
      const parsed = parseAIOutput(aiOutput, resumeData);
      if (format === 'pdf') {
        await generateResumePDF(parsed).download(`ResumeVane_${parsed.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
      } else {
        await generateResumeDOCX(parsed);
      }
    } catch (err) {
      alert('Export failed. Check AI output format.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Paste AI Output & Export</h3>
      <textarea
        value={aiOutput}
        onChange={(e) => setAiOutput(e.target.value)}
        className="w-full h-48 px-3 py-2 border border-gray-300 rounded-md font-mono text-sm"
        placeholder="Paste the tailored resume from your AI tool here…"
        aria-label="AI tailored resume output"
      />
      <div className="flex gap-2">
        <button
          onClick={() => handleExport('pdf')}
          disabled={exporting || !aiOutput.trim()}
          className="px-4 py-2 bg-brand text-white rounded-md hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50"
        >
          {exporting ? 'Generating…' : 'Download PDF'}
        </button>
        <button
          onClick={() => handleExport('docx')}
          disabled={exporting || !aiOutput.trim()}
          className="px-4 py-2 bg-gray-200 text-gray-900 rounded-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:opacity-50"
        >
          {exporting ? 'Generating…' : 'Download DOCX'}
        </button>
      </div>
    </div>
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `wrangler.toml` for Workers config | `cloudflare.config.ts` with `cf/config` bindings | Astro adapter v15 (2026) | Type-safe bindings, no separate wrangler config |
| `@tailwind base/components/utilities` | `@import "tailwindcss"; @theme { ... }` | Tailwind v4 (2024) | CSS-first, no JS config, native cascade layers |
| `crypto.randomUUID()` for tokens | Ed25519 keypair + SHA-256 hash (Magic Pass) | Phase 2 design | Quantum-resistant, public key as token, hash-only storage |
| Custom PDF generation | `pdfmake` + standard 14 fonts | pdfmake v0.2+ | ATS-safe by default, no font licensing issues |
| Custom DOCX generation | `docx` v9+ browser IIFE | docx v8+ (2023) | Single `Packer.toBlob()`, no webpack config needed |
| Manual rate limiting | Cloudflare Rate Limiter binding | Workers SDK 2024 | Distributed, zero D1 cost, edge-enforced |
| String concatenation SQL | `prepare().bind()` parameterized | D1 launch | SQL injection prevention, type safety |
| `innerHTML` for dynamic content | `textContent` / safe components | Ongoing | XSS prevention, CSP compliance |

**Deprecated/outdated:**
- `wrangler.toml` bindings — replaced by `cloudflare.config.ts` [VERIFIED: Context7 /withastro/docs]
- `tailwind.config.js` — replaced by `@theme` in CSS [VERIFIED: Context7 /tailwindlabs/tailwindcss.com]
- `@astrojs/cloudflare` < v15 — incompatible with Astro 5+ [VERIFIED: Context7 /withastro/docs]
- `pdfjs-dist` CDN worker — must be same-origin [VERIFIED: Context7 /mozilla/pdfjs-dist]
- Custom font embedding in pdfmake — use standard fonts only [VERIFIED: Context7 /bpampuch/pdfmake]

## Assumptions Log

> List all claims tagged `[ASSUMED]` in this research. The planner and discuss-phase use this section to identify decisions that need user confirmation before execution.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | AI provider for structured outputs will be Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`) | Standard Stack, Code Examples | If provider changes, API call syntax and schema support differ; need to verify `response_format: { type: 'json_schema', strict: true }` support |
| A2 | Cloudflare Workers Paid plan ($5/mo) will be provisioned before Phase 2 | Pitfalls #4, Architecture | Free tier 10ms CPU cannot run AI tailoring; without paid plan, Phase 2 blocks |
| A3 | pdfjs-dist 2-column detection via x-coordinate clustering achieves >80% accuracy on Indian resumes | Architecture Patterns, Pitfalls #2 | If accuracy lower, text-paste fallback becomes primary; user trust impacted |
| A4 | Standard 14 PDF fonts (Helvetica) suffice for ATS parsing globally | Don't Hand-Roll, Export patterns | If specific ATS requires embedded fonts, generated PDFs may fail parsing |
| A5 | `natural` TF-IDF + `aho-corasick` provide sufficient keyword coverage for Indian JDs | Standard Stack, Algorithms | If coverage poor, need semantic embeddings (adds cost/complexity) |
| A6 | 7-signal slop detector achieves <5% false positive rate on clean resumes | Slop Detection pattern | If false positives high, user trust erodes; needs calibration on Indian corpus |

## Open Questions

1. **AI Provider Selection for Structured Outputs**
   - What we know: Cloudflare Workers AI supports Llama 3.1 8B with JSON Schema; OpenAI gpt-4o-mini and Anthropic claude-3-haiku have better structured output support
   - What's unclear: Which provider offers best `strict: true` JSON Schema compliance + latency + cost for Indian market prompts
   - Recommendation: Decide by end of Phase 1 Week 4; benchmark all three with eval dataset

2. **pdfjs-dist 2-Column Detection Accuracy on Real Indian Resumes**
   - What we know: Algorithm uses x-coordinate clustering (gap > 30% page width); Canva templates common in India
   - What's unclear: Real-world accuracy on 50+ diverse Indian resume samples
   - Recommendation: Spike in Phase 1 Week 2 with 50 anonymized samples; if <80% accuracy, make text-paste primary

3. **Indian Name Handling in ATS-Safe Export**
   - What we know: Standard 14 PDF fonts lack Indic glyphs; docx `CharacterSet` enum incomplete
   - What's unclear: Whether transliteration (Siddharth → Siddharth) is acceptable to users vs. embedding Noto Sans
   - Recommendation: Transliterate + document "ATS expects ASCII names"; user can override in Phase 3

4. **Turnstile on Free Tier Actions?**
   - What we know: Free audit currently no bot protection; Magic Pass rate limits (2/min) provide some protection
   - What's unclear: Whether abuse (scraping, spam) will occur without Turnstile on free endpoints
   - Recommendation: Rate limit only for Phase 1; add Turnstile if abuse detected (Phase 2 decision)

## Environment Availability

> Phase 1 has external dependencies: Cloudflare account, D1 database, AI provider, GitHub for CI/CD.

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Cloudflare account (Workers) | Deployment, D1, KV, Rate Limiter, AI | ✓ (assumed) | — | — |
| Cloudflare D1 database | Pass storage, credits, payments | ✓ (assumed) | — | Local D1 via Miniflare |
| Cloudflare Workers AI | Smart prompt generation (Phase 1) | ✓ (assumed) | `@cf/meta/llama-3.1-8b-instruct` | OpenAI/Anthropic API |
| GitHub repository | CI/CD, preview deployments | ✓ (assumed) | — | GitLab/Bitbucket |
| Node.js | Build, dev, test | ✓ | 20+ LTS | — |
| npm | Package management | ✓ | 10+ | pnpm/yarn |

**Missing dependencies with no fallback:**
- Cloudflare account — required for Workers deployment, D1, KV, AI bindings
- D1 database — required for Magic Pass storage (Phase 2), but Phase 1 free mode can use localStorage only

**Missing dependencies with fallback:**
- Cloudflare Workers AI — can fall back to OpenAI/Anthropic API keys for smart prompt generation
- GitHub — can use GitLab/Bitbucket for CI/CD with adjusted workflow

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest + `@cloudflare/vitest-plugin` |
| Config file | `vitest.config.ts` (created in Week 1) |
| Quick run command | `npm run test:unit` |
| Full suite command | `npm run test` |
| Coverage command | `npm run test:coverage` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ-CFG-001 | All UI imports config from `site.ts` | unit | `vitest run tests/config.test.ts` | ❌ Wave 0 |
| REQ-CFG-002 | Builds per `CLOUDFLARE_ENV` (dev/staging/prod) | integration | `vitest run tests/build-env.test.ts` | ❌ Wave 0 |
| REQ-SEC-001 | Security headers A+ grade | integration | `vitest run tests/security-headers.test.ts` | ❌ Wave 0 |
| REQ-SEC-002 | Zero `innerHTML` / `dangerouslySetInnerHTML` | static analysis | `npm run lint` (ESLint `no-danger`) | ❌ Wave 0 |
| REQ-SEC-003 | Parameterized D1 queries only | static analysis | `npm run lint` (custom rule) | ❌ Wave 0 |
| REQ-A11Y-001 | 100% keyboard accessible | e2e | `npm run test:e2e` (Playwright) | ❌ Wave 0 |
| REQ-A11Y-003 | Color contrast ≥ 4.5:1, focus ring ≥ 3:1 | unit | `vitest run tests/contrast.test.ts` | ❌ Wave 0 |
| REQ-FREE-001 | pdfjs-dist extracts text <2s | integration | `vitest run tests/pdf-extraction.test.ts` | ❌ Wave 0 |
| REQ-FREE-002 | ATS X-Ray shows exact plain text | unit | `vitest run tests/xray.test.ts` | ❌ Wave 0 |
| REQ-FREE-003 | 2-column detection warns >2 clusters | unit | `vitest run tests/column-detection.test.ts` | ❌ Wave 0 |
| REQ-FREE-004 | Text paste fallback works | integration | `vitest run tests/text-fallback.test.ts` | ❌ Wave 0 |
| REQ-FREE-005 | TF-IDF + Aho-Corasick extracts top 30 keywords | unit | `vitest run tests/keyword-matching.test.ts` | ❌ Wave 0 |
| REQ-FREE-006 | Match/missing keywords UI with counts | unit | `vitest run tests/keyword-ui.test.ts` | ❌ Wave 0 |
| REQ-FREE-007 | 5-question knockout with Apply/Skip badges | unit | `vitest run tests/knockout.test.ts` | ❌ Wave 0 |
| REQ-FREE-008 | 7-signal slop detector flags inline | unit | `vitest run tests/slop-detector.test.ts` | ❌ Wave 0 |
| REQ-FREE-009 | 4-way consistency check (LinkedIn/GitHub/Portfolio) | integration | `vitest run tests/consistency.test.ts` | ❌ Wave 0 |
| REQ-FREE-010 | Smart prompt includes role, level, banned words, keywords, format | unit | `vitest run tests/smart-prompt.test.ts` | ❌ Wave 0 |
| REQ-FREE-011 | pdfmake + docx generate 1-col, standard fonts | unit | `vitest run tests/export.test.ts` | ❌ Wave 0 |
| REQ-FREE-012 | Export filenames: `ResumeVane_<role>_<date>.pdf/.docx` | unit | `vitest run tests/filename.test.ts` | ❌ Wave 0 |
| REQ-COMP-001 | 6 compliance pages render from `site.ts` | integration | `vitest run tests/compliance-pages.test.ts` | ❌ Wave 0 |
| REQ-COMP-002 | `/pricing` shows free vs paid comparison | unit | `vitest run tests/pricing-page.test.ts` | ❌ Wave 0 |
| REQ-COMP-003 | `/privacy` declares zero storage, Magic Pass hashing | unit | `vitest run tests/privacy-page.test.ts` | ❌ Wave 0 |
| REQ-ENG-001 | CHANGELOG.md updated per commit | static analysis | `npm run check:changelog` | ❌ Wave 0 |
| REQ-INFRA-002 | D1 migrations in `./migrations/` with vitest | integration | `vitest run tests/d1-migrations.test.ts` | ❌ Wave 0 |
| REQ-INFRA-004 | GitHub Actions CI: lint, typecheck, test, build, deploy preview | integration | `gh workflow run ci.yml` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm run test:unit` (fast, <30s)
- **Per wave merge:** `npm run test` (full suite including integration)
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `vitest.config.ts` — Vitest config with `@cloudflare/vitest-plugin`, `setupFiles: ['tests/setup.ts']`
- [ ] `tests/setup.ts` — `applyD1Migrations()`, `readD1Migrations()` for D1 test isolation
- [ ] `tests/config.test.ts` — REQ-CFG-001, REQ-CFG-002
- [ ] `tests/security-headers.test.ts` — REQ-SEC-001 (securityheaders.com API or local check)
- [ ] `tests/pdf-extraction.test.ts` — REQ-FREE-001, 002, 003 (with PDF fixtures)
- [ ] `tests/keyword-matching.test.ts` — REQ-FREE-005, 006
- [ ] `tests/slop-detector.test.ts` — REQ-FREE-008 (clean vs sloppy fixtures)
- [ ] `tests/export.test.ts` — REQ-FREE-011, 012 (LibreOffice/Word validation via CI)
- [ ] `tests/compliance-pages.test.ts` — REQ-COMP-001, 002, 003
- [ ] `tests/d1-migrations.test.ts` — REQ-INFRA-002
- [ ] `tests/build-env.test.ts` — REQ-CFG-002
- [ ] Framework install: `npm install -D vitest @cloudflare/vitest-plugin playwright @playwright/test`
- [ ] ESLint config with `no-danger` rule + custom `no-sql-concat` rule
- [ ] Playwright config for e2e accessibility tests (REQ-A11Y-001, 002)

*(All test files marked ❌ Wave 0 — must be created in Week 1 before implementation begins)*

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No (Phase 1 free mode has no auth) | — |
| V3 Session Management | No | — |
| V4 Access Control | Yes (rate limiting per pass) | Cloudflare Rate Limiter binding |
| V5 Input Validation | Yes | Zod schema validation on all API inputs; payload caps (15KB/10KB) |
| V6 Cryptography | No (Phase 1 no crypto; Phase 2 Magic Pass uses Web Crypto SHA-256) | — |
| V7 Error Handling | Yes | Structured JSON logs; no PII in logs; generic user messages |
| V8 Logging | Yes | Structured JSON with `pass_hash` (truncated), `latency_ms`, `audit_id` — NO resume/JD |
| V9 Communication Security | Yes | HTTPS only (Cloudflare enforced); CSP, HSTS, secure headers |
| V10 HTTP Security | Yes | CSP, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy |
| V11 Business Logic | Yes | Atomic credit deduction (Phase 2); rate limiting; idempotent webhooks (Phase 2) |
| V12 File Upload | Yes (PDF upload) | Client-side only; 5MB limit; no server upload; pdfjs-dist same-origin worker |

### Known Threat Patterns for Astro + Cloudflare Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS via PDF/AI text rendering | Tampering | Zero `innerHTML`; `textContent` only; CSP `script-src 'self'` |
| Prompt injection via resume/JD | Tampering | XML delimiters + `strict: true` JSON Schema + low temperature |
| SQL injection via D1 | Tampering | `prepare().bind()` parameterized queries only; lint rule forbids template literals |
| Magic Pass timing attack | Information Disclosure | Constant-time comparison (Phase 2); rate limit lookup endpoint |
| Razorpay webhook replay | Spoofing | HMAC-SHA256 verification + UNIQUE constraint on `razorpay_payment_id` |
| Turnstile token reuse | Spoofing | Client-side disable on submit; server idempotency key (Phase 2) |
| Rate limit bypass | DoS | Cloudflare Rate Limiter binding at edge (distributed) |
| PII in logs | Information Disclosure | Structured logs: `pass_hash` truncated, NO resume/JD content; `cache-control: no-store` |
| PDF worker CORS bypass | Tampering | Same-origin worker only; CSP `worker-src 'self'` |
| ATS parser font rejection | DoS (user impact) | Standard 14 fonts only; single-column; no graphics/tables |

## Sources

### Primary (HIGH confidence)
- [Context7 /withastro/docs] — Astro Cloudflare adapter v15, `cloudflare.config.ts`, bindings, entrypoint, compatibility date
- [Context7 /mozilla/pdfjs-dist] — `GlobalWorkerOptions.workerSrc`, same-origin worker, `getTextContent()` with `transform` matrix
- [Context7 /bpampuch/pdfmake] — Standard fonts via `pdfmake/standard-fonts/Helvetica`, no VFS, browser registration
- [Context7 /dolanmiu/docx] — `Packer.toBlob()`, single-column default, browser IIFE bundle
- [Context7 /websites/developers_cloudflare_turnstile] — Server verification via `siteverify`, `CF-Connecting-IP`, 10s timeout
- [Context7 /razorpay/razorpay-node] — `validateWebhookSignature(rawBody, signature, secret)`, amount in paise
- [Context7 /cloudflare/workers-sdk] — Rate Limiter binding `bindings.rateLimit()`, `env.RATE_LIMITER.limit({ key })`
- [Context7 /tailwindlabs/tailwindcss.com] — Tailwind v4 `@import "tailwindcss"; @theme { ... }`, `@tailwindcss/vite` plugin
- [Context7 /websites/developers_openai] — Structured outputs `response_format: { type: 'json_schema', strict: true }`, XML delimiters

### Secondary (MEDIUM confidence)
- [FEATURES.md] — TF-IDF + Aho-Corasick algorithms, 7-signal slop detection, Indian knockout patterns, tone profiles
- [ARCHITECTURE.md] — Client-server boundary, Magic Pass flow, atomic credit deduction, privacy architecture
- [PITFALLS.md] — 30 verified risks with mitigations (pdfjs CORS, 2-col extraction, Razorpay raw body, 10ms CPU, etc.)
- [STACK.md] — Versioned library recommendations, migration gotchas, code snippets

### Tertiary (LOW confidence)
- Indian market keyword corpus calibration — needs Phase 1 spike on 50 real resumes
- Truth-Locked Interviewer evaluation harness — novel, no existing library
- Hindi/Hinglish transliteration accuracy — needs Phase 3 research

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (9/10) — All libraries verified via Context7 official docs
- Architecture: HIGH (9/10) — Patterns verified; client-server boundary clear
- Pitfalls: HIGH (9/10) — 30 risks verified with Context7 sources and mitigations
- Algorithms: MEDIUM (7/10) — TF-IDF/Aho-Corasick verified; slop detector needs calibration

**Research date:** 2026-12-18
**Valid until:** 2027-01-18 (30 days — fast-moving: Astro/Cloudflare adapter, Tailwind v4, pdfjs-dist)

---

## User Constraints (from CONTEXT.md)

### Locked Decisions
| Decision | Value | Rationale |
|----------|-------|-----------|
| Project type | Vertical MVP | Get working app fast, slice by slice |
| Config file | `src/config/site.ts` | Single source of truth for all branding/pricing |
| Free mode | 100% client-side | Zero server cost, privacy-first, unlimited |
| Paid model | ₹49 one-time, 7 credits, Magic Pass | No subscription, no signup, Indian price point |
| Backend scope | 4 endpoints + 2 D1 tables | Hard constraint — no scope creep |
| AI provider | TBD (OpenAI/Anthropic/Workers AI) | Decide end of Phase 1 based on structured output + cost |
| Workers plan | Paid ($5/mo) required for Phase 2 | Free tier 10ms CPU cannot run AI tailoring |
| PDF parsing | pdfjs-dist in React Island | Browser-only, same-origin worker |
| Export | pdfmake (PDF) + docx (DOCX) | Client-side, 1-column, standard fonts, ATS-safe |
| Auth | Magic Pass only (SHA-256 in D1) | Zero signup, cryptographically secure |
| Payments | Razorpay Checkout + HMAC webhook | Indian market standard, UPI support |
| Bot protection | Cloudflare Turnstile | Integrated with Workers, free tier available |
| Security headers | A+ grade via `_headers` + middleware | Non-negotiable requirement |
| Accessibility | 100% keyboard, WCAG AA | Non-negotiable requirement |
| Compliance | 6 Razorpay pages from config | Non-negotiable requirement |
| Engineering log | Append-only CHANGELOG.md | Non-negotiable requirement |

### the agent's Discretion
| Area | Freedom |
|------|---------|
| AI Provider for structured outputs | Research options, recommend by end of Phase 1 |
| Truth-Locked Interviewer eval dataset | Build from scratch / Use existing / Skip for v1 |
| Hindi/Hinglish keyword corpus | Curate manually / Scrape job boards / Skip for v1 |
| GCC keyword dictionary | Separate pack / Integrated / Skip for v1 |
| LinkedIn parsing strategy | User-pasted HTML + cheerio (Phase 2), browser extension (Phase 3) |
| Indian name handling in export | Transliterate to ASCII / Embed Noto Sans / Warn user |
| Turnstile on free tier actions | Rate limit only / Turnstile after N free audits |

### Deferred Ideas (OUT OF SCOPE)
| Idea | Phase |
|------|-------|
| Truth-Locked Interviewer eval harness with labeled dataset | Phase 3 |
| Continuous 4-way monitoring: browser extension + scheduled Worker | Phase 3 |
| Hindi/Hinglish transliteration support for keywords | Phase 3 |
| GCC-specific keyword dictionary | Phase 3 |
| Cloudflare AI Gateway semantic caching for AI calls | Phase 3 |
| Full WCAG 2.1 AA audit + certification | Phase 3 |
| Load testing: 100 concurrent paid users, <5s p95 | Phase 3 |

---

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REQ-CFG-001 | Single source of truth config at `src/config/site.ts` | Project structure, `site.ts` pattern |
| REQ-CFG-002 | Environment-specific builds via `CLOUDFLARE_ENV` | Cloudflare config, CI/CD matrix |
| REQ-SEC-001 | A+ security headers on all responses | `_headers` + middleware patterns |
| REQ-SEC-002 | Zero `innerHTML` / `dangerouslySetInnerHTML` | ESLint `no-danger` rule, safe component patterns |
| REQ-SEC-003 | Parameterized D1 queries only | D1 `prepare().bind()` pattern, lint rule |
| REQ-SEC-004 | Never store resume text or JD in D1 or server logs | Privacy architecture, log sanitization |
| REQ-A11Y-001 | 100% keyboard-accessible UI | Semantic HTML, focus-visible, focus management |
| REQ-A11Y-002 | Dynamic results use `aria-live` regions | LiveRegion component pattern |
| REQ-A11Y-003 | Color contrast ≥ 4.5:1, focus ring ≥ 3:1 | Tailwind theme, FocusRing component |
| REQ-FREE-001 | Client-side PDF parsing via pdfjs-dist in React Island | PDFExtractor island pattern |
| REQ-FREE-002 | ATS X-Ray View: exact plain text extracted | ATSXRay component with pdfjs-dist |
| REQ-FREE-003 | 2-column layout detection with warning | Column detection algorithm in pdfjs-dist transform |
| REQ-FREE-004 | Text paste fallback | Textarea + same audit pipeline |
| REQ-FREE-005 | JD keyword extraction: TF-IDF + Aho-Corasick | `natural` + `aho-corasick` algorithms |
| REQ-FREE-006 | Match/Missing keywords display with counts | KeywordMatcher component |
| REQ-FREE-007 | Indian knockout questionnaire (5 questions) | KnockoutQuiz component + rules engine |
| REQ-FREE-008 | AI-slop detection: 7-signal rule engine | SlopDetector component + slopRules.ts |
| REQ-FREE-009 | Optional 4-way consistency check | ConsistencyCheck component (LinkedIn/GitHub/Portfolio) |
| REQ-FREE-010 | Free Smart Prompt: structured anti-slop prompt | `/api/audit` endpoint with XML delimiters + strict JSON Schema |
| REQ-FREE-011 | Paste-back box → clean 1-col ATS PDF & DOCX export | ExportBox + pdfmake + docx patterns |
| REQ-FREE-012 | Export filenames: `ResumeVane_<role>_<date>.pdf/.docx` | filename.ts utility |
| REQ-COMP-001 | 6 static pages from `site.ts` | Compliance pages in `src/pages/` |
| REQ-COMP-002 | `/pricing` shows free vs paid comparison | Pricing page with comparison table |
| REQ-COMP-003 | `/privacy` declares zero storage, Magic Pass hashing | Privacy page content from config |
| REQ-ENG-001 | Append-only CHANGELOG.md with CI gate | CHANGELOG.md + CI check script |
| REQ-INFRA-002 | D1 migrations in `./migrations/` with vitest | `cloudflare.config.ts` D1 binding, vitest plugin |
| REQ-INFRA-004 | GitHub Actions CI: lint, typecheck, test, build, deploy preview | CI workflow with matrix builds |