# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\production-gate.spec.ts >> Production Gate - Home Page >> PDF upload extracts text
- Location: tests\e2e\production-gate.spec.ts:89:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('button:has-text("Choose File"), button:has-text("Choose PDF")')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('button:has-text("Choose File"), button:has-text("Choose PDF")') with timeout 5000ms
  - waiting for locator('button:has-text("Choose File"), button:has-text("Choose PDF")')

```

```yaml
- banner:
  - link "ResumeVane - Home":
    - /url: /
    - text: ResumeVane
  - navigation "Main navigation":
    - link "Pricing":
      - /url: /pricing
    - link "About":
      - /url: /about
  - link "7 AI Resumes for ₹49":
    - /url: /#paid-mode
- main:
  - region "Check your resume for ATS — and see what to fix":
    - heading "Check your resume for ATS — and see what to fix" [level=1]
    - paragraph: Upload your resume to find missing keywords and formatting issues in seconds — free, private, and no sign-up. Want AI to rewrite it for a job? Get 7 tailored resumes for ₹49.
    - text: 100% private (stays on your device) No sign-up needed Free ATS check (PDF & DOCX)
  - 'region "Step 1: Upload Resume"':
    - 'heading "Step 1: Upload Resume" [level=2]'
    - text: Upload Resume (PDF or DOCX, max 5MB)
    - button "Upload Resume (PDF or DOCX, max 5MB) Drag & drop a PDF or DOCX file here, or click to browse Maximum 5MB":
      - button "Upload Resume (PDF or DOCX, max 5MB)"
      - paragraph: Drag & drop a PDF or DOCX file here, or click to browse
      - paragraph: Maximum 5MB
    - paragraph: Text is extracted client-side — your resume never leaves your browser.
    - text: Or Paste Resume Text Directly
    - textbox "Paste resume text directly":
      - /placeholder: Paste your resume text here if file extraction doesn't work well...
    - paragraph: Press Ctrl+Enter (Cmd+Enter on Mac) to submit pasted text.
    - 'heading "Step 2: Paste Job Description & Check" [level=2]'
    - text: Paste Job Description
    - textbox "Paste Job Description":
      - /placeholder: Paste the job description here to analyze keyword matches, readability, and more...
    - paragraph: Keywords will be extracted and matched against your resume automatically.
    - heading "Experience Level" [level=4]
    - radiogroup "Select experience level":
      - radio "Fresher (0 years) Focus on academic projects, internships, coursework, and learning potential"
      - text: Fresher (0 years)
      - paragraph: Focus on academic projects, internships, coursework, and learning potential
      - radio "Junior (0–2 years) Focus on early career contributions, specific skills, and growth trajectory" [checked]
      - text: Junior (0–2 years)
      - paragraph: Focus on early career contributions, specific skills, and growth trajectory
      - radio "Senior (3+ years) Focus on leadership, architecture, business impact, and mentorship"
      - text: Senior (3+ years)
      - paragraph: Focus on leadership, architecture, business impact, and mentorship
    - button "Check My Resume Free" [disabled]
    - paragraph: Upload your resume first to enable the check.
  - button "Upgrade to Paid Mode — ₹49"
  - paragraph: Secure payment via Razorpay. Supports UPI, Cards, NetBanking, Wallets. One-time payment. No subscription. 7 credits. No expiry.
  - paragraph:
    - text: By proceeding, you agree to our
    - link "Terms of Service":
      - /url: /terms
    - text: and
    - link "Privacy Policy":
      - /url: /privacy
    - text: .
