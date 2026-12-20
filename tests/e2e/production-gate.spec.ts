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

// 9 viewports × Light & Dark mode
const VIEWPORTS = [
  { name: 'mobile-320x568', width: 320, height: 568 },
  { name: 'mobile-360x800', width: 360, height: 800 },
  { name: 'mobile-375x812', width: 375, height: 812 },
  { name: 'mobile-390x844', width: 390, height: 844 },
  { name: 'mobile-430x932', width: 430, height: 932 },
  { name: 'tablet-768x1024', width: 768, height: 1024 },
  { name: 'desktop-1024x768', width: 1024, height: 768 },
  { name: 'desktop-1280x800', width: 1280, height: 800 },
  { name: 'desktop-1440x900', width: 1440, height: 900 },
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

            // Zero horizontal overflow at this viewport.
            const scrollOverflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            expect(scrollOverflowPx).toBeLessThanOrEqual(3);
          });
        }
      });
    }
  }
});

test.describe('Production Gate - Automated Link Crawler', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('every internal <a href> resolves with HTTP 200 across all 7 routes', async ({ page }) => {
    const deadLinks: string[] = [];
    const mailtoLinks: string[] = [];

    for (const route of ROUTES) {
      const response = await page.goto(`${BASE_URL}${route.path}`);
      await page.waitForLoadState('networkidle');
      expect(response?.status()).toBe(200);

      // Collect all anchor hrefs on the page
      const anchors = page.locator('a[href]');
      const count = await anchors.count();

      for (let i = 0; i < count; i++) {
        const href = await anchors.nth(i).getAttribute('href');
        if (!href) continue;

        // Skip mailto: links - validate separately
        if (href.startsWith('mailto:')) {
          mailtoLinks.push(`${route.path}: ${href}`);
          continue;
        }

        // Skip hash-only links (dead # links)
        if (href.startsWith('#') || href === '#') {
          deadLinks.push(`${route.path}: ${href} (hash-only)`);
          continue;
        }

        // Skip external links
        if (href.startsWith('http://') || href.startsWith('https://')) {
          continue;
        }

        // Fetch internal link to verify HTTP 200
        try {
          const linkResponse = await page.request.fetch(`${BASE_URL}${href}`);
          if (linkResponse.status() !== 200) {
            deadLinks.push(`${route.path}: ${href} -> HTTP ${linkResponse.status()}`);
          }
        } catch {
          deadLinks.push(`${route.path}: ${href} (fetch failed)`);
        }
      }
    }

    expect(deadLinks.length).toBe(0);
    // All mailto links should be properly formed (not placeholders)
    for (const mailto of mailtoLinks) {
      expect(mailto).not.toContain('{siteConfig.supportEmail}');
      expect(mailto).not.toContain('supportEmail');
      expect(mailto).toMatch(/mailto:.+@.+\..+/);
    }
  });
});

test.describe('Production Gate - Theme toggle & persistence', () => {
  test('switches html.dark and persists across reload', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);

    const toggle = page.locator('[aria-label="Switch to dark mode"]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

    await page.reload();
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);

    const lightToggle = page.locator('[aria-label="Switch to light mode"]').first();
    await expect(lightToggle).toBeVisible();
    await lightToggle.click();
    expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(false);
  });
});

test.describe('Production Gate - Mobile menu drawer (360px)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('opens drawer, shows nav links, and closes cleanly on Escape', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    const toggle = page.locator('[data-menu-toggle]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-drawer');
    await expect(drawer).toBeVisible();

    // Nav links should be visible in the drawer
    await expect(page.locator('[data-menu-close]:has-text("Home")')).toBeVisible();
    await expect(page.locator('[data-menu-close]:has-text("About")')).toBeVisible();
    await expect(page.locator('[data-menu-close]:has-text("Contact")')).toBeVisible();
    await expect(page.locator('[data-menu-close]:has-text("Pricing")')).toBeVisible();

    // Close via Escape key
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(drawer).toHaveClass(/hidden/);

    // Re-open and close via close button
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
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

test.describe('Production Gate - FaqConsole accordion', () => {
  test.describe('desktop (1280x800)', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('switches active answers on desktop', async ({ page }) => {
      await page.goto(`${BASE_URL}/contact`);
      await page.waitForLoadState('networkidle');

      const tabButtons = page.locator('[role="tab"]');
      expect(await tabButtons.count()).toBeGreaterThan(0);

      // Click the second tab to switch active answer
      await tabButtons.nth(1).click();
      await expect(tabButtons.nth(1)).toHaveAttribute('aria-expanded', 'true');

      // The answer panel should show the selected question's answer
      await expect(page.locator('#faq-answer-heading')).toHaveText('Do you use cookies or tracking?');
    });
  });

  test.describe('mobile (360x800)', () => {
    test.use({ viewport: { width: 360, height: 800 } });

    test('accordion expands/collapses on mobile', async ({ page }) => {
      await page.goto(`${BASE_URL}/contact`);
      await page.waitForLoadState('networkidle');

      const tabButtons = page.locator('[role="tab"]');
      expect(await tabButtons.count()).toBeGreaterThan(0);

      // On mobile, the first panel is expanded by default
      await expect(tabButtons.first()).toHaveAttribute('aria-expanded', 'true');

      // Click a different tab to collapse first and expand second
      await tabButtons.nth(1).click();
      await expect(tabButtons.first()).toHaveAttribute('aria-expanded', 'false');
      await expect(tabButtons.nth(1)).toHaveAttribute('aria-expanded', 'true');
    });
  });
});

