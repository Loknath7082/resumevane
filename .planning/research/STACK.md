# Technology Stack Research — ResumeVane

**Project:** ResumeVane  
**Researched:** 2026-12-18  
**Overall Confidence:** HIGH (9/10)

---

## Executive Summary

- **Core Stack:** Astro 5 + React Islands (via `@astrojs/react-renderer` + `@vitejs/plugin-react`) + Tailwind CSS v4 (via `@tailwindcss/vite`) on Cloudflare Workers via `@astrojs/cloudflare` adapter v15+
- **Database:** Cloudflare D1 (SQLite) with Wrangler-managed migrations, bound via `cloudflare.config.ts` using `cf/config` bindings
- **Auth:** Magic Pass system — `crypto.randomUUID()` for token generation, Cloudflare Turnstile for bot protection, client-side persistence via IndexedDB (`idb` library)
- **Payments:** Razorpay Node SDK — server-side order creation (`instance.orders.create`), HMAC-SHA256 webhook verification (`Razorpay.validateWebhookSignature`)
- **PDF Processing:** `pdfjs-dist` client-side in React Islands — worker loaded via `GlobalWorkerOptions.workerSrc`, CORS handled by serving worker from same origin
- **Document Generation:** `pdfmake` (PDF) + `docx` (DOCX) — both browser-compatible, client-side only, ATS-safe single-column layouts
- **Build/Deploy:** `astro add tailwind` (installs Vite plugin), `cloudflare.config.ts` for Worker config, `wrangler deploy` via CI/CD

---

## Key Findings per Topic

### 1. Astro 5 + React Islands on Cloudflare Workers

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Adapter | `@astrojs/cloudflare` v15+ requires Astro ≥7.4.0, uses `cloudflare.config.ts` (not `wrangler.toml`) for bindings | HIGH |
| Entry Point | `entrypoint: '@astrojs/cloudflare/entrypoints/server'` in `cloudflare.config.ts` | HIGH |
| Prerender Env | Set `prerenderEnvironment: 'node'` in adapter options if static pages need Node APIs | HIGH |
| React Integration | `@astrojs/react-renderer` + `@vitejs/plugin-react` + `react` + `react-dom` | HIGH |
| Client Directives | `client:load`, `client:visible`, `client:idle`, `client:media`, `client:only="react"` | HIGH |
| Compatibility Date | Must be `2026-08-04` or later (e.g., `2026-09-23`) | HIGH |
| Asset Binding | `env: { MY_ASSETS: bindings.assets() }` for static assets | HIGH |

**Pattern:** Use `client:visible` for heavy PDF parsing islands to defer hydration until user scrolls to the upload section.

---

### 2. Tailwind CSS v4 with Astro (Vite-based)

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Installation | `npx astro add tailwind` (requires Astro ≥5.2.0) — installs `@tailwindcss/vite` plugin | HIGH |
| Import Syntax | `@import "tailwindcss";` in `src/styles/global.css` — **no more `@tailwind` directives** | HIGH |
| Theme Variables | Define via `@theme { --color-brand: oklch(...); }` in CSS, import before other rules | HIGH |
| Config Migration | v3 `tailwind.config.js` → v4 CSS-first (`@theme` in CSS). No JS config needed. | HIGH |
| Preflight/Utilities | Import selectively: `@import "tailwindcss/preflight"; @import "tailwindcss/utilities";` | MEDIUM |
| Vite Integration | `@tailwindcss/vite` plugin auto-injected by `astro add tailwind` | HIGH |

**Gotcha:** Tailwind v4 uses native CSS cascade layers. Custom styles after `@import "tailwindcss"` may need `@layer` or higher specificity.

---

### 3. pdfjs-dist Client-Side PDF Parsing in React Islands

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Worker Setup | `GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'` (or `.js`) — **must be set before `getDocument()`** | HIGH |
| Worker File | Copy `pdf.worker.min.mjs` from `pdfjs-dist/build/` to `public/` (or use Vite `?url` import) | HIGH |
| CORS | Worker **must be same-origin** — serve from `public/` or configure Vite to copy to build output | HIGH |
| React Island | Wrap parsing in `useEffect` with `client:visible` — only hydrate when upload section visible | HIGH |
| Performance | Use `getDocument({ data: uint8Array })` for ArrayBuffer/Blob input; avoid URL fetch for local files | HIGH |
| TypeScript | Types included in `pdfjs-dist` — `import type { PDFDocumentProxy, TextContent } from 'pdfjs-dist'` | HIGH |
| Memory | Call `pdf.destroy()` after parsing; limit concurrent parses; consider `pdfjs-dist/legacy/build` for smaller bundle | MEDIUM |

