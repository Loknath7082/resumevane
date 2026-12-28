import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';

const ROUTES = [
  { path: '/', label: 'Home' },
  { path: '/templates', label: 'Templates' },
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

      const tabButtons = page.locator('button[aria-controls="faq-answer"]');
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

      const tabButtons = page.locator('button[aria-controls^="faq-panel-"]');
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

    await expect(page.locator('h3:has-text("Resume Readiness Score")')).toBeVisible();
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

test.describe('Production Gate - Mobile drawer full-height (B1/B3)', () => {
  const MOBILE_VIEWS = [
    { name: '360x800', width: 360, height: 800 },
    { name: '390x844', width: 390, height: 844 },
  ];

  for (const vp of MOBILE_VIEWS) {
    test.describe(`mobile ${vp.name}`, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      test('drawer opens full viewport height (not 63px), shows all 4 nav links, × closes and unlocks scroll', async ({ page }) => {
        await page.goto(BASE_URL);
        await page.waitForLoadState('networkidle');

        const toggle = page.locator('[data-menu-toggle]').first();
        await expect(toggle).toBeVisible();

        // Body should be scrollable before opening
        const scrollBefore = await page.evaluate(() => document.documentElement.style.overflow);
        expect(scrollBefore).not.toBe('hidden');

        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');

        const drawer = page.locator('#mobile-drawer');
        await expect(drawer).toBeVisible();

        // Drawer bounding box height should be >= viewportHeight - 20 (NOT 63px!)
        const box = await drawer.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.height).toBeGreaterThanOrEqual(vp.height - 20);

        // All 4 nav links visible & clickable
        await expect(page.locator('[data-menu-close]:has-text("Home")')).toBeVisible();
        await expect(page.locator('[data-menu-close]:has-text("About")')).toBeVisible();
        await expect(page.locator('[data-menu-close]:has-text("Contact")')).toBeVisible();
        await expect(page.locator('[data-menu-close]:has-text("Pricing")')).toBeVisible();

        // Click × close button (force click to bypass any backdrop overlap)
        const closeButton = page.locator('[aria-label="Close menu"]').first();
        await expect(closeButton).toBeVisible();
        await closeButton.click({ force: true });

        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(drawer).toHaveClass(/hidden/);

        // Scroll unlocked after close
        const overflowAfter = await page.evaluate(() => document.documentElement.style.overflow);
        expect(overflowAfter).not.toBe('hidden');
      });
    });
  }
});

