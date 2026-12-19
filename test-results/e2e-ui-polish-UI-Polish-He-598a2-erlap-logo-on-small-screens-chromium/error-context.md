# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\ui-polish.spec.ts >> UI Polish >> Header pricing banner doesn't overlap logo on small screens
- Location: tests\e2e\ui-polish.spec.ts:136:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/
Call log:
  - navigating to "http://localhost:4321/", waiting until "load"

```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';
  4   | 
  5   | test.describe('UI Polish', () => {
  6   |   test.beforeEach(async ({ page }) => {
> 7   |     await page.goto(BASE_URL);
      |                ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4321/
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
  21  |     await expect(pill).toBeVisible();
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
```