**Code Pattern:**
```tsx
// components/PdfParser.tsx (React Island)
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export function PdfParser({ file }: { file: File }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const pdf = await getDocument({ data: e.target.result }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      setText(fullText);
      pdf.destroy();
    };
    reader.readAsArrayBuffer(file);
  }, [file]);
  return <textarea value={text} readOnly />;
}
```

---

### 4. Cloudflare Workers + Astro Integration (`@astrojs/cloudflare`)

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Config File | `cloudflare.config.ts` using `cf/config` (`defineConfig`, `bindings`) — **replaces `wrangler.toml`** | HIGH |
| Bindings | `bindings.d1()`, `bindings.kv()`, `bindings.r2()`, `bindings.assets()`, `bindings.service()` | HIGH |
| D1 Binding | `env: { DB: bindings.d1() }` → accessed as `env.DB` in API routes | HIGH |
| KV Binding | `env: { SESSIONS: bindings.kv() }` for Magic Pass token storage | HIGH |
| Observability | `observability: { enabled: true }` enables Workers Logs & Tail | MEDIUM |
| Compatibility | `compatibilityDate: '2026-09-23'` (or later) required for adapter v15+ | HIGH |
| Prerender | `prerenderEnvironment: 'node'` if static pages use Node-only packages | HIGH |

**Minimal `cloudflare.config.ts`:**
```ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'resumevane',
    compatibilityDate: '2026-09-23',
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      DB: bindings.d1(),
      SESSIONS: bindings.kv(),
      TURNSTILE_SECRET: bindings.secret('TURNSTILE_SECRET'),
      RAZORPAY_KEY_SECRET: bindings.secret('RAZORPAY_KEY_SECRET'),
      MY_ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
```

---

### 5. Cloudflare D1 (SQLite) from Workers

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Binding Setup | `d1_databases` in `wrangler.toml` / `bindings.d1()` in `cloudflare.config.ts` | HIGH |
| Parameterized Queries | `env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).all()` | HIGH |
| Migrations | `migrations_dir: './migrations'` in config; files `0001_init.sql`, `0002_add_index.sql` | HIGH |
| Apply Migrations | `wrangler d1 migrations apply resumevane-db --remote` (prod) / `--local` (dev) | HIGH |
| Testing | `@cloudflare/vitest-plugin` + `readD1Migrations()` + `applyD1Migrations()` in Vitest setup | HIGH |
| TypeScript | Use `D1Database` type from `@cloudflare/workers-types`; `prepare().bind().run()` returns `D1Result` | HIGH |
| Transactions | `env.DB.batch([stmt1, stmt2])` for atomic multi-statement | HIGH |

**Migration Example (`migrations/0001_init.sql`):**
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  magic_pass_hash TEXT NOT NULL,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE resumes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  filename TEXT NOT NULL,
  parsed_text TEXT,
  ats_score INTEGER,
  created_at INTEGER DEFAULT (strftime('%s','now'))
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  razorpay_order_id TEXT UNIQUE NOT NULL,
  razorpay_payment_id TEXT,
  amount INTEGER NOT NULL, -- paise
  status TEXT NOT NULL, -- created, paid, failed
  created_at INTEGER DEFAULT (strftime('%s','now'))
);
```

---

### 6. Razorpay Checkout Integration

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Server-Side Order | `instance.orders.create({ amount: 50000, currency: 'INR', receipt: 'order_123', payment_capture: true, notes: { user_id: '...' } })` | HIGH |
| Amount | **In paise** (₹500 = 50000) | HIGH |
| Webhook Verification | `Razorpay.validateWebhookSignature(JSON.stringify(payload), signatureHeader, webhookSecret)` — returns `boolean` | HIGH |
| Signature Header | `x-razorpay-signature` (HMAC-SHA256 of raw body with webhook secret) | HIGH |
| Events to Handle | `payment.captured`, `payment.failed`, `order.paid` | HIGH |
| Idempotency | Use `receipt` as idempotency key; store `razorpay_order_id` in `payments` table | HIGH |

**API Route Pattern (`src/pages/api/payments/create.ts`):**
```ts
import Razorpay from 'razorpay';
import type { APIRoute } from 'astro';

const razorpay = new Razorpay({
  key_id: import.meta.env.RAZORPAY_KEY_ID,
  key_secret: import.meta.env.RAZORPAY_KEY_SECRET,
});