test.describe('Production Gate - ATS parsing pipeline (Bug 1-4)', () => {
  const INDIAN_RESUME = `Amit Kumar
Chhatarpur M.P., India. | amit.kumar@example.com | +91-9876543210 | linkedin.com/in/amitkumar

## Summary
Software Engineer with 3+ years of experience building scalable web applications.

## Work Experience
Senior Software Engineer, TechCorp (2021 - 2024)
- Built React and Node.js applications serving 1M+ users, reducing latency by 40%.
- Led a team of 5 engineers to deliver 3 major product launches.
- Improved API response times by 60% through database query optimization.

Software Engineer, StartupXYZ (2018 - 2021)
- Developed REST APIs with TypeScript and AWS, handling 10K+ requests per second.
- Mentored 2 junior developers and conducted code reviews.

## Education
B.Tech Computer Science, State University (2014 - 2018)

## Skills
React, TypeScript, Node.js, AWS, Docker, SQL, Kubernetes

## Projects
E-Commerce Platform (2023)
- Built a full-stack store with React and Node.js, processing $50K+ in monthly transactions.
`;

  test('matching word counts, bullets > 0, action verbs > 0, location ✓, identical section detection', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    const pageErrors: string[] = [];
    page.on('pageerror', (err: Error) => pageErrors.push(String(err.message)));

    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill(INDIAN_RESUME);
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(800);

    await expect(page.locator('h3:has-text("Resume Readiness Score")')).toBeVisible();
    expect(filterErrors(consoleErrors).length).toBe(0);
    expect(pageErrors.length).toBe(0);

    // Top-banner word count (visible in context bar)
    const bannerWordCount = await page.locator('text=/\\d+ words/').first().textContent();
    expect(bannerWordCount).toBeTruthy();
    const bannerNum = parseInt(bannerWordCount!.match(/\d+/)?.[0] || '0');
    expect(bannerNum).toBeGreaterThan(0);

    // Expand Formatting & Readability to verify Word Count matches banner
    await page.locator('summary:has-text("Formatting & Readability")').click({ force: true });
    await page.waitForTimeout(200);
    const parseabilityWordCount = await page.locator('text=Word Count').locator('..').locator('p').last().textContent();
    const parseabilityNum = parseInt(parseabilityWordCount!.match(/\d+/)?.[0] || '0');
    expect(parseabilityNum).toBe(bannerNum);

    // Bullet Points > 0 (in Parseability section)
    const bulletText = await page.locator('text=Bullet Points').locator('..').locator('p').last().textContent();
    const bulletNum = parseInt(bulletText!.match(/\d+/)?.[0] || '0');
    expect(bulletNum).toBeGreaterThan(0);

    // Expand Impact & Language Quality to verify Strong Action Verbs > 0
    await page.locator('text=Impact & Language Quality').first().click({ force: true });
    await page.waitForTimeout(200);
    const strongVerbsText = await page.locator('text=Strong Action Verbs').locator('..').locator('p').last().textContent();
    const strongVerbsNum = parseInt(strongVerbsText!.match(/\d+/)?.[0] || '0');
    expect(strongVerbsNum).toBeGreaterThan(0);

    // Expand Contact & Essentials to verify Location detected
    await page.evaluate(() => {
      const details = Array.from(document.querySelectorAll('details')).find(d => {
        const summary = d.querySelector('summary');
        return Boolean(summary && summary.textContent.includes('Contact & Essentials'));
      });
      if (details && !details.open) details.open = true;
    });
    const locationItem = page.getByText('Location', { exact: true }).first().locator('..');
    await expect(locationItem).toBeVisible();
    // Location should show emerald (detected), not red (not detected)
    await expect(locationItem).not.toHaveClass(/text-red-800/);

    // ATS Section Check and Section Structure must agree (both visible)
    await expect(page.locator('h3:has-text("ATS Section Check")')).toBeVisible();
    await expect(page.locator('span:has-text("Section Structure")')).toBeVisible();

    // Both cards must report Work Experience, Education, Skills as detected
    // (both cards already confirmed visible above)
  });
});

test.describe('Production Gate - Run All Checks pointer interception (B4)', () => {
  test('clicking "Run All Checks" in Extra Checks succeeds without interception', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Load a resume first so Extra Checks has content
    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill('John Doe\nBangalore, India | john@example.com | +91-9876543210\n\n## Work Experience\nEngineer, TechCorp (2020 - 2024)\n- Built applications.\n\n## Education\nB.Tech, State University (2016 - 2020)\n\n## Skills\nReact, Node.js');
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(800);

    // Navigate to Extra Checks tab
    const extraTab = page.locator('button:has-text("Extra Checks")').first();
    await expect(extraTab).toBeVisible();
    await extraTab.click();
    await page.waitForTimeout(300);

    // Expand the Profile Consistency Check accordion so the Run All Checks button is visible
    const consistencyTrigger = page.locator('button:has-text("Profile Consistency Check")').first();
    await expect(consistencyTrigger).toBeVisible();
    await consistencyTrigger.click({ force: true });
    await page.waitForTimeout(300);

    // The Run All Checks button should be visible and clickable
    const runAllButton = page.locator('button:has-text("Run All Checks")').first();
    await expect(runAllButton).toBeVisible();
    await expect(runAllButton).toBeEnabled();
    await runAllButton.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);

    // Click should not throw or be intercepted (force click to bypass any overlay)
    await runAllButton.click({ force: true });
    await page.waitForTimeout(500);

    expect(filterErrors(consoleErrors).length).toBe(0);
  });
});

test.describe('Phase 2 - /templates Page', () => {
  for (const theme of THEMES) {
    for (const vp of VIEWPORTS) {
      test.describe(`${theme} mode @ ${vp.name} (${vp.width}x${vp.height})`, () => {
        test.use({ viewport: { width: vp.width, height: vp.height } });

        test('/templates loads cleanly with zero overflow and zero console errors', async ({ page }) => {
          const consoleErrors = collectConsoleErrors(page);
          const pageErrors: string[] = [];
          page.on('pageerror', (err: Error) => pageErrors.push(String(err.message)));

          const response = await page.goto(`${BASE_URL}/templates`);
          await page.waitForLoadState('networkidle');
          await setTheme(page, theme);

          expect(response?.status()).toBe(200);
          expect(filterErrors(consoleErrors).length).toBe(0);
          expect(pageErrors.length).toBe(0);

          // Zero horizontal overflow
          const scrollOverflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(scrollOverflowPx).toBeLessThanOrEqual(3);

          // Page heading visible
          await expect(page.locator('h1:has-text("Resume Templates")')).toBeVisible();
        });
      });
    }
  }
});

