# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\production-gate.spec.ts >> Production Gate - Compliance Pages >> Compliance page /contact has content from siteConfig
- Location: tests\e2e\production-gate.spec.ts:275:5

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/contact
Call log:
  - navigating to "http://localhost:4321/contact", waiting until "load"

```

# Test source

```ts
  176 |     
  177 |     await page.waitForTimeout(1000);
  178 |     
  179 |     // Check slop detection section renders
  180 |     await expect(page.locator('text=AI-Slop Detection')).toBeVisible();
  181 |   });
  182 | 
  183 |   test.skip('Consistency check runs without error - requires React island hydration', async ({ page }) => {
  184 |     await page.goto(BASE_URL);
  185 |     await page.waitForLoadState('networkidle');
  186 |     
  187 |     // Paste resume
  188 |     const pasteArea = page.locator('#paste-text');
  189 |     await pasteArea.fill('Software Engineer at Google. Also worked at Microsoft.');
  190 |     await page.keyboard.press('Control+Enter');
  191 |     
  192 |     await page.waitForTimeout(1000);
  193 |     
  194 |     // Check consistency check section renders
  195 |     await expect(page.locator('text=4-Way Consistency Check')).toBeVisible();
  196 |   });
  197 | 
  198 |   test.skip('Smart prompt generates with experience level - requires React island hydration', async ({ page }) => {
  199 |     await page.goto(BASE_URL);
  200 |     await page.waitForLoadState('networkidle');
  201 |     
  202 |     // Paste resume and JD
  203 |     const pasteArea = page.locator('#paste-text');
  204 |     await pasteArea.fill('Software Engineer with React experience');
  205 |     await page.keyboard.press('Control+Enter');
  206 |     
  207 |     await page.waitForTimeout(500);
  208 |     
  209 |     const jdInput = page.locator('#jd-input');
  210 |     await jdInput.fill('React developer needed');
  211 |     
  212 |     await page.waitForTimeout(2000);
  213 |     
  214 |     // Select experience level
  215 |     const fresherRadio = page.locator('input[value="fresher"]');
  216 |     await fresherRadio.check();
  217 |     
  218 |     // Click generate prompt
  219 |     const generateButton = page.locator('button:has-text("Generate Prompt")');
  220 |     await generateButton.click();
  221 |     
  222 |     // Wait for prompt generation
  223 |     await page.waitForTimeout(1000);
  224 |     
  225 |     // Check prompt generated
  226 |     await expect(page.locator('text=Generated Prompt')).toBeVisible();
  227 |   });
  228 | 
  229 |   test.skip('Export PDF/DOCX download triggers - requires React island hydration', async ({ page }) => {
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
> 276 |       await page.goto(`${BASE_URL}${compliancePage.path}`);
      |                  ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/contact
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
```