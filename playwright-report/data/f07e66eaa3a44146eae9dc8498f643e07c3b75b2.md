# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\production-gate.spec.ts >> Production Gate - Paid Mode UI Triggers >> Header pill click scrolls to paid section
- Location: tests\e2e\production-gate.spec.ts:325:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('a[href="#paid-mode"]').first()

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e3]:
    - generic [ref=e5]:
      - link "ResumeVane - Home" [ref=e6] [cursor=pointer]:
        - /url: ""
        - generic [ref=e9]: ResumeVane
      - generic [ref=e10]:
        - navigation "Main navigation" [ref=e11]:
          - link "Pricing" [ref=e12] [cursor=pointer]:
            - /url: pricing
          - link "About" [ref=e13] [cursor=pointer]:
            - /url: about
        - link "7 AI Resumes for ₹49" [ref=e14] [cursor=pointer]:
          - /url: "#paid-mode"
  - main [ref=e16]:
    - generic [ref=e18]:
      - region "Check your resume for ATS — and see what to fix" [ref=e19]:
        - generic [ref=e20]:
          - heading "Check your resume for ATS — and see what to fix" [level=1] [ref=e21]
          - paragraph [ref=e22]: Upload your resume to find missing keywords and formatting issues in seconds — free, private, and no sign-up. Want AI to rewrite it for a job? Get 7 tailored resumes for ₹49.
          - generic [ref=e23]:
            - generic [ref=e24]: 100% private (stays on your device)
            - generic [ref=e27]: No sign-up needed
            - generic [ref=e30]: Free ATS check (PDF & DOCX)
      - 'region "Step 1: Upload Resume" [ref=e33]':
        - generic [ref=e34]:
          - generic [ref=e35]:
            - 'heading "Step 1: Upload Resume" [level=2] [ref=e36]'
            - generic [ref=e37]:
              - generic [ref=e38]:
                - generic [ref=e39] [cursor=pointer]: Upload Resume (PDF or DOCX, max 5MB)
                - button [ref=e40] [cursor=pointer]:
                  - button "Upload Resume (PDF or DOCX, max 5MB)" [ref=e41]
                  - generic [ref=e42]:
                    - paragraph [ref=e45]: Drag & drop a PDF or DOCX file here, or click to browse
                    - paragraph [ref=e46]: Maximum 5MB
                - paragraph [ref=e47]: Text is extracted client-side — your resume never leaves your browser.
              - generic [ref=e48]:
                - generic [ref=e49] [cursor=pointer]: Or Paste Resume Text Directly
                - textbox "Paste resume text directly" [ref=e50]:
                  - /placeholder: Paste your resume text here if file extraction doesn't work well...
                - paragraph [ref=e51]: Press Ctrl+Enter (Cmd+Enter on Mac) to submit pasted text.
          - generic [ref=e52]:
            - 'heading "Step 2: Paste Job Description & Check" [level=2] [ref=e53]'
            - generic [ref=e54]:
              - generic [ref=e55]:
                - generic [ref=e56] [cursor=pointer]: Paste Job Description
                - textbox "Paste Job Description" [ref=e57]:
                  - /placeholder: Paste the job description here to analyze keyword matches, readability, and more...
                - paragraph [ref=e58]: Keywords will be extracted and matched against your resume automatically.
              - generic [ref=e59]:
                - heading "Experience Level" [level=4] [ref=e60]
                - radiogroup "Select experience level" [ref=e61]:
                  - generic [ref=e62] [cursor=pointer]:
                    - radio "Fresher (0 years) Focus on academic projects, internships, coursework, and learning potential" [ref=e63]
                    - generic [ref=e64]:
                      - text: Fresher (0 years)
                      - paragraph [ref=e65]: Focus on academic projects, internships, coursework, and learning potential
                  - generic [ref=e66] [cursor=pointer]:
                    - radio "Junior (0–2 years) Focus on early career contributions, specific skills, and growth trajectory" [checked] [ref=e67]
                    - generic [ref=e68]:
                      - text: Junior (0–2 years)
                      - paragraph [ref=e69]: Focus on early career contributions, specific skills, and growth trajectory
                  - generic [ref=e70] [cursor=pointer]:
                    - radio "Senior (3+ years) Focus on leadership, architecture, business impact, and mentorship" [ref=e71]
                    - generic [ref=e72]:
                      - text: Senior (3+ years)
                      - paragraph [ref=e73]: Focus on leadership, architecture, business impact, and mentorship
              - button "Check My Resume Free" [disabled] [ref=e74]
              - paragraph [ref=e76]: Upload your resume first to enable the check.
    - generic [ref=e79]:
      - button "Upgrade to Paid Mode — ₹49" [ref=e80] [cursor=pointer]
      - paragraph [ref=e81]: Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets.One-time payment. No subscription. 7 credits. No expiry.
      - paragraph [ref=e82]:
        - text: By proceeding, you agree to our
        - link "Terms of Service" [ref=e83] [cursor=pointer]:
          - /url: terms
        - text: and
        - link "Privacy Policy" [ref=e84] [cursor=pointer]:
          - /url: privacy
        - text: .
  - contentinfo [ref=e85]:
    - generic [ref=e86]:
      - generic [ref=e87]:
        - generic [ref=e88]:
          - generic [ref=e89]: ResumeVane
          - paragraph [ref=e93]: Check if your resume passes ATS filters. Built for Indian tech professionals.
        - navigation "Legal and compliance pages" [ref=e94]:
          - heading "Legal & Compliance" [level=3] [ref=e95]
          - list [ref=e96]:
            - listitem [ref=e97]:
              - link "About ResumeVane" [ref=e98] [cursor=pointer]:
                - /url: about
            - listitem [ref=e99]:
              - link "Contact & Support" [ref=e100] [cursor=pointer]:
                - /url: contact
            - listitem [ref=e101]:
              - link "Pricing & Credits" [ref=e102] [cursor=pointer]:
                - /url: pricing
            - listitem [ref=e103]:
              - link "Privacy Policy" [ref=e104] [cursor=pointer]:
                - /url: privacy
            - listitem [ref=e105]:
              - link "Terms of Service" [ref=e106] [cursor=pointer]:
                - /url: terms
            - listitem [ref=e107]:
              - link "Refund Policy" [ref=e108] [cursor=pointer]:
                - /url: refund
        - generic [ref=e109]:
          - heading "Privacy & Support" [level=3] [ref=e110]
          - list [ref=e111]:
            - listitem [ref=e112]:
              - link "support@resumevane.dev" [ref=e113] [cursor=pointer]:
                - /url: "mailto:{siteConfig.supportEmail}"
            - listitem [ref=e116]:
              - paragraph [ref=e117]: Your resume never leaves your browser. Zero server storage. Privacy first.
      - generic [ref=e118]:
        - paragraph [ref=e119]: © 2026 ResumeVane. All rights reserved.
        - navigation "Footer navigation" [ref=e120]:
          - link "Privacy" [ref=e121] [cursor=pointer]:
            - /url: privacy
          - link "Terms" [ref=e122] [cursor=pointer]:
            - /url: terms
          - link "Refund Policy" [ref=e123] [cursor=pointer]:
            - /url: refund