export const POST: APIRoute = async ({ request, locals }) => {
  const { userId, planId } = await request.json();
  const amount = planId === 'pro' ? 99900 : 49900; // paise

  const order = await razorpay.orders.create({
    amount,
    currency: 'INR',
    receipt: `order_${userId}_${Date.now()}`,
    payment_capture: true,
    notes: { userId, planId },
  });

  // Store pending payment
  await locals.runtime.env.DB.prepare(
    'INSERT INTO payments (id, user_id, razorpay_order_id, amount, status) VALUES (?, ?, ?, ?, ?)'
  ).bind(crypto.randomUUID(), userId, order.id, amount, 'created').run();

  return new Response(JSON.stringify({ orderId: order.id, amount: order.amount, currency: order.currency }));
};
```

**Webhook Handler (`src/pages/api/payments/webhook.ts`):**
```ts
import Razorpay from 'razorpay';
import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ request, locals }) => {
  const payload = await request.text();
  const signature = request.headers.get('x-razorpay-signature')!;
  const secret = import.meta.env.RAZORPAY_WEBHOOK_SECRET;

  const valid = Razorpay.validateWebhookSignature(payload, signature, secret);
  if (!valid) return new Response('Invalid signature', { status: 400 });

  const event = JSON.parse(payload);
  if (event.event === 'payment.captured') {
    const payment = event.payload.payment.entity;
    await locals.runtime.env.DB.prepare(
      'UPDATE payments SET razorpay_payment_id = ?, status = ? WHERE razorpay_order_id = ?'
    ).bind(payment.id, 'paid', payment.order_id).run();
    // Unlock Pro features for user
  }
  return new Response('OK');
};
```

---

### 7. Cloudflare Turnstile Integration

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Client-Side | Implicit: `<div class="cf-turnstile" data-sitekey="..."></div>` + script; Explicit: `turnstile.render('#container', { sitekey, callback })` | HIGH |
| Script URL | `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad` | HIGH |
| Server Verification | POST to `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret`, `response` (token), `remoteip` (CF-Connecting-IP) | HIGH |
| Secret Storage | `bindings.secret('TURNSTILE_SECRET')` in `cloudflare.config.ts` | HIGH |
| Response Check | `result.success === true` + optional `result.action`, `result.hostname` validation | HIGH |
| Timeout | Use `AbortSignal.timeout(10_000)` on fetch | HIGH |

**React Island Wrapper (`components/TurnstileWidget.tsx`):**
```tsx
'use client';
import { useEffect, useRef } from 'react';

export function TurnstileWidget({ onVerify }: { onVerify: (token: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number>();

  useEffect(() => {
    if (!window.turnstile || !containerRef.current) return;
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: import.meta.env.PUBLIC_TURNSTILE_SITEKEY,
      theme: 'auto',
      callback: onVerify,
      'error-callback': () => onVerify(''),
    });
    return () => {
      if (widgetIdRef.current) window.turnstile.reset(widgetIdRef.current);
    };
  }, [onVerify]);

  return <div ref={containerRef} className="cf-turnstile" />;
}
```

**Server Verification (`src/lib/turnstile.ts`):**
```ts
export async function verifyTurnstileToken(
  token: string,
  ip: string,
  secret: string
): Promise<boolean> {
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ secret, response: token, remoteip: ip }),
  });
  const data = await res.json();
  return data.success === true;
}
```

---

### 8. Client-Side PDF/DOCX Generation (ATS-Safe Single-Column)

| Library | Format | Browser Support | ATS-Safe Features | Confidence |
|---------|--------|-----------------|-------------------|------------|
| `pdfmake` | PDF | ✅ (via `pdfmake.min.js` + `vfs_fonts.js`) | Tables, columns, custom fonts, page margins, no absolute positioning | HIGH |
| `docx` | DOCX | ✅ (via `Packer.toBlob()` + `file-saver`) | Paragraphs, runs, styles, tables, headers/footers, page setup | HIGH |

**pdfmake ATS Template Pattern:**
```ts
// lib/resume-pdf.ts
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
pdfMake.vfs = pdfFonts.pdfMake.vfs;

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
      ...data.experience.map((job) => [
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
generateResumePDF(resumeData).download('resume.pdf');
```

**docx ATS Template Pattern:**
```ts
// lib/resume-docx.ts
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import { saveAs } from 'file-saver';

export function generateResumeDOCX(data: ResumeData) {
  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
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
  return Packer.toBlob(doc).then((blob) => saveAs(blob, 'resume.docx'));
}
```

---

### 9. `crypto.randomUUID()` / Web Crypto API for Magic Pass

| Aspect | Finding | Confidence |
|--------|---------|------------|
| Availability | `crypto.randomUUID()` available in all modern browsers + Cloudflare Workers (global `crypto`) | HIGH |
| Token Format | `crypto.randomUUID()` → `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx` (v4 UUID, 122 bits entropy) | HIGH |
| Server Verification | Hash with SHA-256: `await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))` | HIGH |
| Storage | Store hash in D1, never plain token | HIGH |
| Expiry | Add `expires_at` column; cleanup via scheduled Worker | HIGH |

**Magic Pass Flow:**
```ts
// Client: generate & store
const magicPass = crypto.randomUUID();
localStorage.setItem('magicPass', magicPass); // or idb

