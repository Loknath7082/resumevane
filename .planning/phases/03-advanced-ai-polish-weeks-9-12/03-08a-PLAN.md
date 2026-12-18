---
phase: 03-advanced-ai-polish-weeks-9-12
plan: 08a
type: execute
wave: 5
depends_on:
  - 03-01
  - 03-02
  - 03-03
  - 03-04
  - 03-05
  - 03-06
  - 03-07
files_modified:
  - src/components/seo/MetaTags.astro
  - src/components/seo/SitemapConfig.astro
  - public/robots.txt
  - astro.config.mjs
  - src/pages/index.astro
  - tests/e2e/seo-sharing.spec.ts
autonomous: true
requirements:
  - REQ-CFG-001
user_setup:
  - service: "Facebook Sharing Debugger / Twitter Card Validator / LinkedIn Post Inspector"
    why: "Validate Open Graph / Twitter Card rendering"
    env_vars: []
    dashboard_config:
      - task: "Test og:image rendering"
        location: "https://developers.facebook.com/tools/debug/"
      - task: "Test twitter:card"
        location: "https://cards-dev.twitter.com/validator"
      - task: "Test LinkedIn preview"
        location: "https://www.linkedin.com/post-inspector/"
must_haves:
  truths:
    - "All pages have meta description, Open Graph tags, Twitter Cards, canonical URLs from site.ts"
    - "robots.txt and sitemap.xml generated at build from site.ts config"
    - "og:image references absolute URL (1200x630) validated with external tools"
  artifacts:
    - path: "src/components/seo/MetaTags.astro"
      provides: "Shared SEO component reading site.ts for meta, OG, Twitter, canonical, JSON-LD"
      min_lines: 80
    - path: "src/components/seo/SitemapConfig.astro"
      provides: "@astrojs/sitemap configuration reading site.ts"
      min_lines: 30
    - path: "public/robots.txt"
      provides: "Robots.txt with sitemap reference and crawl directives"
      min_lines: 10
    - path: "tests/e2e/seo-sharing.spec.ts"
      provides: "E2E tests verifying meta tags, OG, canonical, robots.txt, sitemap"
      min_lines: 80
  key_links:
    - from: "src/components/seo/MetaTags.astro"
      to: "src/config/site.ts"
      via: "imports siteConfig for all SEO fields"
      pattern: "import.*siteConfig"
    - from: "src/pages/index.astro"
      to: "src/components/seo/MetaTags.astro"
      via: "uses MetaTags component in head"
      pattern: "<MetaTags"
    - from: "astro.config.mjs"
      to: "src/components/seo/SitemapConfig.astro"
      via: "integrates @astrojs/sitemap"
      pattern: "@astrojs/sitemap"
---

<objective>
Implement comprehensive SEO/sharing polish: meta tags, Open Graph, Twitter Cards, canonical URLs, sitemap, robots.txt — all from site.ts single source.
</objective>

<execution_context>
@C:/Users/ASUS/.config/opencode/get-shit-done/workflows/execute-plan.md
@C:/Users/ASUS/.config/opencode/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md
@src/config/site.ts
@src/pages/index.astro
</context>

<interfaces>
<!-- Key types and contracts the executor needs. Extracted from codebase. -->

From src/config/site.ts:
```typescript
export const site = {
  name: 'ResumeVane',
  tagline: 'ATS Resume Checker & AI Tailor — Privacy First',
  domain: 'resumevane.com',
  priceInr: 49,
  creditsPerPack: 7,
  // ... SEO, legal, compliance fields
};
```

From .planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 6: SEO/Sharing Polish, lines 910-965):
```astro
<!-- MetaTags.astro reads from site.ts, outputs meta, OG, Twitter, canonical, JSON-LD -->
```
</interfaces>

<tasks>

<task type="auto">
  <name>Task 1: Implement SEO/Sharing Polish (Meta, OG, Canonical, Sitemap, Robots)</name>
  <files>src/components/seo/MetaTags.astro, src/components/seo/SitemapConfig.astro, public/robots.txt, astro.config.mjs, src/pages/index.astro, tests/e2e/seo-sharing.spec.ts</files>
  <read_first>
    @src/config/site.ts
    @src/pages/index.astro
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pattern 6: SEO/Sharing Polish, lines 910-965)
    @.planning/phases/03-advanced-ai-polish-weeks-9-12/03-RESEARCH.md (Pitfall 8: Open Graph Images Missing, lines 764-768)
  </read_first>
  <action>
Implement comprehensive SEO/sharing polish reading from site.ts:

1. src/components/seo/MetaTags.astro (per research Pattern 6):
   - Props: title?, description?, path?, ogImage?, noIndex?
   - Computes: canonicalURL, fullOGImage, pageTitle, pageDescription
   - Outputs: charset, viewport, canonical, robots, title, meta description
   - Open Graph: og:type, og:url, og:title, og:description, og:image (1200x630), og:image:width/height, og:site_name
   - Twitter: twitter:card (summary_large_image), twitter:url, twitter:title, twitter:description, twitter:image
   - JSON-LD WebSite structured data with SearchAction
   - Use siteConfig from '@/config/site'