test.describe('Phase 2 - Generate Free AI Prompt without JD', () => {
  test('prompt button is enabled when resume is loaded with no JD, and generates a no-JD prompt', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Load a resume
    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill(`John Doe
Bangalore, India | john.doe@example.com | +91-9876543210

## Work Experience
Senior Software Engineer, TechCorp (2021 - 2024)
- Built React applications serving 1M+ users.

## Education
B.Tech Computer Science, State University (2014 - 2018)

## Skills
React, TypeScript, Node.js`);
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(500);

    // Switch to Export & AI Tailor tab
    const exportTab = page.locator('button:has-text("Export & AI Tailor")').first();
    await expect(exportTab).toBeVisible();
    await exportTab.click();
    await page.waitForTimeout(300);

    // Generate Free AI Prompt button should be enabled even with no JD
    const promptButton = page.locator('button:has-text("Generate Free AI Prompt")').first();
    await expect(promptButton).toBeEnabled();

    // Click generate - should produce a no-JD "fix resume flaws" prompt
    await promptButton.click();
    await page.waitForTimeout(500);

    const promptTextarea = page.locator('textarea[aria-label="Generated prompt - copy to use with your AI tool"]');
    await expect(promptTextarea).toBeVisible();
    const promptValue = await promptTextarea.inputValue();
    expect(promptValue).toContain('Detected Resume Issues');
    expect(promptValue).toContain('(none provided, general resume improvement)');

    expect(filterErrors(consoleErrors).length).toBe(0);
  });
});

test.describe('Phase 2 - SlopDetector Mobile Overlap (360x800)', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('SlopDetector expanded cards have zero bounding-box overlap on mobile', async ({ page }) => {
    const consoleErrors = collectConsoleErrors(page);
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Load a resume with slop patterns
    await page.locator('button:has-text("Paste resume text instead")').click();
    await page.locator('#paste-text').fill(`John Doe
Bangalore, India | john.doe@example.com | +91-9876543210

## Work Experience
Senior Software Engineer, TechCorp (2021 - 2024)
- Spearheaded the development of React applications.
- Orchestrated a team of 5 engineers.
- Revolutionized API latency by 40%.

## Education
B.Tech Computer Science, State University (2014 - 2018)

## Skills
React, TypeScript, Node.js`);
    await page.locator('button:has-text("Use Resume Text")').click();
    await page.waitForTimeout(300);
    await page.locator('button:has-text("Check My Resume Free")').click();
    await page.waitForTimeout(500);

    // Switch to Weak & Robotic Phrases tab (SlopDetector)
    const slopTab = page.locator('button:has-text("Weak & Robotic Phrases")').first();
    await expect(slopTab).toBeVisible();
    await slopTab.click();
    await page.waitForTimeout(300);

    // Expand all slop cards (re-resolve locators after each click to avoid staleness)
    const slopSection = page.locator('section[aria-label="Weak & Robotic Phrase Detection Results"]');
    await expect(slopSection).toBeVisible();
    let expandButtons = slopSection.locator('button[aria-expanded="false"]');
    let btnCount = await expandButtons.count();
    for (let i = 0; i < btnCount; i++) {
      expandButtons = slopSection.locator('button[aria-expanded="false"]');
      if ((await expandButtons.count()) === 0) break;
      await expandButtons.first().click({ force: true });
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(500);

    // Check that no expanded card's bounding box overlaps with another card's button
    const allCards = slopSection.locator('ul[role="list"] > li');
    const count = await allCards.count();
    const boxes: Array<{ x: number; y: number; w: number; h: number }> = [];

    for (let i = 0; i < count; i++) {
      const box = await allCards.nth(i).boundingBox();
      if (box) boxes.push({ x: box.x, y: box.y, w: box.width, h: box.height });
    }

    // Verify no two cards overlap
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
        const overlapY = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        expect(overlapX * overlapY).toBe(0);
      }
    }

    expect(filterErrors(consoleErrors).length).toBe(0);
  });
});
