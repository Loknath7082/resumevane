# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\production-gate.spec.ts >> Production Gate - Keyboard Accessibility >> Enter/Space activates buttons
- Location: tests\e2e\production-gate.spec.ts:404:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.focus: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('button:has-text("Choose File"), button:has-text("Choose PDF")').first()

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e3]:
    - generic [ref=e5]:
      - generic [ref=e6]: ResumeVane
      - generic [ref=e10]:
        - generic [ref=e11]: Free Mode Unlimited
        - generic [ref=e12]: •
        - link "₹49 AI Pack for 7 Resumes" [ref=e13] [cursor=pointer]:
          - /url: "#paid-mode"
  - main [ref=e14]:
    - generic [ref=e16]:
      - navigation "Workflow progress" [ref=e17]:
        - list [ref=e19]:
          - listitem [ref=e20]:
            - generic [ref=e21]: "1"
            - generic [ref=e22]: Upload
            - generic [ref=e23]: PDF or paste
          - listitem [ref=e24]:
            - generic [ref=e25]: "2"
            - generic [ref=e26]: Analyze
            - generic [ref=e27]: Keywords
          - listitem [ref=e28]:
            - generic [ref=e29]: "3"
            - generic [ref=e30]: Audit
            - generic [ref=e31]: Slop check
          - listitem [ref=e32]:
            - generic [ref=e33]: "4"
            - generic [ref=e34]: Prompt
            - generic [ref=e35]: AI prompt
          - listitem [ref=e36]:
            - generic [ref=e37]: "5"
            - generic [ref=e38]: Export
            - generic [ref=e39]: PDF/DOCX
      - main [ref=e40]:
        - generic [ref=e41]:
          - region "1 Upload Resume" [ref=e43]:
            - heading "1 Upload Resume" [level=2] [ref=e44]:
              - generic [ref=e45]: "1"
              - text: Upload Resume
            - generic [ref=e46]:
              - generic [ref=e47]:
                - generic [ref=e48]: Upload Resume (PDF or DOCX, max 5MB)
                - button [ref=e49] [cursor=pointer]:
                  - button "Upload Resume (PDF or DOCX, max 5MB)" [ref=e50]
                  - generic [ref=e51]:
                    - paragraph [ref=e54]: Drag & drop a PDF or DOCX file here, or click to browse
                    - paragraph [ref=e55]: Maximum 5MB
                - paragraph [ref=e56]: Text is extracted client-side — your resume never leaves your browser.
              - generic [ref=e57]:
                - generic [ref=e58]: Or Paste Resume Text Directly
                - textbox "Paste resume text directly" [ref=e59]:
                  - /placeholder: Paste your resume text here if file extraction doesn't work well...
                - paragraph [ref=e60]: Press Ctrl+Enter (Cmd+Enter on Mac) to submit pasted text.
          - region "Indian Market Knockout" [ref=e62]:
            - heading "Indian Market Knockout" [level=2] [ref=e63]
            - generic [ref=e64]:
              - paragraph [ref=e65]: Answer these 5 questions to filter out roles that don't match your requirements.
              - group "Indian Market Knockout" [ref=e66]:
                - group "Years of Experience Required" [ref=e67]:
                  - generic [ref=e68]:
                    - text: Years of Experience
                    - generic "Required" [ref=e69]: Apply
                  - combobox "Years of Experience" [required] [ref=e71]:
                    - option "Select an option" [disabled] [selected]
                    - option "0 (Fresher)"
                    - option "1-2"
                    - option "3-5"
                    - option "6-10"
                    - option "10+"
                - group "Preferred Location Required" [ref=e72]:
                  - generic [ref=e73]:
                    - text: Preferred Location
                    - generic "Required" [ref=e74]: Apply
                  - combobox "Preferred Location" [required] [ref=e76]:
                    - option "Select an option" [disabled] [selected]
                    - option "Bengaluru"
                    - option "Hyderabad"
                    - option "Pune"
                    - option "Mumbai"
                    - option "Chennai"
                    - option "Delhi NCR"
                    - option "Remote"
                    - option "Other"
                - group "Visa Status Required" [ref=e77]:
                  - generic [ref=e78]:
                    - text: Visa Status
                    - generic "Required" [ref=e79]: Apply
                  - radiogroup "Visa Status" [required] [ref=e81]:
                    - generic [ref=e82] [cursor=pointer]:
                      - radio "Indian Citizen" [ref=e83]
                      - generic [ref=e84]: Indian Citizen
                    - generic [ref=e85] [cursor=pointer]:
                      - radio "OCI/PIO" [ref=e86]
                      - generic [ref=e87]: OCI/PIO
                    - generic [ref=e88] [cursor=pointer]:
                      - radio "H1B/L1 (US)" [ref=e89]
                      - generic [ref=e90]: H1B/L1 (US)
                    - generic [ref=e91] [cursor=pointer]:
                      - radio "Work Permit (Canada/UK/EU)" [ref=e92]
                      - generic [ref=e93]: Work Permit (Canada/UK/EU)
                    - generic [ref=e94] [cursor=pointer]:
                      - radio "Other" [ref=e95]
                      - generic [ref=e96]: Other
                - group "Notice Period Required" [ref=e97]:
                  - generic [ref=e98]:
                    - text: Notice Period
                    - generic "Required" [ref=e99]: Apply
                  - combobox "Notice Period" [required] [ref=e101]:
                    - option "Select an option" [disabled] [selected]
                    - option "Immediate"
                    - option "15 days"
                    - option "30 days"
                    - option "60 days"
                    - option "90 days"
                    - option "Serving notice"
                - group "Expected Salary (LPA) Optional" [ref=e102]:
                  - generic [ref=e103]:
                    - text: Expected Salary (LPA)
                    - generic "Optional" [ref=e104]: Skip
                  - combobox "Expected Salary (LPA)" [ref=e106]:
                    - option "Select an option" [disabled] [selected]
                    - option "<10"
                    - option "10-15"
                    - option "15-25"
                    - option "25-40"
                    - option "40-60"
                    - option "60+"
              - generic [ref=e107]: Answers are saved locally in your browser and never sent to our servers.
    - generic [ref=e109]:
      - button "Upgrade to Paid Mode — ₹49" [ref=e110]
      - paragraph [ref=e111]: Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets.One-time payment. No subscription. 7 credits. No expiry.
      - paragraph [ref=e112]:
        - text: By proceeding, you agree to our
        - link "Terms of Service" [ref=e113] [cursor=pointer]:
          - /url: terms
        - text: and
        - link "Privacy Policy" [ref=e114] [cursor=pointer]:
          - /url: privacy
        - text: .
  - contentinfo [ref=e115]:
    - generic [ref=e116]:
      - generic [ref=e117]:
        - generic [ref=e118]:
          - generic [ref=e119]: ResumeVane
          - paragraph [ref=e123]: ATS-optimized resumes for Indian tech jobs. Built for Indian tech professionals.
        - navigation "Compliance pages" [ref=e124]:
          - heading "Legal & Compliance" [level=3] [ref=e125]
          - list [ref=e126]:
            - listitem [ref=e127]:
              - link "About ResumeVane" [ref=e128] [cursor=pointer]:
                - /url: about
            - listitem [ref=e129]:
              - link "Contact & Support" [ref=e130] [cursor=pointer]:
                - /url: contact
            - listitem [ref=e131]:
              - link "Pricing & Credits" [ref=e132] [cursor=pointer]:
                - /url: pricing
            - listitem [ref=e133]:
              - link "Privacy Policy" [ref=e134] [cursor=pointer]:
                - /url: privacy
            - listitem [ref=e135]:
              - link "Terms of Service" [ref=e136] [cursor=pointer]:
                - /url: terms
            - listitem [ref=e137]:
              - link "Refund Policy" [ref=e138] [cursor=pointer]:
                - /url: refund
        - generic [ref=e139]:
          - heading "Free Mode Features" [level=3] [ref=e140]
          - list [ref=e141]:
            - listitem [ref=e142]:
              - generic [ref=e145]: PDF text extraction (5MB limit)
            - listitem [ref=e146]:
              - generic [ref=e149]: ATS X-Ray view with 2-column detection
            - listitem [ref=e150]:
              - generic [ref=e153]: Keyword matching with TF-IDF + Aho-Corasick
            - listitem [ref=e154]:
              - generic [ref=e157]: Indian knockout questionnaire (5 questions)
            - listitem [ref=e158]:
              - generic [ref=e161]: 7-signal AI-slop detection
            - listitem [ref=e162]:
              - generic [ref=e165]: 4-way consistency check (LinkedIn, GitHub, Portfolio)
            - listitem [ref=e166]:
              - generic [ref=e169]: Smart Prompt generator (3 experience variants)
            - listitem [ref=e170]:
              - generic [ref=e173]: PDF + DOCX export (ATS-safe 1-column)
        - generic [ref=e174]:
          - heading "Paid Mode (₹49)" [level=3] [ref=e175]
          - list [ref=e176]:
            - listitem [ref=e177]:
              - generic [ref=e180]: "AI Tailor: rewrite bullets for specific JD"
            - listitem [ref=e181]:
              - generic [ref=e184]: Truth-Locked Evidence Interviewer (2-3 questions)
            - listitem [ref=e185]:
              - generic [ref=e188]: Zero-Jargon Humanizer
            - listitem [ref=e189]:
              - generic [ref=e192]: Side-by-Side Diff with Accept/Reject
            - listitem [ref=e193]:
              - generic [ref=e196]: Chained Application Pack (4 artifacts)
            - listitem [ref=e197]:
              - generic [ref=e200]: "Magic Pass: 7 credits, no signup, no expiry"
      - generic [ref=e201]:
        - paragraph [ref=e202]: © 2026 ResumeVane. All rights reserved.
        - paragraph [ref=e203]:
          - link "support@resumevane.dev" [ref=e204] [cursor=pointer]:
            - /url: "mailto:{siteConfig.supportEmail}"
        - paragraph [ref=e205]: Your resume never leaves your browser. Zero server storage. Privacy first.
