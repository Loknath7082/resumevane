# Project: ResumeVane

**Type:** Vertical MVP (get working app fast, slice by slice)
**Status:** Active — Phase 0 (initialization)
**Created:** 2026-12-18
**Last Updated:** 2026-12-18

---

## 1. Vision & Scope

### 1.1 Elevator Pitch
ResumeVane is a privacy-first, pay-per-use ATS Resume Checker & AI Resume Tailor web app for Indian students, freshers, and job seekers. Free mode runs 100% client-side with deterministic ATS audit. Paid mode (₹49 one-time for 7 credits) uses a zero-signup Magic Pass system with server-side AI tailoring.

### 1.2 Target Audience
- **Primary:** Indian students, freshers (0–2 years), early-career job seekers
- **Secondary:** Career switchers, professionals needing quick resume optimization
- **Pain Points:** Expensive subscriptions, privacy concerns, AI hallucination in resumes, complex ATS requirements, 2-column/Canva PDFs breaking ATS parsers

### 1.3 Core Value Proposition
- **Free Forever:** Unlimited client-side ATS audit, keyword matching, slop detection, X-Ray view, clean PDF/DOCX export
- **₹49 One-Time Pack:** 7 AI credits, no subscription, no signup (Magic Pass), experience-level tone lock, truth-locked interviewer, side-by-side diff, chained application pack
- **Privacy-First:** Zero resume/JD storage on server, client-side parsing, SHA-256 token hashing

---

## 2. Technical Architecture

### 2.1 Tech Stack (Single Source of Truth: `src/config/site.ts`)
| Layer | Technology | Notes |
|-------|------------|-------|
| Frontend Framework | Astro 5 + React Islands | Deployed on Cloudflare Workers |
| Styling | Tailwind CSS v4 | Utility-first, zero-runtime |
| PDF Parsing (Client) | pdfjs-dist | Browser-only, zero server cost |
| PDF/DOCX Export | Client-side libraries | 1-column ATS-safe format |
| Backend Runtime | Cloudflare Workers | Edge deployment |
| Database | Cloudflare D1 (SQLite) | 2 tables only |
| Payments | Razorpay Checkout | UPI/Cards, INR, HMAC-SHA256 webhook |
| Bot Protection | Cloudflare Turnstile | On paid AI endpoints |
| AI Provider | Configurable via env var | Strict JSON schema output |

### 2.2 Config Constants (`src/config/site.ts`)
```typescript
export const site = {
  name: "ResumeVane",
  tagline: "ATS Resume Checker & AI Tailor — Privacy First",
  domain: "resumevane.com",
  supportEmail: "support@resumevane.com",
  priceInr: 49,
  creditsPerPack: 7,
  maxResumeKb: 15,
  maxJdKb: 10,
  rateLimitPerMin: 2,
} as const;
```

### 2.3 Backend Endpoints (Strictly 4)
| Endpoint | Purpose | Key Constraints |
|----------|---------|-----------------|
| `POST /api/payment/create-order` | Create Razorpay order | Price from server config ONLY |
| `POST /api/payment/webhook` | Verify HMAC + issue Magic Pass | Idempotency on `razorpay_payment_id` |
| `GET /api/pass/status` | Return remaining credits | Hash token, lookup SHA-256 |
| `POST /api/ai/tailor` | AI tailoring + chained pack | Turnstile, rate limit, atomic credit cut, XML inputs |