// Server: verify (API route)
const token = request.headers.get('x-magic-pass');
const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
const hash = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
const user = await env.DB.prepare('SELECT * FROM users WHERE magic_pass_hash = ? AND expires_at > ?')
  .bind(hash, Date.now()).first();
```

---

### 10. Browser Storage for Magic Pass Persistence

| Option | Library | Pros | Cons | Confidence |
|--------|---------|------|------|------------|
| `localStorage` | Native | Simple, sync, survives reload | 5MB limit, strings only, blocks main thread | HIGH |
| `IndexedDB` via `idb` | `jakearchibald/idb` (~1.2kB) | Async, larger storage, structured data, indexes | Slightly more complex | HIGH |
| `idb-keyval` | `jakearchibald/idb-keyval` (~600B) | Simplest key-value API on IndexedDB | No query/index support | MEDIUM |

**Recommended: `idb` with typed schema**
```ts
// lib/db.ts
import { openDB, DBSchema } from 'idb';

interface ResumeVaneDB extends DBSchema {
  auth: { key: string; value: { magicPass: string; userId: string; expiresAt: number } };
  resumes: { key: string; value: ResumeData; indexes: { 'by-user': string } };
}

export const dbPromise = openDB<ResumeVaneDB>('resumevane', 1, {
  upgrade(db) {
    db.createObjectStore('auth');
    const resumeStore = db.createObjectStore('resumes', { keyPath: 'id' });
    resumeStore.createIndex('by-user', 'userId');
  },
});

export async function saveMagicPass(magicPass: string, userId: string) {
  const db = await dbPromise;
  await db.put('auth', { magicPass, userId, expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 }, 'current');
}

export async function getMagicPass() {
  const db = await dbPromise;
  return db.get('auth', 'current');
}
```

---

## Recommended Patterns & Libraries (with Versions)

| Category | Library | Version | Purpose |
|----------|---------|---------|---------|
| **Framework** | `astro` | `^5.0.0` | Core framework (SSG + SSR via adapter) |
| **Adapter** | `@astrojs/cloudflare` | `^15.0.0` | Cloudflare Workers deployment |
| **React Islands** | `@astrojs/react-renderer` | `^5.0.0` | React component rendering |
| | `@vitejs/plugin-react` | `^4.3.0` | Vite React plugin |
| | `react` / `react-dom` | `^18.3.0` | React runtime |
| **Styling** | `@tailwindcss/vite` | `^4.0.0` | Tailwind v4 Vite plugin (via `astro add tailwind`) |
| | `tailwindcss` | `^4.0.0` | Tailwind CSS v4 |
| **PDF Parsing** | `pdfjs-dist` | `^4.8.0` | Client-side PDF text extraction |
| **PDF Generation** | `pdfmake` | `^0.2.0` | Client-side ATS-safe PDF generation |
| **DOCX Generation** | `docx` | `^9.0.0` | Client-side ATS-safe DOCX generation |
| | `file-saver` | `^2.0.0` | Blob download helper |
| **Database** | `@cloudflare/workers-types` | `^4.2024000.0` | TypeScript types for Workers/D1 |
| **Payments** | `razorpay` | `^2.9.0` | Razorpay Node SDK |
| **Turnstile** | (native fetch) | — | No SDK needed; direct `siteverify` API |
| **Storage** | `idb` | `^8.0.0` | Typed IndexedDB wrapper |
| **Validation** | `zod` | `^3.23.0` | Schema validation for API routes |
| **Testing** | `vitest` + `@cloudflare/vitest-plugin` | Latest | Unit/integration tests with D1 |

---

## Gotchas & Migration Notes

### Astro 5 + Cloudflare Adapter v15
- **Breaking:** `wrangler.toml` bindings → `cloudflare.config.ts` with `cf/config`
- **Breaking:** `compatibilityDate` must be ≥ `2026-08-04`
- **New:** `entrypoint: '@astrojs/cloudflare/entrypoints/server'` required
- **Prerender:** Use `prerenderEnvironment: 'node'` if static build uses Node-only deps

### Tailwind CSS v4
- **Breaking:** `@tailwind base/components/utilities` → `@import "tailwindcss";`
- **Breaking:** `tailwind.config.js` → CSS-first `@theme` variables
- **Migration:** Run `npx @tailwindcss/upgrade` for automated codemod
- **Note:** `@layer` syntax changed; custom utilities use `@utility` in CSS

### pdfjs-dist Worker
- **Must:** Copy `pdf.worker.min.mjs` to `public/` (or use `import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'` in Vite)
- **CORS:** Worker **must** be same-origin — fails silently with opaque errors if cross-origin
- **Bundle:** Worker adds ~500KB; consider `pdfjs-dist/legacy/build` for smaller size (no WASM)