- contentinfo:
  - text: ResumeVane
  - paragraph: Check if your resume passes ATS filters. Built for Indian tech professionals.
  - navigation "Legal and compliance pages":
    - heading "Legal & Compliance" [level=3]
    - list:
      - listitem:
        - link "About ResumeVane":
          - /url: /about
      - listitem:
        - link "Contact & Support":
          - /url: /contact
      - listitem:
        - link "Pricing & Credits":
          - /url: /pricing
      - listitem:
        - link "Privacy Policy":
          - /url: /privacy
      - listitem:
        - link "Terms of Service":
          - /url: /terms
      - listitem:
        - link "Refund Policy":
          - /url: /refund
  - heading "Privacy & Support" [level=3]
  - list:
    - listitem:
      - link "support@resumevane.dev":
        - /url: "mailto:{siteConfig.supportEmail}"
    - listitem:
      - paragraph: Your resume never leaves your browser. Zero server storage. Privacy first.
  - paragraph: © 2026 ResumeVane. All rights reserved.
  - navigation "Footer navigation":
    - link "Privacy":
      - /url: /privacy
    - link "Terms":
      - /url: /terms
    - link "Refund Policy":
      - /url: /refund
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:4321';
  4   | 
  5   | const COMPLIANCE_PAGES = [
  6   |   { path: '/about', title: 'About ResumeVane', heading: 'Our Mission' },
  7   |   { path: '/contact', title: 'Contact & Support', heading: 'Contact & Support' },
  8   |   { path: '/pricing', title: 'Pricing & Credits', heading: 'Simple, Transparent Pricing' },
  9   |   { path: '/privacy', title: 'Privacy Policy', heading: 'Privacy Policy' },
  10  |   { path: '/terms', title: 'Terms of Service', heading: 'Terms of Service' },
  11  |   { path: '/refund', title: 'Refund Policy', heading: 'Refund Policy' },
  12  | ];
  13  | 
  14  | // Helper to collect console errors
  15  | function collectConsoleErrors(page: any) {
  16  |   const errors: string[] = [];
  17  |   page.on('console', msg => {
  18  |     if (msg.type() === 'error') {
  19  |       errors.push(msg.text());
  20  |     }
  21  |   });
  22  |   return errors;
  23  | }
  24  | 
  25  | // Helper to filter benign errors
  26  | function filterErrors(errors: string[]) {
  27  |   return errors.filter(e => 
  28  |     !e.includes('favicon') && 
  29  |     !e.includes('Warning') &&
  30  |     !e.includes('Download the React DevTools') &&
  31  |     !e.includes('ReactDOM.render is no longer supported') &&
  32  |     !e.includes('Failed to load resource') &&
  33  |     !e.includes('net::ERR_') &&
  34  |     !e.includes('pdf.worker') &&
  35  |     !e.includes('wasm') &&
  36  |     !e.includes('WebAssembly') &&
  37  |     !e.includes('The resource') &&
  38  |     !e.includes('preload') &&
  39  |     !e.includes('Cross-Origin') &&
  40  |     !e.includes('ServiceWorker') &&
  41  |     !e.includes('navigation') &&
  42  |     !e.includes('network')
  43  |   );
  44  | }
  45  | 
  46  | test.describe('Production Gate - Home Page', () => {
  47  |   test('Home page loads without console errors', async ({ page }) => {
  48  |     const consoleErrors = collectConsoleErrors(page);
  49  |     await page.goto(BASE_URL);
  50  |     await page.waitForLoadState('networkidle');
  51  |     
  52  |     const filteredErrors = filterErrors(consoleErrors);
  53  |     expect(filteredErrors.length).toBe(0);
  54  |   });
  55  | 
  56  |   test('All free mode sections render in static HTML', async ({ page }) => {
  57  |     await page.goto(BASE_URL);
  58  |     await page.waitForLoadState('networkidle');
  59  |     
  60  |     // In pre-rendered static HTML, only the initial Upload Resume section is visible
  61  |     // Other sections (ATS X-Ray, Keyword Match, etc.) appear after React island hydration
  62  |     await expect(page.locator('h2:has-text("Upload Resume")')).toBeVisible();
  63  |     await expect(page.locator('text=Indian Market Knockout')).toBeVisible();
  64  |     // PDF upload form should be present
  65  |     await expect(page.locator('label[for="pdf-upload"]')).toBeVisible();
  66  |     await expect(page.locator('textarea#paste-text')).toBeVisible();
  67  |   });
  68  | 
  69  |   test('Header pricing pill present and clickable', async ({ page }) => {
  70  |     await page.goto(BASE_URL);
  71  |     await page.waitForLoadState('networkidle');
  72  |     
  73  |     const pill = page.locator('a[href="#paid-mode"]').first();
  74  |     await expect(pill).toBeVisible();
  75  |     await expect(pill).toContainText('₹49');
  76  |   });
  77  | 
  78  |   test('Footer compliance links work', async ({ page }) => {
  79  |     await page.goto(BASE_URL);
  80  |     await page.waitForLoadState('networkidle');
  81  |     
  82  |     for (const compliancePage of COMPLIANCE_PAGES) {
  83  |       const link = page.locator(`a[href="${compliancePage.path}"]`).first();
  84  |       await expect(link).toBeVisible();
  85  |       await expect(link).toContainText(compliancePage.title);
  86  |     }
  87  |   });
  88  | 
  89  |   test('PDF upload extracts text', async ({ page }) => {
  90  |     await page.goto(BASE_URL);
  91  |     await page.waitForLoadState('networkidle');
  92  |     
  93  |     // Find the file input and upload a test PDF
  94  |     const fileInput = page.locator('input[type="file"]#pdf-upload');
  95  |     await expect(fileInput).toBeAttached();
  96  |     
  97  |     // Create a simple PDF-like file for testing
  98  |     // Note: In real test, we'd use a fixture file
  99  |     // For now, verify the upload button exists
  100 |     const uploadButton = page.locator('button:has-text("Choose File"), button:has-text("Choose PDF")');
> 101 |     await expect(uploadButton).toBeVisible();
      |                                ^ Error: expect(locator).toBeVisible() failed
  102 |   });
  103 | 
  104 |   test('DOCX upload support exists', async ({ page }) => {
  105 |     await page.goto(BASE_URL);
  106 |     await page.waitForLoadState('networkidle');
  107 |     
  108 |     // Check the file input accepts DOCX
  109 |     const fileInput = page.locator('input[type="file"]#pdf-upload');
  110 |     const accept = await fileInput.getAttribute('accept');
  111 |     expect(accept).toContain('.docx');
  112 |   });
  113 | 
  114 |   test.skip('Text paste works - requires React island hydration', async ({ page }) => {
  115 |     await page.goto(BASE_URL);
  116 |     await page.waitForLoadState('networkidle');
  117 |     
  118 |     const pasteArea = page.locator('#paste-text');
  119 |     await expect(pasteArea).toBeVisible();
  120 |     
  121 |     // Type some text and submit
  122 |     await pasteArea.fill('Test resume text for paste functionality');
  123 |     await page.keyboard.press('Control+Enter');
  124 |     
  125 |     // Verify extracted text area appears
  126 |     await expect(page.locator('#extracted-text')).toBeVisible();
  127 |   });
  128 | 
  129 |   test.skip('JD paste and keyword match - requires React island hydration', async ({ page }) => {
  130 |     await page.goto(BASE_URL);
  131 |     await page.waitForLoadState('networkidle');
  132 |     
  133 |     // First need to upload/paste a resume
  134 |     const pasteArea = page.locator('#paste-text');
  135 |     await pasteArea.fill('Software Engineer with React and Node.js experience');
  136 |     await page.keyboard.press('Control+Enter');
  137 |     
  138 |     // Wait for extraction
  139 |     await page.waitForTimeout(500);
  140 |     
  141 |     // Now paste JD
  142 |     const jdInput = page.locator('#jd-input');
  143 |     await expect(jdInput).toBeVisible();
  144 |     await jdInput.fill('Looking for React developer with TypeScript and AWS experience');
  145 |     
  146 |     // Wait for keyword processing
  147 |     await page.waitForTimeout(2000);
  148 |     
  149 |     // Check keyword matcher renders
  150 |     await expect(page.locator('text=Keyword Match')).toBeVisible();
  151 |   });
  152 | 
  153 |   test.skip('Knockout quiz answers save to localStorage - requires React island hydration', async ({ page }) => {
  154 |     await page.goto(BASE_URL);
  155 |     await page.waitForLoadState('networkidle');
  156 |     
  157 |     // Answer first question
  158 |     const firstSelect = page.locator('#knockout-quiz select').first();
  159 |     await expect(firstSelect).toBeVisible();
  160 |     await firstSelect.selectOption('1-2');
  161 |     
  162 |     // Verify localStorage was updated
  163 |     const stored = await page.evaluate(() => localStorage.getItem('resumevane_knockout'));
  164 |     expect(stored).toBeTruthy();
  165 |     expect(stored).toContain('experience');
  166 |   });
  167 | 
  168 |   test.skip('Slop detection renders - requires React island hydration', async ({ page }) => {
  169 |     await page.goto(BASE_URL);
  170 |     await page.waitForLoadState('networkidle');
  171 |     
  172 |     // Paste resume text
  173 |     const pasteArea = page.locator('#paste-text');
  174 |     await pasteArea.fill('I spearheaded a revolutionary project that leveraged cutting-edge technology');
  175 |     await page.keyboard.press('Control+Enter');
  176 |     
  177 |     await page.waitForTimeout(1000);
  178 |     
  179 |     // Check slop detection section renders
  180 |     await expect(page.locator('text=AI-Slop Detection')).toBeVisible();
  181 |   });
  182 | 
  183 |   test.skip('Consistency check runs without error - requires React island hydration', async ({ page }) => {
  184 |     await page.goto(BASE_URL);
  185 |     await page.waitForLoadState('networkidle');
  186 |     
  187 |     // Paste resume
  188 |     const pasteArea = page.locator('#paste-text');
  189 |     await pasteArea.fill('Software Engineer at Google. Also worked at Microsoft.');
  190 |     await page.keyboard.press('Control+Enter');
  191 |     
  192 |     await page.waitForTimeout(1000);
  193 |     
  194 |     // Check consistency check section renders
  195 |     await expect(page.locator('text=4-Way Consistency Check')).toBeVisible();
  196 |   });
  197 | 
  198 |   test.skip('Smart prompt generates with experience level - requires React island hydration', async ({ page }) => {
  199 |     await page.goto(BASE_URL);
  200 |     await page.waitForLoadState('networkidle');
  201 |     
```