```

# Test source

```ts
  230 |     await page.goto(BASE_URL);
  231 |     await page.waitForLoadState('networkidle');
  232 |     
  233 |     // Paste resume and JD, generate prompt
  234 |     const pasteArea = page.locator('#paste-text');
  235 |     await pasteArea.fill('Software Engineer with React experience');
  236 |     await page.keyboard.press('Control+Enter');
  237 |     
  238 |     await page.waitForTimeout(500);
  239 |     
  240 |     const jdInput = page.locator('#jd-input');
  241 |     await jdInput.fill('React developer needed');
  242 |     
  243 |     await page.waitForTimeout(2000);
  244 |     
  245 |     const generateButton = page.locator('button:has-text("Generate Prompt")');
  246 |     await generateButton.click();
  247 |     
  248 |     await page.waitForTimeout(1000);
  249 |     
  250 |     // Check export section appears
  251 |     await expect(page.locator('text=Export Your Resume')).toBeVisible();
  252 |     
  253 |     // Check export buttons exist
  254 |     const pdfButton = page.locator('button:has-text("Download PDF"), a[download*=".pdf"]');
  255 |     const docxButton = page.locator('button:has-text("Download DOCX"), a[download*=".docx"]');
  256 |     
  257 |     await expect(pdfButton.first()).toBeVisible();
  258 |     await expect(docxButton.first()).toBeVisible();
  259 |   });
  260 | });
  261 | 
  262 | test.describe('Production Gate - Compliance Pages', () => {
  263 |   for (const compliancePage of COMPLIANCE_PAGES) {
  264 |     test(`Compliance page ${compliancePage.path} loads 200 OK`, async ({ page }) => {
  265 |       const consoleErrors = collectConsoleErrors(page);
  266 |       const response = await page.goto(`${BASE_URL}${compliancePage.path}`);
  267 |       
  268 |       expect(response?.status()).toBe(200);
  269 |       await page.waitForLoadState('networkidle');
  270 |       
  271 |       const filteredErrors = filterErrors(consoleErrors);
  272 |       expect(filteredErrors.length).toBe(0);
  273 |     });
  274 | 
  275 |     test(`Compliance page ${compliancePage.path} has content from siteConfig`, async ({ page }) => {
  276 |       await page.goto(`${BASE_URL}${compliancePage.path}`);
  277 |       await page.waitForLoadState('networkidle');
  278 |       
  279 |       // Check heading exists
  280 |       await expect(page.locator(`h1, h2`).first()).toBeVisible();
  281 |     });
  282 | 
  283 |     test(`Compliance page ${compliancePage.path} has SEO tags`, async ({ page }) => {
  284 |       await page.goto(`${BASE_URL}${compliancePage.path}`);
  285 |       await page.waitForLoadState('networkidle');
  286 |       
  287 |       // Check meta description
  288 |       await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
  289 |       
  290 |       // Check canonical
  291 |       await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`^https://`));
  292 |       
  293 |       // Check Open Graph
  294 |       await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /.+/);
  295 |       await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /.+/);
  296 |       await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`^https://`));
  297 |       
  298 |       // Check Twitter
  299 |       await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  300 |       
  301 |       // Check JSON-LD
  302 |       await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  303 |     });
  304 |   }
  305 | 
  306 |   test('/pricing shows free vs paid comparison table', async ({ page }) => {
  307 |     await page.goto(`${BASE_URL}/pricing`);
  308 |     await page.waitForLoadState('networkidle');
  309 |     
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
> 330 |     await pill.click();
      |                ^ Error: locator.click: Test timeout of 30000ms exceeded.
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
  410 |     await uploadButton.focus();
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
```