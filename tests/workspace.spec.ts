import { test, expect } from '@playwright/test';

test.describe('Workspace Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the React island to hydrate
    await page.waitForSelector('.min-h-screen', { timeout: 10000 });
  });

  test('has no console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', error => {
      errors.push(error.message);
    });
    
    // Wait a bit for any async errors
    await page.waitForTimeout(2000);
    
    expect(errors).toHaveLength(0);
  });

  test('renders header with site name and pricing banner', async ({ page }) => {
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('header >> text=ResumeVane').first()).toBeVisible();
    await expect(page.locator('header >> text=Free Mode Unlimited').first()).toBeVisible();
    await expect(page.locator('header >> text=₹49').first()).toBeVisible();
  });

  test('renders upload resume section (Step 1)', async ({ page }) => {
    await expect(page.locator('#step1-heading')).toBeVisible();
    await expect(page.locator('text=Choose PDF').first()).toBeVisible();
    await expect(page.locator('text=Or Paste Resume Text Directly').first()).toBeVisible();
    await expect(page.locator('input[type="file"][accept=".pdf"]')).toBeVisible();
  });

  test('renders progress indicator with 5 steps', async ({ page }) => {
    await expect(page.locator('nav[aria-label="Workflow progress"]')).toBeVisible();
    await expect(page.locator('nav[aria-label="Workflow progress"] >> text=Upload').first()).toBeVisible();
    await expect(page.locator('nav[aria-label="Workflow progress"] >> text=Analyze').first()).toBeVisible();
    await expect(page.locator('nav[aria-label="Workflow progress"] >> text=Audit').first()).toBeVisible();
    await expect(page.locator('nav[aria-label="Workflow progress"] >> text=Prompt').first()).toBeVisible();
    await expect(page.locator('nav[aria-label="Workflow progress"] >> text=Export').first()).toBeVisible();
  });

  test('renders knockout quiz in sidebar', async ({ page }) => {
    await expect(page.locator('#knockout-heading')).toBeVisible();
    await expect(page.locator('text=Years of Experience').first()).toBeVisible();
    await expect(page.locator('text=Preferred Location').first()).toBeVisible();
    await expect(page.locator('text=Visa Status').first()).toBeVisible();
    await expect(page.locator('text=Notice Period').first()).toBeVisible();
    await expect(page.locator('text=Expected Salary').first()).toBeVisible();
  });

  test('renders footer with compliance links', async ({ page }) => {
    await expect(page.locator('footer')).toBeVisible();
    await expect(page.locator('footer >> a[href="/about"]')).toBeVisible();
    await expect(page.locator('footer >> a[href="/contact"]')).toBeVisible();
    await expect(page.locator('footer >> a[href="/pricing"]')).toBeVisible();
    await expect(page.locator('footer >> a[href="/privacy"]')).toBeVisible();
    await expect(page.locator('footer >> a[href="/terms"]')).toBeVisible();
    await expect(page.locator('footer >> a[href="/refund"]')).toBeVisible();
  });

  test('has FocusRing and LiveRegion accessibility components', async ({ page }) => {
    // FocusRing injects global styles - check for the style tag
    // The style might be in a script tag or injected differently in dev
    const allStyles = await page.locator('style').allTextContents();
    const hasFocusVisible = allStyles.some(s => s.includes('focus-visible'));
    expect(hasFocusVisible).toBe(true);
    
    // LiveRegion renders sr-only div with aria-live
    const liveRegion = page.locator('.sr-only[aria-live="polite"]');
    await expect(liveRegion).toBeAttached();
  });

  test('PDF upload dropzone is keyboard accessible', async ({ page }) => {
    const fileInput = page.locator('input[type="file"][accept=".pdf"]');
    // The input is sr-only, so it's visually hidden but exists
    await expect(fileInput).toBeAttached();
    
    // The button that triggers file input should be focusable
    const chooseButton = page.locator('button:has-text("Choose PDF")');
    await expect(chooseButton).toBeVisible();
    await chooseButton.focus();
    await expect(chooseButton).toBeFocused();
  });

  test('paste fallback textarea is present', async ({ page }) => {
    const pasteTextarea = page.locator('textarea[id="paste-text"]');
    await expect(pasteTextarea).toBeVisible();
    await expect(pasteTextarea).toHaveAttribute('placeholder', /Paste your resume text here/);
  });
});

test.describe('Workspace Progressive Workflow', () => {
  test('shows Step 1 content initially', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('.min-h-screen', { timeout: 10000 });
    
    // Initially only Step 1 (Upload) should show content
    await expect(page.locator('#step1-heading')).toBeVisible();
    
    // The ATS X-Ray and JD sections are conditional on resumeText
    // They would appear after PDFExtractor calls onTextExtracted
  });
});