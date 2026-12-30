import { test, expect, type Page } from '@playwright/test';

const resume = `Alex Smith
alex@example.com
Work Experience
Engineer, Example (2021 - 2024)
- Built React dashboards for 30 users.
Education
BSc Computer Science, Example College
Skills
React, TypeScript`;

async function analyze(page: Page) {
  await page.getByRole('button', { name: 'Paste resume text instead' }).click();
  await page.locator('#paste-text').fill(resume);
  await page.getByRole('button', { name: 'Use Resume Text' }).click();
  await page.getByRole('button', { name: 'Check My Resume Free' }).click();
  await expect(page.getByRole('list', { name: 'Priority fixes' })).toBeVisible();
}

test.describe('Workspace', () => {
  const errors = new WeakMap<Page, string[]>();
  test.beforeEach(async ({ page }) => {
    const messages: string[] = [];
    errors.set(page, messages);
    page.on('console', msg => { if (msg.type() === 'error') messages.push(msg.text()); });
    page.on('pageerror', error => messages.push(error.message));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('has no console errors through analysis', async ({ page }) => {
    await analyze(page);
    expect(errors.get(page)).toEqual([]);
  });

  test('header links to free and paid pricing', async ({ page, isMobile }) => {
    await expect(page.locator('header')).toBeVisible();
    await expect(page.locator('header a[href="/"] span').first()).toHaveText('ResumeVane');
    if (isMobile) await page.locator('[data-menu-toggle]').click();
    await page.locator(`${isMobile ? '[data-menu-drawer]' : 'header'} a[href="/pricing"]`).click();
    await expect(page.locator('main')).toContainText('Check and export your resume for free');
    await page.getByText('Compare every feature', { exact: true }).click();
    await expect(page.locator('thead')).toContainText('Paid (₹49 / 7 credits)');
  });

  test('offers file upload and paste in step one', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Step 1: Upload Resume' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Click to upload/ })).toBeVisible();
    await expect(page.locator('#pdf-upload')).toHaveAttribute('accept', '.pdf,.docx');
    await expect(page.getByRole('button', { name: 'Paste resume text instead' })).toBeVisible();
  });

  test('all five analysis tabs open their corresponding panels, including prompt and export', async ({ page }) => {
    await analyze(page);
    const tabs = page.getByRole('tablist', { name: 'Analysis results' });
    await expect(tabs.getByRole('tab')).toHaveCount(5);
    for (const name of ['ATS Readability', 'Keywords & Match', 'Weak & Robotic Phrases', 'Extra Checks', 'Export & AI Tailor']) {
      const tab = tabs.getByRole('tab', { name });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByRole('tabpanel', { name })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: /Format & Export in 4 ATS Templates/ })).toBeVisible();
    await page.getByRole('button', { name: 'Generate Free AI Prompt' }).click();
    await expect(page.locator('textarea[aria-label^="Generated prompt"]')).toHaveValue(/Built React dashboards/);
  });

  test('Extra Checks opens all five knockout questions', async ({ page }) => {
    await analyze(page);
    await page.getByRole('tab', { name: 'Extra Checks' }).click();
    await page.getByRole('button', { name: /Knockout Quiz/ }).click();
    for (const name of ['Years of Experience', 'Preferred Location', 'Visa Status', 'Notice Period', 'Expected Salary']) {
      await expect(page.locator('#knockout-quiz legend').filter({ hasText: name })).toBeVisible();
    }
  });

  test('footer shows all compliance links', async ({ page }) => {
    await expect(page.locator('footer')).toBeVisible();
    for (const path of ['about', 'contact', 'pricing', 'privacy', 'terms', 'refund']) {
      await expect(page.locator(`footer li a[href="/${path}"]`)).toBeVisible();
    }
  });

  test('shows keyboard focus and provides a live region', async ({ page }) => {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector(':focus-visible')!);
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
    })).toBe(true);
    await expect(page.locator('.sr-only[aria-live="polite"]')).toBeAttached();
  });

  test('keyboard activation opens the file chooser', async ({ page }) => {
    await expect(page.locator('#pdf-upload')).toBeAttached();
    const upload = page.getByRole('button', { name: /Click to upload/ });
    await upload.focus();
    await expect(upload).toBeFocused();
    const chooser = page.waitForEvent('filechooser');
    await upload.press('Enter');
    await (await chooser).setFiles([]);
  });

  test('paste fallback opens a focused textarea', async ({ page }) => {
    await page.getByRole('button', { name: 'Paste resume text instead' }).click();
    const paste = page.locator('#paste-text');
    await expect(paste).toBeVisible();
    await expect(paste).toBeFocused();
    await expect(paste).toHaveAttribute('placeholder', /Paste your resume text here/);
  });

  test('starts at upload and reveals analysis only after checking', async ({ page }) => {
    await expect(page.locator('#workspace-heading')).toBeVisible();
    await expect(page.locator('#jd-input')).toBeVisible();
    await expect(page.locator('#results-tabs')).toHaveCount(0);
    await analyze(page);
    await expect(page.locator('#panel-readability')).toBeVisible();
  });
});
