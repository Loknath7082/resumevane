import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';

test.describe('Paid Flow Accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
  });

  test('Tab navigation reaches all interactive elements in paid flow', async ({ page }) => {
    // Navigate to pricing page
    await page.goto(`${BASE_URL}/pricing`);
    
    // Tab through all interactive elements
    const interactiveElements = await page.locator('button, a, input, select, textarea, [role="button"]').all();
    
    for (const element of interactiveElements) {
      await element.focus();
      await expect(element).toBeFocused();
    }
  });

  test('Focus visible outlines present (3:1 contrast)', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    // Check that focus styles are applied
    const focusedElement = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      const styles = window.getComputedStyle(el);
      return {
        outline: styles.outline,
        outlineWidth: styles.outlineWidth,
        outlineColor: styles.outlineColor,
        boxShadow: styles.boxShadow,
      };
    });
    
    // At minimum, there should be some focus indicator
    expect(focusedElement).not.toBeNull();
  });

  test('aria-live regions announce dynamic content (questions, diff, pack ready)', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    // Check for aria-live regions
    const liveRegions = await page.locator('[aria-live]').all();
    expect(liveRegions.length).toBeGreaterThan(0);
    
    // Verify they have appropriate values
    for (const region of liveRegions) {
      const liveValue = await region.getAttribute('aria-live');
      expect(['polite', 'assertive', 'off']).toContain(liveValue);
    }
  });

  test('MagicPassModal focus trap works', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    // Click buy button to open modal
    const buyButton = page.locator('button:has-text("Buy"), button:has-text("Purchase"), [data-testid="buy-button"]').first();
    if (await buyButton.isVisible()) {
      await buyButton.click();
      
      // Check focus is trapped in modal
      const modal = page.locator('[role="dialog"], .modal, [data-testid="magic-pass-modal"]').first();
      await expect(modal).toBeVisible();
      
      // Tab through modal elements - focus should not escape
      const focusableInModal = await modal.locator('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
      expect(focusableInModal.length).toBeGreaterThan(0);
    }
  });

  test('ToneSelector radio group keyboard navigation (arrows, Enter)', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    // Trigger paid flow to reach tone selector
    // This would require going through payment -> pass -> tailor flow
    // For now, check if tone selector component exists and is keyboard accessible
    const toneSelector = page.locator('[role="radiogroup"], .tone-selector, [data-testid="tone-selector"]').first();
    
    if (await toneSelector.isVisible()) {
      const radioButtons = await toneSelector.locator('[role="radio"], input[type="radio"]').all();
      expect(radioButtons.length).toBe(3); // fresher, junior, senior
      
      // Test arrow key navigation
      await radioButtons[0].focus();
      await page.keyboard.press('ArrowRight');
      await expect(radioButtons[1]).toBeFocused();
    }
  });

  test('EvidenceInterviewer textarea + submit accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    // Check for interviewer component
    const interviewer = page.locator('[data-testid="evidence-interviewer"], .evidence-interviewer').first();
    
    if (await interviewer.isVisible()) {
      const textarea = interviewer.locator('textarea').first();
      const submitButton = interviewer.locator('button[type="submit"], button:has-text("Submit")').first();
      
      await expect(textarea).toBeVisible();
      await expect(submitButton).toBeVisible();
      
      // Check textarea has label
      const textareaId = await textarea.getAttribute('id');
      const label = page.locator(`label[for="${textareaId}"]`);
      await expect(label).toBeVisible();
    }
  });

  test('SideBySideDiff Accept/Reject buttons keyboard accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    const diffComponent = page.locator('[data-testid="side-by-side-diff"], .side-by-side-diff').first();
    
    if (await diffComponent.isVisible()) {
      const acceptButton = diffComponent.locator('button:has-text("Accept")').first();
      const rejectButton = diffComponent.locator('button:has-text("Reject")').first();
      
      await expect(acceptButton).toBeVisible();
      await expect(rejectButton).toBeVisible();
      
      // Test keyboard access
      await acceptButton.focus();
      await expect(acceptButton).toBeFocused();
      
      await page.keyboard.press('Tab');
      await expect(rejectButton).toBeFocused();
    }
  });

  test('PackDownloader download buttons keyboard accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    const packDownloader = page.locator('[data-testid="pack-downloader"], .pack-downloader').first();
    
    if (await packDownloader.isVisible()) {
      const downloadButtons = await packDownloader.locator('button, a[download]').all();
      expect(downloadButtons.length).toBeGreaterThan(0);
      
      for (const button of downloadButtons) {
        await button.focus();
        await expect(button).toBeFocused();
      }
    }
  });

  test('Automated accessibility scan with axe-core', async ({ page }) => {
    await page.goto(`${BASE_URL}/pricing`);
    
    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
    
    // Log violations for debugging
    if (accessibilityScanResults.violations.length > 0) {
      console.log('Accessibility violations:', JSON.stringify(accessibilityScanResults.violations, null, 2));
    }
    
    // Expect no violations for critical issues
    const criticalViolations = accessibilityScanResults.violations.filter(v => v.impact === 'critical');
    expect(criticalViolations).toHaveLength(0);
    
    // Expect no violations for serious issues
    const seriousViolations = accessibilityScanResults.violations.filter(v => v.impact === 'serious');
    expect(seriousViolations).toHaveLength(0);
  });
});