test.describe('Production Gate - Workspace tabs', () => {
  const TABS = [
    'ATS Readability',
    'Keywords & Match',
    'Weak & Robotic Phrases',
    'Extra Checks',
    'Export & AI Tailor',
  ];

  test('all tabs switch cleanly with 0 console errors', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    for (const tabName of TABS) {
      const tab = page.locator('button').filter({ hasText: tabName }).first();
      if ((await tab.count()) === 0) continue;

      await tab.click();
      await page.waitForTimeout(200);
      expect(filterErrors(consoleErrors).length).toBe(0);
    }
  });
});

test.describe('Production Gate - Real resume validation', () => {
  const NON_RESUME_DOC = `## API Specification\n\nThis is a handoff / spec document, not a resume.\n\n\`\`\`json\n{ "endpoints": ["/v1/resume"] }\n\`\`\`\n\n## Milestone 3\nRelease notes for the final QA gate.\n`;

  const VALID_SE_RESUME = `John Doe\nBangalore, India | john.doe@example.com | +91-9876543210 | linkedin.com/in/johndoe\n\n## Work Experience\nSenior Software Engineer, TechCorp (2021 - 2024)\n- Built React and Node.js applications serving 1M+ users.\n- Improved API latency by 40%.\n\nSoftware Engineer, StartupXYZ (2018 - 2021)\n- Developed REST APIs with TypeScript and AWS.\n\n## Education\nB.Tech Computer Science, State University (2014 - 2018)\n\n## Skills\nReact, TypeScript, Node.js, AWS, Docker, SQL\n`;

  test('rejects a non-resume handoff/spec doc with a validation alert', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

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

test.describe('Production Gate - HoverFillButton arrow vertical alignment', () => {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      test.describe(`${theme} mode @ ${vp.name} (${vp.width}x${vp.height})`, () => {
        test.use({ viewport: { width: vp.width, height: vp.height } });

        test('HoverFillButton arrow centers within <= 2px of button text center on hover', async ({ page }) => {
          await page.goto(`${BASE_URL}/pricing`);
          await page.waitForLoadState('networkidle');
          await setTheme(page, theme);

          // The Pricing CTA is desktop-only (hidden sm:inline-flex), so only test on desktop viewports
          if (vp.width < 768) return;

          const pricingLink = page.locator('a[href="/pricing"]').first();
          await expect(pricingLink).toBeVisible();

          // Get button text center before hover
          const box = await pricingLink.boundingBox();
          if (!box) return;
          const textCenterY = box.y + box.height / 2;

          // Hover over the button to reveal the arrow
          await pricingLink.hover();
          await page.waitForTimeout(100);

          // Find the arrow SVG
          const arrow = pricingLink.locator('svg').first();
          await expect(arrow).toBeVisible();

          const arrowBox = await arrow.boundingBox();
          if (!arrowBox) return;
          const arrowCenterY = arrowBox.y + arrowBox.height / 2;

          const verticalOffset = Math.abs(arrowCenterY - textCenterY);
          expect(verticalOffset).toBeLessThanOrEqual(2);
        });

        test('zero horizontal overflow', async ({ page }) => {
          await page.goto(`${BASE_URL}/`);
          await page.waitForLoadState('networkidle');
          await setTheme(page, theme);

          const scrollOverflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(scrollOverflowPx).toBeLessThanOrEqual(3);
        });
      });
    }
  }
});
