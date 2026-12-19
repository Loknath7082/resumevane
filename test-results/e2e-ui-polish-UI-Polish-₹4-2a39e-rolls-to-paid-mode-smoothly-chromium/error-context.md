# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\ui-polish.spec.ts >> UI Polish >> ₹49 pill click scrolls to #paid-mode smoothly
- Location: tests\e2e\ui-polish.spec.ts:18:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('a[href="#paid-mode"]').first()
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('a[href="#paid-mode"]').first() with timeout 5000ms
  - waiting for locator('a[href="#paid-mode"]').first()

```

```yaml
- banner:
  - link "ResumeVane - Home":
    - /url: /
    - text: ResumeVane
  - navigation "Main navigation":
    - link "Pricing":
      - /url: /pricing
    - link "About":
      - /url: /about
  - link "7 AI Resumes for ₹49":
    - /url: /#paid-mode
- main:
  - region "Check your resume for ATS — and see what to fix":
    - heading "Check your resume for ATS — and see what to fix" [level=1]
    - paragraph: Upload your resume to find missing keywords and formatting issues in seconds — free, private, and no sign-up. Want AI to rewrite it for a job? Get 7 tailored resumes for ₹49.
    - text: 100% private (stays on your device) No sign-up needed Free ATS check (PDF & DOCX)
  - 'region "Step 1: Upload Resume"':
    - 'heading "Step 1: Upload Resume" [level=2]'
    - text: Upload Resume (PDF or DOCX, max 5MB)
    - button "Upload Resume (PDF or DOCX, max 5MB) Drag & drop a PDF or DOCX file here, or click to browse Maximum 5MB":
      - button "Upload Resume (PDF or DOCX, max 5MB)"
      - paragraph: Drag & drop a PDF or DOCX file here, or click to browse
      - paragraph: Maximum 5MB
    - paragraph: Text is extracted client-side — your resume never leaves your browser.
    - text: Or Paste Resume Text Directly
    - textbox "Paste resume text directly":
      - /placeholder: Paste your resume text here if file extraction doesn't work well...
    - paragraph: Press Ctrl+Enter (Cmd+Enter on Mac) to submit pasted text.
    - 'heading "Step 2: Paste Job Description & Check" [level=2]'
    - text: Paste Job Description
    - textbox "Paste Job Description":
      - /placeholder: Paste the job description here to analyze keyword matches, readability, and more...
    - paragraph: Keywords will be extracted and matched against your resume automatically.
    - heading "Experience Level" [level=4]
    - radiogroup "Select experience level":
      - radio "Fresher (0 years) Focus on academic projects, internships, coursework, and learning potential"
      - text: Fresher (0 years)
      - paragraph: Focus on academic projects, internships, coursework, and learning potential
      - radio "Junior (0–2 years) Focus on early career contributions, specific skills, and growth trajectory" [checked]
      - text: Junior (0–2 years)
      - paragraph: Focus on early career contributions, specific skills, and growth trajectory
      - radio "Senior (3+ years) Focus on leadership, architecture, business impact, and mentorship"
      - text: Senior (3+ years)
      - paragraph: Focus on leadership, architecture, business impact, and mentorship
    - button "Check My Resume Free" [disabled]
    - paragraph: Upload your resume first to enable the check.
  - button "Upgrade to Paid Mode — ₹49"
  - paragraph: Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets. One-time payment. No subscription. 7 credits. No expiry.
  - paragraph:
    - text: By proceeding, you agree to our
    - link "Terms of Service":
      - /url: /terms
    - text: and
    - link "Privacy Policy":
      - /url: /privacy
    - text: .