### 2.4 D1 Tables (Strictly 2)
```sql
-- passes table
CREATE TABLE passes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT UNIQUE NOT NULL,  -- SHA-256 of Magic Pass
  email TEXT,
  credits INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- payments table
CREATE TABLE payments (
  razorpay_payment_id TEXT UNIQUE NOT NULL,
  pass_id INTEGER NOT NULL REFERENCES passes(id),
  amount_inr INTEGER NOT NULL,
  status TEXT NOT NULL,  -- 'captured' | 'failed' | 'refunded'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

---

## 3. Product Modes

### 3.1 Free Mode (100% Client-Side, Unlimited)
- **Upload:** PDF (pdfjs-dist), raw text, or rough bullets + Job Description
- **ATS X-Ray View:** Exact plain text extracted from PDF
- **Deterministic Audit:**
  - JD keyword match/missing
  - Apply/Skip knockout warnings
  - AI-slop detector (em-dashes `—`, "spearheaded", "leveraged", "not just X, but Y")
- **Optional 4-Way Consistency Check:** Resume ↔ LinkedIn Headline/About (or PDF) ↔ GitHub/Portfolio
- **Free Smart Prompt:** Structured anti-slop prompt for user's own ChatGPT/Gemini + paste-back box for clean export

### 3.2 Paid Mode: ₹49 Magic Pass (7 Credits, Zero Signup)
- **Magic Pass Generation:** 128-bit cryptographically random → SHA-256 stored in D1 → displayed once → auto-saved in browser storage
- **Experience-Level Tone Lock:** Fresher / 0–2 yr / Senior
- **Truth-Locked Evidence Interviewer:** 2–3 factual questions before rewrite (zero fabrication)
- **Zero-Jargon Humanizer + Side-by-Side Diff:** Strip buzzwords/em-dashes; 1-click Accept/Reject per bullet
- **Chained Application Pack (1 credit):**
  1. Tailored ATS-safe 1-column PDF & DOCX
  2. LinkedIn Sync Check (2 lines)
  3. 3-line Recruiter Cold DM/Email
  4. 5 Custom Interview Q&A grounded in tailored bullets

---

## 4. Non-Negotiable Requirements

### 4.1 Security (A+ Grade)
- Strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
- Zero `innerHTML` / `dangerouslySetInnerHTML` on PDF or AI text
- Parameterized D1 queries only (SQLi-safe)
- Never store resume text or JDs in D1 or server logs

### 4.2 Accessibility (100% Keyboard-Accessible)
- Semantic HTML (`<button>`, `<label>`, `<input>`)
- Full Tab/Enter navigation
- Visible `focus-visible` outlines

### 4.3 Razorpay Compliance (6 Static Pages)
All reading from `src/config/site.ts`:
- `/about`, `/contact`, `/pricing`, `/privacy`, `/terms`, `/refund`

### 4.4 Engineering Log
- Append-only `CHANGELOG.md` (never delete prior entries)
- Log date, installed packages, gotchas
- Mark tasks complete only after build/test verification passes

---

## 5. Suggested Phases

| Phase | Focus | Key Deliverables |
|-------|-------|------------------|
| **Phase 1** | Scaffold & Compliance | `src/config/site.ts`, A+ security headers, keyboard-accessible layout, 6 Razorpay pages |
| **Phase 2** | Free Mode Complete | pdfjs-dist X-Ray, deterministic ATS/slop audit, 4-way check, Smart Prompt, clean PDF/DOCX export |
| **Phase 3** | Payments & Magic Pass | D1 schema, Razorpay order/webhook, SHA-256 Magic Pass system |
| **Phase 4** | Paid AI Tailor | Turnstile, atomic credit cut, Truth Interviewer, Side-by-Side Diff, Chained Pack, E2E verification |

---

## 6. Constraints & Guardrails

- **No scope creep:** Backend strictly 4 endpoints + 2 tables
- **No signup/auth:** Magic Pass only
- **No subscription:** One-time ₹49 pack only
- **Privacy by design:** Zero PII/resume storage on server
- **Config single source:** All branding/pricing from `src/config/site.ts`
- **Free-tier first:** Client-side processing prioritized

---

## 7. Success Metrics (v1)
- Free mode: <2s client-side audit, works offline after load
- Paid mode: <5s end-to-end (payment → Magic Pass → tailored resume)
- Zero server-side resume/JD storage verified
- A+ security headers on all responses
- 100% keyboard navigation on all interactive elements
- Razorpay compliance pages pass manual review
- CHANGELOG.md maintained with every commit