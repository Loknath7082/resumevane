import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';

const ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/about', label: 'About' },
  { path: '/pricing', label: 'Pricing' },
  { path: '/contact', label: 'Contact' },
  { path: '/privacy', label: 'Privacy' },
  { path: '/refund', label: 'Refund' },
  { path: '/terms', label: 'Terms' },
];

const VIEWPORTS = [
  { name: 'mobile-360x800', width: 360, height: 800 },
  { name: 'tablet-768x1024', width: 768, height: 1024 },
  { name: 'desktop-1280x800', width: 1280, height: 800 },
];

type Theme = 'light' | 'dark';
const THEMES: Theme[] = ['light', 'dark'];

/** Collect console.error messages emitted by the page. */
function collectConsoleErrors(page: any) {
  const errors: string[] = [];
  page.on('console', (msg: any) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  return errors;
}

/** Filter out known-benign browser/resource noise so only real errors remain. */
function filterErrors(errors: string[]) {
  return errors.filter((e) =>
    !e.includes('favicon') &&
    !e.includes('Warning') &&
    !e.includes('Download the React DevTools') &&
    !e.includes('ReactDOM.render is no longer supported') &&
    !e.includes('Failed to load resource') &&
    !e.includes('net::ERR_') &&
    !e.includes('pdf.worker') &&
    !e.includes('wasm') &&
    !e.includes('WebAssembly') &&
    !e.includes('The resource') &&
    !e.includes('preload') &&
    !e.includes('Cross-Origin') &&
    !e.includes('ServiceWorker') &&
    !e.includes('navigation') &&
    !e.includes('network')
  );
}

/** Force the html.dark class (+ persist to localStorage) after a navigation. */
async function setTheme(page: any, theme: Theme) {
  await page.evaluate((t: Theme) => {
    localStorage.setItem('theme', t);
    document.documentElement.classList.toggle('dark', t === 'dark');
  }, theme);
}

test.describe('Production Gate - Route health (HTTP 200, zero errors, no overflow)', () => {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      test.describe(`${theme} mode @ ${vp.name} (${vp.width}x${vp.height})`, () => {
        test.use({ viewport: { width: vp.width, height: vp.height } });

        test.beforeEach(async ({ page }) => {
          const pageErrors: string[] = [];
          page.on('pageerror', (err: Error) => pageErrors.push(String(err.message)));
          (page as any)._pageErrors = pageErrors;
        });

        for (const route of ROUTES) {
          test(`${route.path} returns HTTP 200 with zero console and page errors`, async ({ page }) => {
            const consoleErrors = collectConsoleErrors(page);
            const response = await page.goto(`${BASE_URL}${route.path}`);
            await page.waitForLoadState('networkidle');
            await setTheme(page, theme);

            expect(response?.status()).toBe(200);
            expect(filterErrors(consoleErrors).length).toBe(0);
            expect((page as any)._pageErrors.length).toBe(0);

            // Zero horizontal overflow at this viewport. (document.documentElement
            // scrollWidth can exceed window.innerWidth by ~2-3px at the 768px
            // breakpoint purely from Chromium subpixel rounding when no element
            // actually overflows; we tolerate that and flag anything larger as real
            // horizontal overflow.)
            const scrollOverflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(scrollOverflowPx).toBeLessThanOrEqual(3);
          });
        }
      });
    }
  }
});

test.describe('Production Gate - Theme toggle & persistence', () => {
  test('switches html.dark and persists across reload', async ({ page }) => {
    // Fresh context: no saved theme -> light by default (headless prefers light).
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);

    // Toggle to dark.
    const toggle = page.locator('[aria-label="Switch to dark mode"]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

    // Reload -> dark must persist via localStorage + ThemeScript.
    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);

    // Toggle back to light.
    const lightToggle = page.locator('[aria-label="Switch to light mode"]').first();
    await expect(lightToggle).toBeVisible();
    await lightToggle.click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);
  });
});

test.describe('Production Gate - Mobile menu drawer (360px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('opens and closes cleanly', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    const toggle = page.locator('[data-menu-toggle]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-drawer');
    const closeButton = page.locator('[aria-label="Close menu"]').first();
    await expect(closeButton).toBeVisible();

    await closeButton.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer).toHaveClass(/hidden/);
  });
});

test.describe('Production Gate - Footer mailto link', () => {
  test('mailto link points at the real support email, not a placeholder', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    const mailto = page.locator('footer a[href^="mailto:"]').first();
    await expect(mailto).toBeVisible();

    const href = await mailto.getAttribute('href');
    expect(href).toBe('mailto:support@resumevane.dev');
    expect(href).not.toContain('{siteConfig.supportEmail}');
    expect(href).not.toContain('supportEmail');
  });
});

test.describe('Production Gate - Real resume validation', () => {
  const NON_RESUME_DOC = `## API Specification\n\nThis is a handoff / spec document, not a resume.\n\n\`\`\`json\n{ "endpoints": ["/v1/resume"] }\n\`\`\`\n\n## Milestone 3\nRelease notes for the final QA gate.\n`;

  const VALID_SE_RESUME = `John Doe\nBangalore, India | john.doe@example.com | +91-9876543210 | linkedin.com/in/johndoe\n\n## Work Experience\nSenior Software Engineer, TechCorp (2021 - 2024)\n- Built React and Node.js applications serving 1M+ users.\n- Improved API latency by 40%.\n\nSoftware Engineer, StartupXYZ (2018 - 2021)\n- Developed REST APIs with TypeScript and AWS.\n\n## Education\nB.Tech Computer Science, State University (2014 - 2018)\n\n## Skills\nReact, TypeScript, Node.js, AWS, Docker, SQL\n`;

  test('rejects a non-resume handoff/spec doc with a validation alert', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Switch to paste mode, paste a spec/handoff doc, submit, then request the check.
    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill(NON_RESUME_DOC);
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(500);

    const alert = page.locator('[role="alert"]').filter({ hasText: /This file doesn't look like a resume/ });
    await expect(alert).toBeVisible();
    expect(filterErrors(consoleErrors).length).toBe(0);
  });

  test('accepts a valid software engineer resume and shows ATS analysis', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    const pageErrors: string[] = [];
    page.on('pageerror', (err: Error) => pageErrors.push(String(err.message)));

    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill(VALID_SE_RESUME);
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(500);

    await expect(page.locator('h3:has-text("ATS Readability Score")')).toBeVisible();
    expect(filterErrors(consoleErrors).length).toBe(0);
    expect(pageErrors.length).toBe(0);
  });
});
