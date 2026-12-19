# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\paid-flow-a11y.spec.ts >> Paid Flow Accessibility >> Tab navigation reaches all interactive elements in paid flow
- Location: tests\e2e\paid-flow-a11y.spec.ts:11:3

# Error details

```
Error: expect(locator).toBeFocused() failed

Locator:  locator('button, a, input, select, textarea, [role="button"]').nth(1)
Expected: focused
Received: inactive
Timeout:  5000ms

Call log:
  - Expect "toBeFocused" locator('button, a, input, select, textarea, [role="button"]').nth(1) with timeout 5000ms
  - waiting for locator('button, a, input, select, textarea, [role="button"]').nth(1)
    14 × locator resolved to <a href="/pricing" class="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer">Pricing</a>
       - unexpected value "inactive"

```

```yaml
- banner:
  - link "ResumeVane - Home":
    - /url: /
    - text: ResumeVane
  - link "7 AI Resumes for ₹49":
    - /url: /#checkout
- main:
  - region "Simple, Transparent Pricing":
    - heading "Simple, Transparent Pricing" [level=2]
    - paragraph: All core features are free forever. Pay only for AI-powered tailoring and advanced evidence tools.
    - table:
      - rowgroup:
        - row "Feature Free Paid (₹49 / 7 credits)":
          - columnheader "Feature"
          - columnheader "Free"
          - columnheader "Paid (₹49 / 7 credits)"
      - rowgroup:
        - row "Upload PDF or DOCX (up to 5MB) — text extracted in your browser ✓ Included ✓ Included":
          - cell "Upload PDF or DOCX (up to 5MB) — text extracted in your browser"
          - cell "✓ Included"
          - cell "✓ Included"
        - 'row "ATS X-Ray: see exactly what recruiters see ✓ Included ✓ Included"':
          - 'cell "ATS X-Ray: see exactly what recruiters see"'
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Keyword match against job descriptions ✓ Included ✓ Included":
          - cell "Keyword match against job descriptions"
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Indian market fit questionnaire (5 questions) ✓ Included ✓ Included":
          - cell "Indian market fit questionnaire (5 questions)"
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Buzzword & cliché detection ✓ Included ✓ Included":
          - cell "Buzzword & cliché detection"
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Profile consistency check (LinkedIn, GitHub, Portfolio) ✓ Included ✓ Included":
          - cell "Profile consistency check (LinkedIn, GitHub, Portfolio)"
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Generate a structured AI prompt for tailoring ✓ Included ✓ Included":
          - cell "Generate a structured AI prompt for tailoring"
          - cell "✓ Included"
          - cell "✓ Included"
        - row "Download as PDF or DOCX (ATS-safe single column) ✓ Included ✓ Included":
          - cell "Download as PDF or DOCX (ATS-safe single column)"
          - cell "✓ Included"
          - cell "✓ Included"
        - 'row "AI Tailor: rewrite bullets for a specific job — ✓ Included"':
          - 'cell "AI Tailor: rewrite bullets for a specific job"'
          - cell "—"
          - cell "✓ Included"
        - 'row "Evidence Interviewer: 2–3 questions to capture your real impact — ✓ Included"':
          - 'cell "Evidence Interviewer: 2–3 questions to capture your real impact"'
          - cell "—"
          - cell "✓ Included"
        - 'row "Humanizer: strip buzzwords and clichés from your writing — ✓ Included"':
          - 'cell "Humanizer: strip buzzwords and clichés from your writing"'
          - cell "—"
          - cell "✓ Included"
        - 'row "Side-by-side diff: accept or reject each change — ✓ Included"':
          - 'cell "Side-by-side diff: accept or reject each change"'
          - cell "—"
          - cell "✓ Included"
        - 'row "Application pack: tailored resume, LinkedIn sync, outreach draft, interview prep — ✓ Included"':
          - 'cell "Application pack: tailored resume, LinkedIn sync, outreach draft, interview prep"'
          - cell "—"
          - cell "✓ Included"
        - 'row "Magic Pass: 7 credits for ₹49, no signup, no expiry, stored locally — ✓ Included"':
          - 'cell "Magic Pass: 7 credits for ₹49, no signup, no expiry, stored locally"'
          - cell "—"
          - cell "✓ Included"
    - paragraph: "Magic Pass: 7 credits for ₹49. No signup. No expiry. Stored locally in your browser."
    - link "Get 7 AI Resumes for ₹49":
      - /url: /#paid-mode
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
  2   | import AxeBuilder from '@axe-core/playwright';
  3   | 
  4   | const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';
  5   | 
  6   | test.describe('Paid Flow Accessibility', () => {
  7   |   test.beforeEach(async ({ page }) => {
  8   |     await page.goto(`${BASE_URL}/pricing`);
  9   |   });
  10  | 
  11  |   test('Tab navigation reaches all interactive elements in paid flow', async ({ page }) => {
  12  |     // Navigate to pricing page
  13  |     await page.goto(`${BASE_URL}/pricing`);
  14  |     
  15  |     // Tab through all interactive elements
  16  |     const interactiveElements = await page.locator('button, a, input, select, textarea, [role="button"]').all();
  17  |     
  18  |     for (const element of interactiveElements) {
  19  |       await element.focus();
> 20  |       await expect(element).toBeFocused();
      |                             ^ Error: expect(locator).toBeFocused() failed
  21  |     }
  22  |   });
  23  | 
  24  |   test('Focus visible outlines present (3:1 contrast)', async ({ page }) => {
  25  |     await page.goto(`${BASE_URL}/pricing`);
  26  |     
  27  |     // Check that focus styles are applied
  28  |     const focusedElement = await page.evaluate(() => {
  29  |       const el = document.activeElement;
  30  |       if (!el) return null;
  31  |       const styles = window.getComputedStyle(el);
  32  |       return {
  33  |         outline: styles.outline,
  34  |         outlineWidth: styles.outlineWidth,
  35  |         outlineColor: styles.outlineColor,
  36  |         boxShadow: styles.boxShadow,
  37  |       };
  38  |     });
  39  |     
  40  |     // At minimum, there should be some focus indicator
  41  |     expect(focusedElement).not.toBeNull();
  42  |   });
  43  | 
  44  |   test('aria-live regions announce dynamic content (questions, diff, pack ready)', async ({ page }) => {
  45  |     await page.goto(`${BASE_URL}/pricing`);
  46  |     
  47  |     // Check for aria-live regions
  48  |     const liveRegions = await page.locator('[aria-live]').all();
  49  |     expect(liveRegions.length).toBeGreaterThan(0);
  50  |     
  51  |     // Verify they have appropriate values
  52  |     for (const region of liveRegions) {
  53  |       const liveValue = await region.getAttribute('aria-live');
  54  |       expect(['polite', 'assertive', 'off']).toContain(liveValue);
  55  |     }
  56  |   });
  57  | 
  58  |   test('MagicPassModal focus trap works', async ({ page }) => {
  59  |     await page.goto(`${BASE_URL}/pricing`);
  60  |     
  61  |     // Click buy button to open modal
  62  |     const buyButton = page.locator('button:has-text("Buy"), button:has-text("Purchase"), [data-testid="buy-button"]').first();
  63  |     if (await buyButton.isVisible()) {
  64  |       await buyButton.click();
  65  |       
  66  |       // Check focus is trapped in modal
  67  |       const modal = page.locator('[role="dialog"], .modal, [data-testid="magic-pass-modal"]').first();
  68  |       await expect(modal).toBeVisible();
  69  |       
  70  |       // Tab through modal elements - focus should not escape
  71  |       const focusableInModal = await modal.locator('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
  72  |       expect(focusableInModal.length).toBeGreaterThan(0);
  73  |     }
  74  |   });
  75  | 
  76  |   test('ToneSelector radio group keyboard navigation (arrows, Enter)', async ({ page }) => {
  77  |     await page.goto(`${BASE_URL}/pricing`);
  78  |     
  79  |     // Trigger paid flow to reach tone selector
  80  |     // This would require going through payment -> pass -> tailor flow
  81  |     // For now, check if tone selector component exists and is keyboard accessible
  82  |     const toneSelector = page.locator('[role="radiogroup"], .tone-selector, [data-testid="tone-selector"]').first();
  83  |     
  84  |     if (await toneSelector.isVisible()) {
  85  |       const radioButtons = await toneSelector.locator('[role="radio"], input[type="radio"]').all();
  86  |       expect(radioButtons.length).toBe(3); // fresher, junior, senior
  87  |       
  88  |       // Test arrow key navigation
  89  |       await radioButtons[0].focus();
  90  |       await page.keyboard.press('ArrowRight');
  91  |       await expect(radioButtons[1]).toBeFocused();
  92  |     }
  93  |   });
  94  | 
  95  |   test('EvidenceInterviewer textarea + submit accessible', async ({ page }) => {
  96  |     await page.goto(`${BASE_URL}/pricing`);
  97  |     
  98  |     // Check for interviewer component
  99  |     const interviewer = page.locator('[data-testid="evidence-interviewer"], .evidence-interviewer').first();
  100 |     
  101 |     if (await interviewer.isVisible()) {
  102 |       const textarea = interviewer.locator('textarea').first();
  103 |       const submitButton = interviewer.locator('button[type="submit"], button:has-text("Submit")').first();
  104 |       
  105 |       await expect(textarea).toBeVisible();
  106 |       await expect(submitButton).toBeVisible();
  107 |       
  108 |       // Check textarea has label
  109 |       const textareaId = await textarea.getAttribute('id');
  110 |       const label = page.locator(`label[for="${textareaId}"]`);
  111 |       await expect(label).toBeVisible();
  112 |     }
  113 |   });
  114 | 
  115 |   test('SideBySideDiff Accept/Reject buttons keyboard accessible', async ({ page }) => {
  116 |     await page.goto(`${BASE_URL}/pricing`);
  117 |     
  118 |     const diffComponent = page.locator('[data-testid="side-by-side-diff"], .side-by-side-diff').first();
  119 |     
  120 |     if (await diffComponent.isVisible()) {
```