2. src/components/seo/SitemapConfig.astro:
   - Configure @astrojs/sitemap with site: siteConfig.domain
   - filter: exclude /api/*, /dashboard (if auth), /paid-mode (if dynamic)
   - changefreq: 'weekly' for main pages, 'monthly' for compliance
   - lastmod: from git (auto)

3. public/robots.txt:
   ```
   User-agent: *
   Allow: /
   Disallow: /api/
   Sitemap: https://{siteConfig.domain}/sitemap-index.xml
   ```

4. astro.config.mjs: add @astrojs/sitemap integration

5. src/pages/index.astro: import and use <MetaTags /> in <head>

6. tests/e2e/seo-sharing.spec.ts:
   - Test each page: meta description present, OG tags match, canonical correct, Twitter cards present
   - Test robots.txt served at /robots.txt with correct content
   - Test sitemap.xml accessible and valid XML
   - Test JSON-LD structured data parses correctly
  </action>
  <verify>
    <automated>npm run test:e2e -- tests/e2e/seo-sharing.spec.ts</automated>
  </verify>
  <acceptance_criteria>
    - MetaTags.astro reads all fields from siteConfig (name, tagline, domain, priceInr, creditsPerPack)
    - Every page uses <MetaTags /> with appropriate overrides
    - canonical URL uses siteConfig.domain + current path
    - og:image references absolute URL (1200x630 PNG at /og-default.png or generated)
    - Twitter card: summary_large_image with same image
    - JSON-LD WebSite with SearchAction valid
    - @astrojs/sitemap in astro.config.mjs integrations
    - robots.txt at public/robots.txt with sitemap reference
    - tests/e2e/seo-sharing.spec.ts verifies all tags on all 9 pages
  </acceptance_criteria>
  <done>
SEO meta tags, Open Graph, Twitter Cards, canonical, sitemap, robots.txt all implemented and tested
  </done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Checkpoint: Manual Social Sharing Validation</name>
  <files>src/components/seo/MetaTags.astro, public/robots.txt</files>
  <action>
SEO meta tags, Open Graph, Twitter Cards, sitemap, robots.txt implemented. Manual validation with external tools required.
  </action>
  <verify>
    <automated>echo "Checkpoint: manual social sharing validation required - see how-to-verify"</automated>
  </verify>
  <done>
All social platforms show correct rendering, robots.txt and sitemap valid
  </done>
  <what-built>SEO meta tags, Open Graph, Twitter Cards, sitemap, robots.txt</what-built>
  <how-to-verify>
MANUAL VALIDATION REQUIRED — Test with external tools:

1. Deploy to staging/production preview
2. Facebook Sharing Debugger: https://developers.facebook.com/tools/debug/
   - Enter staging URL
   - Verify: og:title, og:description, og:image (1200x630), og:url correct
   - No warnings/errors

3. Twitter Card Validator: https://cards-dev.twitter.com/validator
   - Enter staging URL
   - Verify: twitter:card=summary_large_image, title, description, image render

4. LinkedIn Post Inspector: https://www.linkedin.com/post-inspector/
   - Enter staging URL
   - Verify preview shows correct title, description, image

5. Google Rich Results Test: https://search.google.com/test/rich-results
   - Verify JSON-LD WebSite structured data valid

6. Check robots.txt: curl https://staging.resumevane.dev/robots.txt
   - Contains Sitemap reference, allows /, disallows /api/

7. Check sitemap: curl https://staging.resumevane.dev/sitemap-index.xml
   - Valid XML, lists all public pages

Type "social-validated" if all tools show correct rendering, or describe issues.
  </how-to-verify>
  <resume-signal>Type "social-validated" or describe issues</resume-signal>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| User → Browser | Renders SEO meta, executes UI interactions |
| Social Platforms → Site | Crawl og:image, meta tags for sharing previews |
| Search Engines → Site | Crawl sitemap, robots.txt, canonical URLs |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-3-40 | Spoofing | Fake og:image URL | mitigate | og:image uses absolute URL from siteConfig.domain; validated in CI |
| T-3-41 | Tampering | SEO tag injection | mitigate | All tags generated from siteConfig at build; no user input |
| T-3-42 | Repudiation | Missing SEO on new pages | mitigate | MetaTags.astro required in all page layouts; CI check |
| T-3-43 | Information Disclosure | Sitemap exposes internal routes | mitigate | Sitemap filter excludes /api/*, auth routes |
| T-3-44 | Denial of Service | Large sitemap | mitigate | Small site (~10 pages); sitemap-index.xml minimal |
| T-3-45 | Elevation of Privilege | N/A | accept | SEO is public metadata |
</threat_model>

<verification>
- npm run test:e2e -- tests/e2e/seo-sharing.spec.ts passes
- Manual social sharing validation passes (checkpoint)
</verification>

<success_criteria>
- All pages have complete SEO meta, OG, Twitter, canonical, JSON-LD from site.ts
- robots.txt and sitemap.xml generated correctly at build
- Manual social sharing validation passes
</success_criteria>

<output>
Create .planning/phases/03-advanced-ai-polish-weeks-9-12/03-08a-SUMMARY.md when done
</output>