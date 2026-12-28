import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Accessibility audit with axe-core', () => {
  const pages = [
    { path: '/', name: 'Home page' },
    { path: '/templates', name: 'Templates page' },
    { path: '/about', name: 'About page' },
    { path: '/contact', name: 'Contact page' },
    { path: '/pricing', name: 'Pricing page' },
    { path: '/privacy', name: 'Privacy page' },
    { path: '/terms', name: 'Terms page' },
    { path: '/refund', name: 'Refund page' },
  ];

  for (const page of pages) {
    test(`${page.name} should have no accessibility violations`, async ({ page: playwrightPage }) => {
      await playwrightPage.goto(page.path);
      
      // Wait for the page to be fully loaded
      await playwrightPage.waitForLoadState('networkidle');
      
      // Run axe-core scan
      const accessibilityScanResults = await new AxeBuilder({ page: playwrightPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();
      
      expect(accessibilityScanResults.violations).toEqual([]);
      await playwrightPage.getByRole('button', { name: 'Switch to dark mode' }).click();
      await expect(playwrightPage.locator('html')).toHaveClass(/dark/);
      const dark = await new AxeBuilder({ page: playwrightPage })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();
      expect(dark.violations).toEqual([]);
    });
  }
});