### D1 Migrations
- **Order:** Migrations run alphabetically by filename — prefix with `0001_`, `0002_`
- **Idempotency:** `wrangler d1 migrations apply` only runs unapplied migrations
- **Local vs Remote:** Separate `preview_database_id` for local dev; `--remote` flag for prod
- **Testing:** Use `@cloudflare/vitest-plugin` + `applyD1Migrations()` in Vitest `setupFiles`

### Razorpay
- **Amount:** Always in **paise** (multiply INR by 100)
- **Webhook:** Validate **raw body** — don't parse JSON before `validateWebhookSignature`
- **Idempotency:** Use `receipt` field; handle duplicate `payment.captured` events gracefully

### Turnstile
- **Secret:** Never expose `TURNSTILE_SECRET_KEY` to client — bind via `bindings.secret()`
- **IP:** Always pass `CF-Connecting-IP` header for accurate scoring
- **Timeout:** 10s max on `siteverify` — use `AbortSignal.timeout(10_000)`

### Magic Pass Security
- **Hash:** Always SHA-256 hash before storing in D1
- **Expiry:** 30-day rolling expiry; rotate on each login
- **HTTPS:** Only transmit over HTTPS (Cloudflare Workers enforces)

---

## Code Snippets for Critical Integrations

### `astro.config.mjs`
```js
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

### `cloudflare.config.ts`
```ts
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'resumevane',
    compatibilityDate: '2026-09-23',
    entrypoint: '@astrojs/cloudflare/entrypoints/server',
    env: {
      DB: bindings.d1(),
      SESSIONS: bindings.kv(),
      TURNSTILE_SECRET: bindings.secret('TURNSTILE_SECRET'),
      RAZORPAY_KEY_SECRET: bindings.secret('RAZORPAY_KEY_SECRET'),
      RAZORPAY_WEBHOOK_SECRET: bindings.secret('RAZORPAY_WEBHOOK_SECRET'),
      MY_ASSETS: bindings.assets(),
    },
    observability: { enabled: true },
  },
});
```

### `src/styles/global.css`
```css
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
}
```

### `public/pdf.worker.min.mjs` — Copy from `node_modules/pdfjs-dist/build/pdf.worker.min.mjs` during build (Vite `publicDir` or build script)

---

## Confidence Score per Topic

| Topic | Confidence | Notes |
|-------|------------|-------|
| Astro 5 + React Islands + Cloudflare | 10/10 | Official docs, recent adapter v15 migration guide |
| Tailwind CSS v4 + Astro/Vite | 9/10 | Official migration guide + Astro integration guide |
| pdfjs-dist Client-Side | 9/10 | Mozilla official docs, worker setup well-documented |
| Cloudflare D1 + Workers | 9/10 | Workers SDK docs, migrations, Vitest integration |
| Razorpay Checkout + Webhooks | 9/10 | Official Node SDK docs with examples |
| Cloudflare Turnstile | 9/10 | Official Cloudflare docs with Worker examples |
| pdfmake (PDF gen) | 8/10 | Browser usage documented, ATS patterns inferred |
| docx (DOCX gen) | 9/10 | Official browser examples with Packer.toBlob |
| crypto.randomUUID / Web Crypto | 10/10 | Web standard, universal support |
| Browser Storage (idb) | 9/10 | Official library docs with TypeScript examples |

---

## Open Questions for Phase-Specific Research

1. **PDF Parsing Performance:** Benchmark `pdfjs-dist` vs. `pdfjs-dist/legacy/build` for 10-page resumes on mobile
2. **D1 Connection Pooling:** Verify if `D1Database` binding pools connections automatically in Workers
3. **Turnstile Enterprise:** Evaluate if `enterprise` sitekey features needed for high-volume auth
4. **Razorpay Refunds:** Research `instance.payments.refund()` flow for cancellation UX
5. **IndexedDB Sync:** Design conflict resolution for Magic Pass across tabs/devices