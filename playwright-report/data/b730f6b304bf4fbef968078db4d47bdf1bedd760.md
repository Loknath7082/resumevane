# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\production-gate.spec.ts >> Production Gate - Paid Mode UI Triggers >> Turnstile widget renders
- Location: tests\e2e\production-gate.spec.ts:346:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/
Call log:
  - navigating to "http://localhost:4321/", waiting until "load"

```

# Test source

```ts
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
> 347 |     await page.goto(BASE_URL);
      |                ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/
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
```