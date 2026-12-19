# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\paid-flow-a11y.spec.ts >> Paid Flow Accessibility >> Automated accessibility scan with axe-core
- Location: tests\e2e\paid-flow-a11y.spec.ts:152:3

# Error details

```
Error: expect(received).toHaveLength(expected)

Expected length: 0
Received length: 1
Received array:  [{"description": "Ensure the contrast between foreground and background colors meets WCAG 2 AA minimum contrast ratio thresholds", "help": "Elements must meet minimum color contrast ratio thresholds", "helpUrl": "https://dequeuniversity.com/rules/axe/4.14/color-contrast?application=playwright", "id": "color-contrast", "impact": "serious", "nodes": [{"all": [], "any": [{"data": {"bgColor": "#101828", "contrastRatio": 3.66, "expectedContrastRatio": "4.5:1", "fgColor": "#6a7282", "fontSize": "10.5pt (14px)", "fontWeight": "normal", "messageKey": null}, "id": "color-contrast", "impact": "serious", "message": "Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "relatedNodes": [{"html": "<footer class=\"bg-gray-900 text-gray-300 mt-auto\" role=\"contentinfo\">", "target": ["footer"]}]}], "failureSummary": "Fix any of the following:
  Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "html": "<p class=\"text-sm text-gray-500\">
Your resume never leaves your browser. Zero server storage. Privacy first.
</p>", "impact": "serious", "none": [], "target": ["li:nth-child(2) > p"]}, {"all": [], "any": [{"data": {"bgColor": "#101828", "contrastRatio": 3.66, "expectedContrastRatio": "4.5:1", "fgColor": "#6a7282", "fontSize": "10.5pt (14px)", "fontWeight": "normal", "messageKey": null}, "id": "color-contrast", "impact": "serious", "message": "Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "relatedNodes": [{"html": "<footer class=\"bg-gray-900 text-gray-300 mt-auto\" role=\"contentinfo\">", "target": ["footer"]}]}], "failureSummary": "Fix any of the following:
  Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "html": "<p class=\"text-sm text-gray-500\">
© 2026 ResumeVane. All rights reserved.
</p>", "impact": "serious", "none": [], "target": [".pt-6 > p"]}, {"all": [], "any": [{"data": {"bgColor": "#101828", "contrastRatio": 3.66, "expectedContrastRatio": "4.5:1", "fgColor": "#6a7282", "fontSize": "10.5pt (14px)", "fontWeight": "normal", "messageKey": null}, "id": "color-contrast", "impact": "serious", "message": "Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "relatedNodes": [{"html": "<footer class=\"bg-gray-900 text-gray-300 mt-auto\" role=\"contentinfo\">", "target": ["footer"]}]}], "failureSummary": "Fix any of the following:
  Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "html": "<a href=\"/privacy\" class=\"text-sm text-gray-500 hover:text-white transition-colors cursor-pointer\">Privacy</a>", "impact": "serious", "none": [], "target": [".text-gray-500.hover\\:text-white[href$=\"privacy\"]"]}, {"all": [], "any": [{"data": {"bgColor": "#101828", "contrastRatio": 3.66, "expectedContrastRatio": "4.5:1", "fgColor": "#6a7282", "fontSize": "10.5pt (14px)", "fontWeight": "normal", "messageKey": null}, "id": "color-contrast", "impact": "serious", "message": "Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "relatedNodes": [{"html": "<footer class=\"bg-gray-900 text-gray-300 mt-auto\" role=\"contentinfo\">", "target": ["footer"]}]}], "failureSummary": "Fix any of the following:
  Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "html": "<a href=\"/terms\" class=\"text-sm text-gray-500 hover:text-white transition-colors cursor-pointer\">Terms</a>", "impact": "serious", "none": [], "target": [".text-gray-500.hover\\:text-white[href$=\"terms\"]"]}, {"all": [], "any": [{"data": {"bgColor": "#101828", "contrastRatio": 3.66, "expectedContrastRatio": "4.5:1", "fgColor": "#6a7282", "fontSize": "10.5pt (14px)", "fontWeight": "normal", "messageKey": null}, "id": "color-contrast", "impact": "serious", "message": "Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "relatedNodes": [{"html": "<footer class=\"bg-gray-900 text-gray-300 mt-auto\" role=\"contentinfo\">", "target": ["footer"]}]}], "failureSummary": "Fix any of the following:
  Element has insufficient color contrast of 3.66 (foreground color: #6a7282, background color: #101828, font size: 10.5pt (14px), font weight: normal). Expected contrast ratio of 4.5:1", "html": "<a href=\"/refund\" class=\"text-sm text-gray-500 hover:text-white transition-colors cursor-pointer\">Refund Policy</a>", "impact": "serious", "none": [], "target": [".text-gray-500.hover\\:text-white[href$=\"refund\"]"]}], "tags": ["cat.color", "wcag2aa", "wcag143", "TTv5", "TT13.c", "EN-301-549", "EN-9.1.4.3", "ACT", "RGAAv4", "RGAA-3.2.1"]}]
```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]:
  - banner [ref=f1e2]:
    - generic [ref=f1e4]:
      - link "ResumeVane - Home" [ref=f1e5] [cursor=pointer]:
        - /url: /
        - generic [ref=f1e8]: ResumeVane
      - generic [ref=f1e9]:
        - navigation "Main navigation" [ref=f1e10]:
          - link "Pricing" [ref=f1e11] [cursor=pointer]:
            - /url: ""
          - link "About" [ref=f1e12] [cursor=pointer]:
            - /url: /about
        - link "7 AI Resumes for ₹49" [ref=f1e13] [cursor=pointer]:
          - /url: /#checkout
  - main [ref=f1e15]:
    - region "Simple, Transparent Pricing" [ref=f1e16]:
      - heading "Simple, Transparent Pricing" [level=2] [ref=f1e17]
      - paragraph [ref=f1e18]: All core features are free forever. Pay only for AI-powered tailoring and advanced evidence tools.
      - table [ref=f1e20]:
        - rowgroup [ref=f1e21]:
          - row [ref=f1e22]:
            - columnheader "Feature" [ref=f1e23]
            - columnheader "Free" [ref=f1e24]
            - columnheader "Paid (₹49 / 7 credits)" [ref=f1e25]
        - rowgroup [ref=f1e26]:
          - row [ref=f1e27]:
            - cell "Upload PDF or DOCX (up to 5MB) — text extracted in your browser" [ref=f1e28]
            - cell "✓ Included" [ref=f1e29]
            - cell "✓ Included" [ref=f1e30]
          - row [ref=f1e31]:
            - 'cell "ATS X-Ray: see exactly what recruiters see" [ref=f1e32]'
            - cell "✓ Included" [ref=f1e33]
            - cell "✓ Included" [ref=f1e34]
          - row [ref=f1e35]:
            - cell "Keyword match against job descriptions" [ref=f1e36]
            - cell "✓ Included" [ref=f1e37]
            - cell "✓ Included" [ref=f1e38]
          - row [ref=f1e39]:
            - cell "Indian market fit questionnaire (5 questions)" [ref=f1e40]
            - cell "✓ Included" [ref=f1e41]
            - cell "✓ Included" [ref=f1e42]
          - row [ref=f1e43]:
            - cell "Buzzword & cliché detection" [ref=f1e44]
            - cell "✓ Included" [ref=f1e45]
            - cell "✓ Included" [ref=f1e46]
          - row [ref=f1e47]:
            - cell "Profile consistency check (LinkedIn, GitHub, Portfolio)" [ref=f1e48]
            - cell "✓ Included" [ref=f1e49]
            - cell "✓ Included" [ref=f1e50]
          - row [ref=f1e51]:
            - cell "Generate a structured AI prompt for tailoring" [ref=f1e52]
            - cell "✓ Included" [ref=f1e53]
            - cell "✓ Included" [ref=f1e54]
          - row [ref=f1e55]:
            - cell "Download as PDF or DOCX (ATS-safe single column)" [ref=f1e56]
            - cell "✓ Included" [ref=f1e57]
            - cell "✓ Included" [ref=f1e58]
          - row [ref=f1e59]:
            - 'cell "AI Tailor: rewrite bullets for a specific job" [ref=f1e60]'
            - cell "—" [ref=f1e61]
            - cell "✓ Included" [ref=f1e62]
          - row [ref=f1e63]:
            - 'cell "Evidence Interviewer: 2–3 questions to capture your real impact" [ref=f1e64]'
            - cell "—" [ref=f1e65]
            - cell "✓ Included" [ref=f1e66]
          - row [ref=f1e67]:
            - 'cell "Humanizer: strip buzzwords and clichés from your writing" [ref=f1e68]'
            - cell "—" [ref=f1e69]
            - cell "✓ Included" [ref=f1e70]
          - row [ref=f1e71]:
            - 'cell "Side-by-side diff: accept or reject each change" [ref=f1e72]'
            - cell "—" [ref=f1e73]
            - cell "✓ Included" [ref=f1e74]
          - row [ref=f1e75]:
            - 'cell "Application pack: tailored resume, LinkedIn sync, outreach draft, interview prep" [ref=f1e76]'
            - cell "—" [ref=f1e77]
            - cell "✓ Included" [ref=f1e78]
          - row [ref=f1e79]:
            - 'cell "Magic Pass: 7 credits for ₹49, no signup, no expiry, stored locally" [ref=f1e80]'
            - cell "—" [ref=f1e81]
            - cell "✓ Included" [ref=f1e82]
      - generic [ref=f1e83]:
        - paragraph [ref=f1e84]: "Magic Pass: 7 credits for ₹49. No signup. No expiry. Stored locally in your browser."
        - link "Get 7 AI Resumes for ₹49" [ref=f1e85] [cursor=pointer]:
          - /url: /#paid-mode
  - contentinfo [ref=f1e86]:
    - generic [ref=f1e87]:
      - generic [ref=f1e88]:
        - generic [ref=f1e89]:
          - generic [ref=f1e90]: ResumeVane
          - paragraph [ref=f1e94]: Check if your resume passes ATS filters. Built for Indian tech professionals.
        - navigation "Legal and compliance pages" [ref=f1e95]:
          - heading "Legal & Compliance" [level=3] [ref=f1e96]
          - list [ref=f1e97]:
            - listitem [ref=f1e98]:
              - link "About ResumeVane" [ref=f1e99] [cursor=pointer]:
                - /url: /about
            - listitem [ref=f1e100]:
              - link "Contact & Support" [ref=f1e101] [cursor=pointer]:
                - /url: /contact
            - listitem [ref=f1e102]:
              - link "Pricing & Credits" [ref=f1e103] [cursor=pointer]:
                - /url: ""
            - listitem [ref=f1e104]:
              - link "Privacy Policy" [ref=f1e105] [cursor=pointer]:
                - /url: /privacy
            - listitem [ref=f1e106]:
              - link "Terms of Service" [ref=f1e107] [cursor=pointer]:
                - /url: /terms
            - listitem [ref=f1e108]:
              - link "Refund Policy" [ref=f1e109] [cursor=pointer]:
                - /url: /refund
        - generic [ref=f1e110]:
          - heading "Privacy & Support" [level=3] [ref=f1e111]
          - list [ref=f1e112]:
            - listitem [ref=f1e113]:
              - link "support@resumevane.dev" [ref=f1e114] [cursor=pointer]:
                - /url: "mailto:{siteConfig.supportEmail}"
            - listitem [ref=f1e117]:
              - paragraph [ref=f1e118]: Your resume never leaves your browser. Zero server storage. Privacy first.
      - generic [ref=f1e119]:
        - paragraph [ref=f1e120]: © 2026 ResumeVane. All rights reserved.
        - navigation "Footer navigation" [ref=f1e121]:
          - link "Privacy" [ref=f1e122] [cursor=pointer]:
            - /url: /privacy
          - link "Terms" [ref=f1e123] [cursor=pointer]:
            - /url: /terms
          - link "Refund Policy" [ref=f1e124] [cursor=pointer]:
            - /url: /refund
