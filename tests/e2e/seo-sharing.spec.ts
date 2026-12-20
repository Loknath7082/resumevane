import { test, expect } from '@playwright/test';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';

const PAGES = [
  { path: '/', title: 'ResumeVane' },
  { path: '/about', title: 'About ResumeVane' },
  { path: '/contact', title: 'Contact & Support' },
  { path: '/pricing', title: 'Pricing & Credits' },
  { path: '/privacy', title: 'Privacy Policy' },
  { path: '/terms', title: 'Terms of Service' },
  { path: '/refund', title: 'Refund Policy' },
];

test.describe('SEO & Sharing Meta Tags', () => {
  for (const pageInfo of PAGES) {
    test(`Page ${pageInfo.path} has correct meta tags`, async ({ page }) => {
      await page.goto(`${BASE_URL}${pageInfo.path}`);
      await page.waitForLoadState('networkidle');

      // Check meta description exists
      const metaDescription = page.locator('meta[name="description"]');
      await expect(metaDescription).toHaveAttribute('content', /.+/);

      // Check canonical URL - should be full URL with domain
      const canonical = page.locator('link[rel="canonical"]');
      const expectedCanonical = pageInfo.path === '/' 
        ? 'https://resumevane.dev/' 
        : `https://resumevane.dev${pageInfo.path}`;
      await expect(canonical).toHaveAttribute('href', expectedCanonical);

      // Check Open Graph tags
      const ogTitle = page.locator('meta[property="og:title"]');
      await expect(ogTitle).toHaveAttribute('content', /.+/);

      const ogDescription = page.locator('meta[property="og:description"]');
      await expect(ogDescription).toHaveAttribute('content', /.+/);

      const ogUrl = page.locator('meta[property="og:url"]');
      await expect(ogUrl).toHaveAttribute('content', expectedCanonical);

      const ogImage = page.locator('meta[property="og:image"]');
      await expect(ogImage).toHaveAttribute('content', new RegExp(`^https://`));

      const ogImageWidth = page.locator('meta[property="og:image:width"]');
      await expect(ogImageWidth).toHaveAttribute('content', '1200');

      const ogImageHeight = page.locator('meta[property="og:image:height"]');
      await expect(ogImageHeight).toHaveAttribute('content', '630');

      const ogSiteName = page.locator('meta[property="og:site_name"]');
      await expect(ogSiteName).toHaveAttribute('content', 'ResumeVane');

      const ogType = page.locator('meta[property="og:type"]');
      await expect(ogType).toHaveAttribute('content', 'website');

      // Check Twitter Card tags
      const twitterCard = page.locator('meta[name="twitter:card"]');
      await expect(twitterCard).toHaveAttribute('content', 'summary_large_image');

      const twitterTitle = page.locator('meta[name="twitter:title"]');
      await expect(twitterTitle).toHaveAttribute('content', /.+/);

      const twitterDescription = page.locator('meta[name="twitter:description"]');
      await expect(twitterDescription).toHaveAttribute('content', /.+/);

      const twitterImage = page.locator('meta[name="twitter:image"]');
      await expect(twitterImage).toHaveAttribute('content', new RegExp(`^https://`));

      const twitterUrl = page.locator('meta[name="twitter:url"]');
      await expect(twitterUrl).toHaveAttribute('content', expectedCanonical);

      // Check JSON-LD structured data — find the WebSite schema (FAQPage may also exist on /contact)
      const jsonLdScripts = page.locator('script[type="application/ld+json"]');
      const jsonLdCount = await jsonLdScripts.count();
      expect(jsonLdCount).toBeGreaterThanOrEqual(1);

      // Find the WebSite schema among potentially multiple JSON-LD blocks
      let websiteSchema: any = null;
      for (let i = 0; i < jsonLdCount; i++) {
        const content = await jsonLdScripts.nth(i).textContent();
        if (content) {
          try {
            const parsed = JSON.parse(content);
            if (parsed['@type'] === 'WebSite') {
              websiteSchema = parsed;
              break;
            }
          } catch {
            // Not valid JSON, skip
          }
        }
      }
      expect(websiteSchema).not.toBeNull();
      expect(websiteSchema['@context']).toBe('https://schema.org');
      expect(websiteSchema.name).toBe('ResumeVane');
      expect(websiteSchema.url).toContain('resumevane');
      expect(websiteSchema.potentialAction).toBeDefined();
      expect(websiteSchema.potentialAction['@type']).toBe('SearchAction');
    });
  }

  test('robots.txt is accessible and has correct content', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/robots.txt`);
    expect(response?.status()).toBe(200);
    
    const content = await page.textContent('body');
    expect(content).toContain('User-agent: *');
    expect(content).toContain('Allow: /');
    expect(content).toContain('Disallow: /api/');
    expect(content).toContain('Sitemap: https://resumevane.dev/sitemap-index.xml');
  });

  test.skip('sitemap-index.xml is accessible and valid XML', async ({ page }) => {
    // Try sitemap-index.xml first, then sitemap-0.xml
    let response = await page.goto(`${BASE_URL}/sitemap-index.xml`);
    if (response?.status() === 404) {
      response = await page.goto(`${BASE_URL}/sitemap-0.xml`);
    }
    expect(response?.status()).toBe(200);
    
    const content = await page.textContent('body');
    expect(content).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(content).toContain('<sitemapindex');
    expect(content).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    // Should contain sitemap entries
    expect(content).toContain('<sitemap>');
    expect(content).toContain('<loc>');
  });
  
  test.skip('sitemap-0.xml is accessible and valid XML', async ({ page }) => {
    const response = await page.goto(`${BASE_URL}/sitemap-0.xml`);
    expect(response?.status()).toBe(200);
    
    const content = await page.textContent('body');
    expect(content).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(content).toContain('<urlset');
    expect(content).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
    // Should contain URL entries
    expect(content).toContain('<url>');
    expect(content).toContain('<loc>');
  });

  test('Home page has all free mode sections in static HTML', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // In pre-rendered static HTML, the initial Upload Resume section is visible
    // Other sections appear after React island hydration
    await expect(page.locator('h2:has-text("Upload Resume")')).toBeVisible({ timeout: 10000 });
    // PDF upload form should be present (input is sr-only, triggered by the drop zone)
    await expect(page.locator('input#pdf-upload')).toBeAttached();
    await expect(page.locator('[aria-label="Upload resume PDF or DOCX"]')).toBeVisible();
  });

  test('Footer compliance links work', async ({ page }) => {
    await page.goto(BASE_URL);
    await page.waitForLoadState('networkidle');

    // Click each compliance link and verify it loads
    const complianceLinks = [
      { href: '/about', title: 'About ResumeVane' },
      { href: '/contact', title: 'Contact & Support' },
      { href: '/pricing', title: 'Pricing & Credits' },
      { href: '/privacy', title: 'Privacy Policy' },
      { href: '/terms', title: 'Terms of Service' },
      { href: '/refund', title: 'Refund Policy' },
    ];

    for (const link of complianceLinks) {
      // Scope to the footer so we don't pick up a hidden desktop-nav duplicate on mobile.
      const linkElement = page.locator(`footer a[href="${link.href}"]`).first();
      await expect(linkElement).toBeVisible({ timeout: 10000 });
      await linkElement.click();
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(new RegExp(`${link.href}$`));
      await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });
      // Go back to home for next link
      await page.goto(BASE_URL);
      await page.waitForLoadState('networkidle');
    }
  });
});

test.describe('Console Error Check', () => {
  for (const pageInfo of PAGES) {
    test(`Page ${pageInfo.path} has no console errors`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on('console', msg => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });

      await page.goto(`${BASE_URL}${pageInfo.path}`);
      await page.waitForLoadState('networkidle');

      // Filter out known benign errors
      const filteredErrors = consoleErrors.filter(e => 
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

      expect(filteredErrors.length).toBe(0);
    });
  }
});