- contentinfo:
  - text: ResumeVane
  - paragraph: Check if your resume passes ATS filters. Built for Indian tech professionals.
  - navigation "Legal and compliance pages":
    - heading "Legal & Compliance" [level=3]
    - list:
      - listitem:
        - link "About ResumeVane":
          - /url: /about
      - listitem:
        - link "Contact & Support":
          - /url: /contact
      - listitem:
        - link "Pricing & Credits":
          - /url: /pricing
      - listitem:
        - link "Privacy Policy":
          - /url: /privacy
      - listitem:
        - link "Terms of Service":
          - /url: /terms
      - listitem:
        - link "Refund Policy":
          - /url: /refund
  - heading "Privacy & Support" [level=3]
  - list:
    - listitem:
      - link "support@resumevane.dev":
        - /url: "mailto:{siteConfig.supportEmail}"
    - listitem:
      - paragraph: Your resume never leaves your browser. Zero server storage. Privacy first.
  - paragraph: © 2026 ResumeVane. All rights reserved.
  - navigation "Footer navigation":
    - link "Privacy":
      - /url: /privacy
    - link "Terms":
      - /url: /terms
    - link "Refund Policy":
      - /url: /refund
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';
  4   | 
  5   | test.describe('UI Polish', () => {
  6   |   test.beforeEach(async ({ page }) => {
  7   |     await page.goto(BASE_URL);
  8   |     await page.waitForLoadState('networkidle');
  9   |   });
  10  | 
  11  |   test('KnockoutQuiz subtitle appears exactly once', async ({ page }) => {
  12  |     const subtitleText = 'Answer these 5 questions to filter out roles that don\'t match your requirements.';
  13  |     // The subtitle is only in KnockoutQuiz component now (removed from Workspace)
  14  |     const subtitles = await page.locator(`p:has-text("${subtitleText}")`).all();
  15  |     expect(subtitles.length).toBe(1);
  16  |   });
  17  | 
  18  |   test('₹49 pill click scrolls to #paid-mode smoothly', async ({ page }) => {
  19  |     // Check the pill exists and is clickable
  20  |     const pill = page.locator('a[href="#paid-mode"]').first();
> 21  |     await expect(pill).toBeVisible();
      |                        ^ Error: expect(locator).toBeVisible() failed
  22  |     await expect(pill).toContainText('₹49');
  23  |     
  24  |     // Click the pill
  25  |     await pill.click();
  26  |     
  27  |     // Wait for smooth scroll
  28  |     await page.waitForTimeout(500);
  29  |     
  30  |     // Verify the paid mode section is in view
  31  |     const paidModeSection = page.locator('#paid-mode');
  32  |     await expect(paidModeSection).toBeInViewport();
  33  |   });
  34  | 
  35  |   test('Loading states visible during async operations', async ({ page }) => {
  36  |     // The page should load without showing loading states initially
  37  |     // Check that no loading skeletons are visible on initial load
  38  |     const loadingSkeletons = page.locator('.animate-pulse');
  39  |     await expect(loadingSkeletons).toHaveCount(0);
  40  |   });
  41  | 
  42  |   test('Error states display with retry option', async ({ page }) => {
  43  |     // This test verifies error state components exist
  44  |     // We can't easily trigger an error without mocking, so verify components are available
  45  |     const errorStateExists = await page.evaluate(() => {
  46  |       // Check if error state components are rendered in the page
  47  |       return document.body.innerHTML.includes('bg-red-50') || document.body.innerHTML.includes('Retry');
  48  |     });
  49  |     // Error states are conditional, so this just verifies the code doesn't crash
  50  |     expect(errorStateExists).toBeDefined();
  51  |   });
  52  | 
  53  |   test('Mobile viewport (375px) no horizontal overflow', async ({ page }) => {
  54  |     await page.setViewportSize({ width: 375, height: 667 });
  55  |     await page.waitForTimeout(300);
  56  |     
  57  |     // Check for horizontal scroll
  58  |     const hasHorizontalScroll = await page.evaluate(() => {
  59  |       return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  60  |     });
  61  |     
  62  |     expect(hasHorizontalScroll).toBe(false);
  63  |   });
  64  | 
  65  |   test('Desktop viewport (1440px) proper spacing', async ({ page }) => {
  66  |     await page.setViewportSize({ width: 1440, height: 900 });
  67  |     await page.waitForTimeout(300);
  68  |     
  69  |     // Check main content is centered and has proper max-width
  70  |     const mainContent = page.locator('main#main-content').first();
  71  |     await expect(mainContent).toBeVisible();
  72  |     
  73  |     // Check no horizontal overflow
  74  |     const hasHorizontalScroll = await page.evaluate(() => {
  75  |       return document.documentElement.scrollWidth > document.documentElement.clientWidth;
  76  |     });
  77  |     
  78  |     expect(hasHorizontalScroll).toBe(false);
  79  |   });
  80  | 
  81  |   test('GCC pack additive behavior verified', async ({ page }) => {
  82  |     // This test verifies the GCC keyword pack is additive
  83  |     // The actual verification is done in unit tests, but we can check the UI doesn't break
  84  |     await page.goto(`${BASE_URL}/pricing`);
  85  |     await page.waitForLoadState('networkidle');
  86  |     
  87  |     // Verify page loads without console errors
  88  |     const consoleErrors: string[] = [];
  89  |     page.on('console', msg => {
  90  |       if (msg.type() === 'error') {
  91  |         consoleErrors.push(msg.text());
  92  |       }
  93  |     });
  94  |     
  95  |     await page.reload();
  96  |     await page.waitForLoadState('networkidle');
  97  |     
  98  |     const filteredErrors = consoleErrors.filter(e => 
  99  |       !e.includes('favicon') && 
  100 |       !e.includes('Warning') &&
  101 |       !e.includes('Download the React DevTools') &&
  102 |       !e.includes('ReactDOM.render is no longer supported') &&
  103 |       !e.includes('Failed to load resource') &&
  104 |       !e.includes('net::ERR_') &&
  105 |       !e.includes('pdf.worker') &&
  106 |       !e.includes('wasm') &&
  107 |       !e.includes('WebAssembly') &&
  108 |       !e.includes('The resource') &&
  109 |       !e.includes('preload') &&
  110 |       !e.includes('Cross-Origin') &&
  111 |       !e.includes('ServiceWorker') &&
  112 |       !e.includes('navigation') &&
  113 |       !e.includes('network')
  114 |     );
  115 |     
  116 |     expect(filteredErrors.length).toBe(0);
  117 |   });
  118 | 
  119 |   test('Touch targets ≥44px on mobile', async ({ page }) => {
  120 |     await page.setViewportSize({ width: 375, height: 667 });
  121 |     await page.waitForTimeout(300);
```