```

# Test source

```ts
  68  |       await expect(modal).toBeVisible();
  69  |       
  70  |       // Tab through modal elements - focus should not escape
  71  |       const focusableInModal = await modal.locator('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
  72  |       expect(focusableInModal.length).toBeGreaterThan(0);
  73  |     }
  74  |   });
  75  | 
  76  |   test('ToneSelector radio group keyboard navigation (arrows, Enter)', async ({ page }) => {
  77  |     await page.goto(`${BASE_URL}/pricing`);
  78  |     
  79  |     // Trigger paid flow to reach tone selector
  80  |     // This would require going through payment -> pass -> tailor flow
  81  |     // For now, check if tone selector component exists and is keyboard accessible
  82  |     const toneSelector = page.locator('[role="radiogroup"], .tone-selector, [data-testid="tone-selector"]').first();
  83  |     
  84  |     if (await toneSelector.isVisible()) {
  85  |       const radioButtons = await toneSelector.locator('[role="radio"], input[type="radio"]').all();
  86  |       expect(radioButtons.length).toBe(3); // fresher, junior, senior
  87  |       
  88  |       // Test arrow key navigation
  89  |       await radioButtons[0].focus();
  90  |       await page.keyboard.press('ArrowRight');
  91  |       await expect(radioButtons[1]).toBeFocused();
  92  |     }
  93  |   });
  94  | 
  95  |   test('EvidenceInterviewer textarea + submit accessible', async ({ page }) => {
  96  |     await page.goto(`${BASE_URL}/pricing`);
  97  |     
  98  |     // Check for interviewer component
  99  |     const interviewer = page.locator('[data-testid="evidence-interviewer"], .evidence-interviewer').first();
  100 |     
  101 |     if (await interviewer.isVisible()) {
  102 |       const textarea = interviewer.locator('textarea').first();
  103 |       const submitButton = interviewer.locator('button[type="submit"], button:has-text("Submit")').first();
  104 |       
  105 |       await expect(textarea).toBeVisible();
  106 |       await expect(submitButton).toBeVisible();
  107 |       
  108 |       // Check textarea has label
  109 |       const textareaId = await textarea.getAttribute('id');
  110 |       const label = page.locator(`label[for="${textareaId}"]`);
  111 |       await expect(label).toBeVisible();
  112 |     }
  113 |   });
  114 | 
  115 |   test('SideBySideDiff Accept/Reject buttons keyboard accessible', async ({ page }) => {
  116 |     await page.goto(`${BASE_URL}/pricing`);
  117 |     
  118 |     const diffComponent = page.locator('[data-testid="side-by-side-diff"], .side-by-side-diff').first();
  119 |     
  120 |     if (await diffComponent.isVisible()) {
  121 |       const acceptButton = diffComponent.locator('button:has-text("Accept")').first();
  122 |       const rejectButton = diffComponent.locator('button:has-text("Reject")').first();
  123 |       
  124 |       await expect(acceptButton).toBeVisible();
  125 |       await expect(rejectButton).toBeVisible();
  126 |       
  127 |       // Test keyboard access
  128 |       await acceptButton.focus();
  129 |       await expect(acceptButton).toBeFocused();
  130 |       
  131 |       await page.keyboard.press('Tab');
  132 |       await expect(rejectButton).toBeFocused();
  133 |     }
  134 |   });
  135 | 
  136 |   test('PackDownloader download buttons keyboard accessible', async ({ page }) => {
  137 |     await page.goto(`${BASE_URL}/pricing`);
  138 |     
  139 |     const packDownloader = page.locator('[data-testid="pack-downloader"], .pack-downloader').first();
  140 |     
  141 |     if (await packDownloader.isVisible()) {
  142 |       const downloadButtons = await packDownloader.locator('button, a[download]').all();
  143 |       expect(downloadButtons.length).toBeGreaterThan(0);
  144 |       
  145 |       for (const button of downloadButtons) {
  146 |         await button.focus();
  147 |         await expect(button).toBeFocused();
  148 |       }
  149 |     }
  150 |   });
  151 | 
  152 |   test('Automated accessibility scan with axe-core', async ({ page }) => {
  153 |     await page.goto(`${BASE_URL}/pricing`);
  154 |     
  155 |     const accessibilityScanResults = await new AxeBuilder({ page }).analyze();
  156 |     
  157 |     // Log violations for debugging
  158 |     if (accessibilityScanResults.violations.length > 0) {
  159 |       console.log('Accessibility violations:', JSON.stringify(accessibilityScanResults.violations, null, 2));
  160 |     }
  161 |     
  162 |     // Expect no violations for critical issues
  163 |     const criticalViolations = accessibilityScanResults.violations.filter(v => v.impact === 'critical');
  164 |     expect(criticalViolations).toHaveLength(0);
  165 |     
  166 |     // Expect no violations for serious issues
  167 |     const seriousViolations = accessibilityScanResults.violations.filter(v => v.impact === 'serious');
> 168 |     expect(seriousViolations).toHaveLength(0);
      |                               ^ Error: expect(received).toHaveLength(expected)
  169 |   });
  170 | });
```