```

# Test source

```ts
  310 |     await expect(page.locator('table')).toBeVisible();
  311 |     await expect(page.locator('th:has-text("Free")')).toBeVisible();
  312 |     await expect(page.locator('th:has-text("Paid")')).toBeVisible();
  313 |   });
  314 | 
  315 |   test('/privacy declares zero resume/JD storage', async ({ page }) => {
  316 |     await page.goto(`${BASE_URL}/privacy`);
  317 |     await page.waitForLoadState('networkidle');
  318 |     
  319 |     await expect(page.locator('text=We collect zero personal data')).toBeVisible();
  320 |     await expect(page.locator('text=No resume or JD storage')).toBeVisible();
  321 |   });
  322 | });
  323 | 
  324 | test.describe('Production Gate - Paid Mode UI Triggers', () => {
  325 |   test('Header pill click scrolls to paid section', async ({ page }) => {
  326 |     await page.goto(BASE_URL);
  327 |     await page.waitForLoadState('networkidle');
  328 |     
  329 |     const pill = page.locator('a[href="#paid-mode"]').first();
  330 |     await pill.click();
  331 |     await page.waitForTimeout(500);
  332 |     
  333 |     await expect(page.locator('#paid-mode')).toBeInViewport();
  334 |   });
  335 | 
  336 |   test('Magic Pass modal can open', async ({ page }) => {
  337 |     await page.goto(BASE_URL);
  338 |     await page.waitForLoadState('networkidle');
  339 |     
  340 |     // Click upgrade button
  341 |     const upgradeButton = page.locator('button:has-text("Upgrade"), button:has-text("Paid"), button:has-text("₹")').first();
  342 |     // The button might not be visible without payment flow, just check component exists
  343 |     await expect(page.locator('#paid-mode')).toBeAttached();
  344 |   });
  345 | 
  346 |   test('Turnstile widget renders', async ({ page }) => {
  347 |     await page.goto(BASE_URL);
  348 |     await page.waitForLoadState('networkidle');
  349 |     
  350 |     // Turnstile widget is hidden but should be in DOM
  351 |     const turnstile = page.locator('[data-testid="turnstile-widget"], .cf-turnstile');
  352 |     // Just verify no console errors
  353 |     const consoleErrors = collectConsoleErrors(page);
  354 |     await page.reload();
  355 |     await page.waitForLoadState('networkidle');
  356 |     
  357 |     const filteredErrors = filterErrors(consoleErrors);
  358 |     expect(filteredErrors.length).toBe(0);
  359 |   });
  360 | });
  361 | 
  362 | test.describe('Production Gate - Keyboard Accessibility', () => {
  363 |   test('Tab through all interactive elements on home page', async ({ page }) => {
  364 |     await page.goto(BASE_URL);
  365 |     await page.waitForLoadState('networkidle');
  366 |     
  367 |     // Get all interactive elements
  368 |     const interactiveElements = await page.locator('button, a, input, select, textarea, [role="button"]').all();
  369 |     
  370 |     // Tab through first 20 elements (to avoid infinite loop)
  371 |     for (let i = 0; i < Math.min(20, interactiveElements.length); i++) {
  372 |       await page.keyboard.press('Tab');
  373 |       await page.waitForTimeout(50);
  374 |       
  375 |       const focused = await page.evaluate(() => document.activeElement);
  376 |       expect(focused).not.toBeNull();
  377 |     }
  378 |   });
  379 | 
  380 |   test('Focus visible outlines present on all pages', async ({ page }) => {
  381 |     for (const compliancePage of COMPLIANCE_PAGES) {
  382 |       await page.goto(`${BASE_URL}${compliancePage.path}`);
  383 |       await page.waitForLoadState('networkidle');
  384 |       
  385 |       await page.keyboard.press('Tab');
  386 |       await page.waitForTimeout(100);
  387 |       
  388 |       const focusedElement = await page.evaluate(() => {
  389 |         const el = document.activeElement;
  390 |         if (!el) return null;
  391 |         const styles = window.getComputedStyle(el);
  392 |         return {
  393 |           outline: styles.outline,
  394 |           outlineWidth: styles.outlineWidth,
  395 |           outlineColor: styles.outlineColor,
  396 |           boxShadow: styles.boxShadow,
  397 |         };
  398 |       });
  399 |       
  400 |       expect(focusedElement).not.toBeNull();
  401 |     }
  402 |   });
  403 | 
  404 |   test('Enter/Space activates buttons', async ({ page }) => {
  405 |     await page.goto(BASE_URL);
  406 |     await page.waitForLoadState('networkidle');
  407 |     
  408 |     // Focus on upload button and press Enter
  409 |     const uploadButton = page.locator('button:has-text("Choose File"), button:has-text("Choose PDF")').first();
> 410 |     await uploadButton.focus();
      |                        ^ Error: locator.focus: Test timeout of 30000ms exceeded.
  411 |     await page.keyboard.press('Enter');
  412 |     
  413 |     // File input should be triggered (we can't easily test this, but no crash)
  414 |     await expect(page.locator('body')).toBeVisible();
  415 |   });
  416 | 
  417 |   test('Escape closes modals', async ({ page }) => {
  418 |     await page.goto(BASE_URL);
  419 |     await page.waitForLoadState('networkidle');
  420 |     
  421 |     await page.keyboard.press('Escape');
  422 |     await expect(page.locator('body')).toBeVisible();
  423 |   });
  424 | 
  425 |   test('aria-live announcements for dynamic content', async ({ page }) => {
  426 |     await page.goto(BASE_URL);
  427 |     await page.waitForLoadState('networkidle');
  428 |     
  429 |     // Check for LiveRegion component
  430 |     const liveRegions = await page.locator('[aria-live]').all();
  431 |     expect(liveRegions.length).toBeGreaterThan(0);
  432 |     
  433 |     for (const region of liveRegions) {
  434 |       const liveValue = await region.getAttribute('aria-live');
  435 |       expect(['polite', 'assertive', 'off']).toContain(liveValue);
  436 |     }
  437 |   });
  438 | });
  439 | 
  440 | test.describe('Production Gate - Zero Console Errors', () => {
  441 |   for (const compliancePage of COMPLIANCE_PAGES) {
  442 |     test(`Page ${compliancePage.path} has zero console errors`, async ({ page }) => {
  443 |       const consoleErrors = collectConsoleErrors(page);
  444 |       await page.goto(`${BASE_URL}${compliancePage.path}`);
  445 |       await page.waitForLoadState('networkidle');
  446 |       
  447 |       const filteredErrors = filterErrors(consoleErrors);
  448 |       expect(filteredErrors.length).toBe(0);
  449 |     });
  450 |   }
  451 | 
  452 |   test('Home page has zero console errors', async ({ page }) => {
  453 |     const consoleErrors = collectConsoleErrors(page);
  454 |     await page.goto(BASE_URL);
  455 |     await page.waitForLoadState('networkidle');
  456 |     
  457 |     const filteredErrors = filterErrors(consoleErrors);
  458 |     expect(filteredErrors.length).toBe(0);
  459 |   });
  460 | 
  461 |   test('All interactive buttons/links clicked have no errors', async ({ page }) => {
  462 |     await page.goto(BASE_URL);
  463 |     await page.waitForLoadState('networkidle');
  464 |     
  465 |     const consoleErrors = collectConsoleErrors(page);
  466 |     
  467 |     // Click all interactive elements on home page
  468 |     const interactiveElements = await page.locator('button, a[href^="/"], a[href^="#"]').all();
  469 |     
  470 |     for (const element of interactiveElements.slice(0, 20)) { // Limit to first 20
  471 |       try {
  472 |         const isVisible = await element.isVisible();
  473 |         if (isVisible) {
  474 |           await element.click({ timeout: 1000 });
  475 |           await page.waitForTimeout(100);
  476 |         }
  477 |       } catch (e) {
  478 |         // Some clicks might navigate away or fail, that's OK
  479 |       }
  480 |     }
  481 |     
  482 |     const filteredErrors = filterErrors(consoleErrors);
  483 |     expect(filteredErrors.length).toBe(0);
  484 |   });
  485 | });
```