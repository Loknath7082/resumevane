# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\paid-flow-a11y.spec.ts >> Paid Flow Accessibility >> aria-live regions announce dynamic content (questions, diff, pack ready)
- Location: tests\e2e\paid-flow-a11y.spec.ts:44:3

# Error details

```
Error: expect(received).toBeGreaterThan(expected)

Expected: > 0
Received:   0
```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - banner [ref=f1e2]:
    - generic [ref=f1e4]:
      - link "ResumeVane - Home" [ref=f1e5] [cursor=pointer]:
        - /url: /
        - generic [ref=f1e8]: ResumeVane
      - generic [ref=f1e9]:
        - navigation "Main navigation" [ref=f1e10]:
          - link "Pricing" [ref=f1e11] [cursor=pointer]:
            - /url: ""
          - link "About" [ref=f1e12] [cursor=pointer]:
            - /url: /about
        - link "7 AI Resumes for ₹49" [ref=f1e13] [cursor=pointer]:
          - /url: /#checkout
  - main [ref=f1e15]:
    - region "Simple, Transparent Pricing" [ref=f1e16]:
      - heading "Simple, Transparent Pricing" [level=2] [ref=f1e17]
      - paragraph [ref=f1e18]: All core features are free forever. Pay only for AI-powered tailoring and advanced evidence tools.
      - table [ref=f1e20]:
        - rowgroup [ref=f1e21]:
          - row [ref=f1e22]:
            - columnheader "Feature" [ref=f1e23]
            - columnheader "Free" [ref=f1e24]
            - columnheader "Paid (₹49 / 7 credits)" [ref=f1e25]
        - rowgroup [ref=f1e26]:
          - row [ref=f1e27]:
            - cell "Upload PDF or DOCX (up to 5MB) — text extracted in your browser" [ref=f1e28]
            - cell "✓ Included" [ref=f1e29]
            - cell "✓ Included" [ref=f1e30]
          - row [ref=f1e31]:
            - 'cell "ATS X-Ray: see exactly what recruiters see" [ref=f1e32]'
            - cell "✓ Included" [ref=f1e33]
            - cell "✓ Included" [ref=f1e34]
          - row [ref=f1e35]:
            - cell "Keyword match against job descriptions" [ref=f1e36]
            - cell "✓ Included" [ref=f1e37]
            - cell "✓ Included" [ref=f1e38]
          - row [ref=f1e39]:
            - cell "Indian market fit questionnaire (5 questions)" [ref=f1e40]
            - cell "✓ Included" [ref=f1e41]
            - cell "✓ Included" [ref=f1e42]
          - row [ref=f1e43]:
            - cell "Buzzword & cliché detection" [ref=f1e44]
            - cell "✓ Included" [ref=f1e45]
            - cell "✓ Included" [ref=f1e46]
          - row [ref=f1e47]:
            - cell "Profile consistency check (LinkedIn, GitHub, Portfolio)" [ref=f1e48]
            - cell "✓ Included" [ref=f1e49]
            - cell "✓ Included" [ref=f1e50]
          - row [ref=f1e51]:
            - cell "Generate a structured AI prompt for tailoring" [ref=f1e52]
            - cell "✓ Included" [ref=f1e53]
            - cell "✓ Included" [ref=f1e54]
          - row [ref=f1e55]:
            - cell "Download as PDF or DOCX (ATS-safe single column)" [ref=f1e56]
            - cell "✓ Included" [ref=f1e57]
            - cell "✓ Included" [ref=f1e58]
          - row [ref=f1e59]:
            - 'cell "AI Tailor: rewrite bullets for a specific job" [ref=f1e60]'
            - cell "—" [ref=f1e61]
            - cell "✓ Included" [ref=f1e62]
          - row [ref=f1e63]:
            - 'cell "Evidence Interviewer: 2–3 questions to capture your real impact" [ref=f1e64]'
            - cell "—" [ref=f1e65]
            - cell "✓ Included" [ref=f1e66]
          - row [ref=f1e67]:
            - 'cell "Humanizer: strip buzzwords and clichés from your writing" [ref=f1e68]'
            - cell "—" [ref=f1e69]
            - cell "✓ Included" [ref=f1e70]
          - row [ref=f1e71]:
            - 'cell "Side-by-side diff: accept or reject each change" [ref=f1e72]'
            - cell "—" [ref=f1e73]
            - cell "✓ Included" [ref=f1e74]
          - row [ref=f1e75]:
            - 'cell "Application pack: tailored resume, LinkedIn sync, outreach draft, interview prep" [ref=f1e76]'
            - cell "—" [ref=f1e77]
            - cell "✓ Included" [ref=f1e78]
          - row [ref=f1e79]:
            - 'cell "Magic Pass: 7 credits for ₹49, no signup, no expiry, stored locally" [ref=f1e80]'
            - cell "—" [ref=f1e81]
            - cell "✓ Included" [ref=f1e82]
      - generic [ref=f1e83]:
        - paragraph [ref=f1e84]: "Magic Pass: 7 credits for ₹49. No signup. No expiry. Stored locally in your browser."
        - link "Get 7 AI Resumes for ₹49" [ref=f1e85] [cursor=pointer]:
          - /url: /#paid-mode
  - contentinfo [ref=f1e86]:
    - generic [ref=f1e87]:
      - generic [ref=f1e88]:
        - generic [ref=f1e89]:
          - generic [ref=f1e90]: ResumeVane
          - paragraph [ref=f1e94]: Check if your resume passes ATS filters. Built for Indian tech professionals.
        - navigation "Legal and compliance pages" [ref=f1e95]:
          - heading "Legal & Compliance" [level=3] [ref=f1e96]
          - list [ref=f1e97]:
            - listitem [ref=f1e98]:
              - link "About ResumeVane" [ref=f1e99] [cursor=pointer]:
                - /url: /about
            - listitem [ref=f1e100]:
              - link "Contact & Support" [ref=f1e101] [cursor=pointer]:
                - /url: /contact
            - listitem [ref=f1e102]:
              - link "Pricing & Credits" [ref=f1e103] [cursor=pointer]:
                - /url: ""
            - listitem [ref=f1e104]:
              - link "Privacy Policy" [ref=f1e105] [cursor=pointer]:
                - /url: /privacy
            - listitem [ref=f1e106]:
              - link "Terms of Service" [ref=f1e107] [cursor=pointer]:
                - /url: /terms
            - listitem [ref=f1e108]:
              - link "Refund Policy" [ref=f1e109] [cursor=pointer]:
                - /url: /refund
        - generic [ref=f1e110]:
          - heading "Privacy & Support" [level=3] [ref=f1e111]
          - list [ref=f1e112]:
            - listitem [ref=f1e113]:
              - link "support@resumevane.dev" [ref=f1e114] [cursor=pointer]:
                - /url: "mailto:{siteConfig.supportEmail}"
            - listitem [ref=f1e117]:
              - paragraph [ref=f1e118]: Your resume never leaves your browser. Zero server storage. Privacy first.
      - generic [ref=f1e119]:
        - paragraph [ref=f1e120]: © 2026 ResumeVane. All rights reserved.
        - navigation "Footer navigation" [ref=f1e121]:
          - link "Privacy" [ref=f1e122] [cursor=pointer]:
            - /url: /privacy
          - link "Terms" [ref=f1e123] [cursor=pointer]:
            - /url: /terms
          - link "Refund Policy" [ref=f1e124] [cursor=pointer]:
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
  20  |       await expect(element).toBeFocused();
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
> 49  |     expect(liveRegions.length).toBeGreaterThan(0);
      |                                ^ Error: expect(received).toBeGreaterThan(expected)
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
  121 |       const acceptButton = diffComponent.locator('button:has-text("Accept")').first();
  122 |       const rejectButton = diffComponent.locator('button:has-text("Reject")').first();
  123 |       
  124 |       await expect(acceptButton).toBeVisible();
  125 |       await expect(rejectButton).toBeVisible();
  126 |       
  127 |       // Test keyboard access
  128 |       await acceptButton.focus();
  129 |       await expect(acceptButton).toBeFocused();
  130 |       
  131 |       await page.keyboard.press('Tab');
  132 |       await expect(rejectButton).toBeFocused();
  133 |     }
  134 |   });
  135 | 
  136 |   test('PackDownloader download buttons keyboard accessible', async ({ page }) => {
  137 |     await page.goto(`${BASE_URL}/pricing`);
  138 |     
  139 |     const packDownloader = page.locator('[data-testid="pack-downloader"], .pack-downloader').first();
  140 |     
  141 |     if (await packDownloader.isVisible()) {
  142 |       const downloadButtons = await packDownloader.locator('button, a[download]').all();
  143 |       expect(downloadButtons.length).toBeGreaterThan(0);
  144 |       
  145 |       for (const button of downloadButtons) {
  146 |         await button.focus();
  147 |         await expect(button).toBeFocused();
  148 |       }
  149 |     }
```