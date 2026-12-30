import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const fixture = resolve('tests/fixtures/resumes/Fictional_Strong_Resume.docx');
const compact = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\s*]+/g, '');

async function readExport(path: string, format: string) {
  const bytes = await readFile(path);
  if (format === 'DOCX') return (await mammoth.extractRawText({ path })).value;
  if (format !== 'PDF') return bytes.toString('utf8');
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    text += content.items.map(item => 'str' in item ? item.str : '').join(' ') + '\n';
  }
  await pdf.destroy();
  return text;
}

async function upload(page: Page, path = '/', file = fixture) {
  await page.goto(path);
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('Resume loaded', { exact: true })).toBeVisible();
}

test('empty and nonsense input cannot produce a score', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Check My Resume Free' }).click({ force: true });
  await expect(page.getByLabel('ATS Score Breakdown')).toHaveCount(0);
  await expect(page.getByRole('alert')).toContainText(/upload|paste/i);
  await page.getByRole('button', { name: 'Paste resume text instead' }).click();
  await page.locator('#paste-text').fill('hello world test 123');
  await page.getByRole('button', { name: 'Use Resume Text' }).click();
  await page.getByRole('button', { name: 'Check My Resume Free' }).click();
  await expect(page.getByRole('alert')).toContainText("doesn't look like a resume");
  await expect(page.getByLabel('ATS Score Breakdown')).toHaveCount(0);
});

test('real developer resume scores far lower for a nurse role than a developer role', async ({ page }) => {
  await upload(page);
  const scores: number[] = [];
  for (const jd of [
    'Registered Nurse\nRequired: nursing, patient care, clinical assessment, medication administration, RN license, triage, BLS, ACLS, wound care, infection control, electronic health records.',
    'Full-Stack Developer\nRequired: React, TypeScript, Node.js, PostgreSQL, Docker, AWS, Git, CI/CD, REST API, JavaScript.',
  ]) {
    await page.locator('#jd-input').fill(jd);
    await page.getByRole('button', { name: 'Check My Resume Free' }).click();
    const score = page.getByRole('heading', { name: 'Job Match & ATS Score' }).locator('../..').locator('.text-4xl');
    await expect(score).toBeVisible();
    // Wait for async keyword matching rather than accepting an intermediate score.
    await page.getByRole('tab', { name: 'Keywords & Match' }).click();
    await expect(page.getByRole('table', { name: 'Hard skills' })).toBeVisible();
    await page.getByText('All job keywords', { exact: true }).click();
    await expect(page.locator('#keyword-match').getByRole('heading', { name: /^Matched \(/ })).toBeVisible();
    await page.getByRole('tab', { name: 'ATS Readability' }).click();
    scores.push(Number(await score.innerText()));
    await page.getByRole('button', { name: 'Edit Resume or Job Description' }).click();
  }
  expect(scores[0]).toBeLessThan(55);
  expect(scores[1]! - scores[0]!).toBeGreaterThan(15);
});

test('all four templates produce real PDFs and every format preserves all parsed fields', async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await upload(page, '/templates/');
  const exported: string[] = [];
  async function download(format: string, prefix = '', minBytes = 500) {
    const pending = page.waitForEvent('download', { timeout: 15000 });
    await page.getByRole('button', { name: `Download ${format}`, exact: true }).click();
    const file = await pending;
    const path = testInfo.outputPath(`${prefix}${file.suggestedFilename()}`);
    await file.saveAs(path);
    const bytes = await readFile(path);
    // A short custom resume legitimately yields a small Markdown file.
    expect(bytes.length).toBeGreaterThan(minBytes);
    if (format === 'PDF') {
      expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
      const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise;
      let text = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const content = await (await pdf.getPage(i)).getTextContent();
        text += content.items.map(item => 'str' in item ? item.str : '').join(' ') + '\n';
      }
      await pdf.destroy();
      await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
      return text;
    }
    if (format === 'DOCX') return (await mammoth.extractRawText({ path })).value;
    return bytes.toString('utf8');
  }
  for (const name of ['Classic ATS', 'Awesome-CV', 'Academic & Research', 'Soft Accent Pro']) {
    await page.getByRole('button', { name: new RegExp(`^Select ${name.replace('&', '\\&')} `) }).click();
    exported.push(await download('PDF', `${name.split(' ')[0]}-`));
  }
  exported.push(await download('DOCX'));
  exported.push(await download('Markdown'));
  const json = JSON.parse(await download('JSON'));
  expect(json.experience).toHaveLength(2);
  expect(json.education).toHaveLength(1);
  expect(json.projects).toHaveLength(2);
  expect(json.skillsDetailed.featuredSkills.length).toBeGreaterThanOrEqual(10);
  const fields: string[] = [
    json.profile.name, json.profile.contact, json.profile.summary,
    ...json.experience.flatMap((job: { title: string; company: string; start: string; end: string; bullets: string[] }) => [job.title, job.company, job.start, job.end, ...job.bullets]),
    ...json.education.flatMap((entry: { degree: string; school: string; year: string; descriptions?: string[] }) => [entry.degree, entry.school, entry.year, ...(entry.descriptions ?? [])]),
    ...json.projects.flatMap((entry: { name: string; date: string; descriptions: string[] }) => [entry.name, entry.date, ...entry.descriptions]),
    ...json.skills,
  ];
  for (const text of exported) {
    for (const field of fields.filter(Boolean)) expect(compact(text)).toContain(compact(field));
    for (const heading of ['EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS']) expect(compact(text)).toContain(compact(heading));
  }
  expect(errors).toEqual([]);
  await page.getByText('Using your resume · Edit text', { exact: true }).click();
  await page.locator('#ai-output').fill('JANE OVERRIDE\njane.override@example.org\nSUMMARY\nBuilt developer tools for 50 teams.\nEXPERIENCE\nEngineer | Override Labs | Jan 2020 – Dec 2024\n- Built reliable systems\nEDUCATION\nBSc | Override University | 2019\nSKILLS\nTypeScript');
  await expect(page.getByText('Using custom resume text · Edit text', { exact: true })).toBeVisible();
  await expect(page.locator('#ai-output')).toHaveValue(/JANE OVERRIDE/);
  for (const format of ['JSON', 'PDF', 'DOCX', 'Markdown']) {
    const text = await download(format, 'override-', format === 'Markdown' ? 100 : 500);
    expect(compact(text), `${format} did not use custom text`).toContain(compact('JANE OVERRIDE'));
    expect(compact(text)).toContain(compact('Override University'));
    expect(text).not.toContain('AARAV');
  }
  expect(errors).toEqual([]);
});

test('restored draft remains editable and clears completely', async ({ page }) => {
  await upload(page);
  await page.reload();
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await expect(page.getByText('Resume loaded', { exact: true })).toBeVisible();
  if (!(await page.locator('#jd-input').isVisible())) {
    await page.getByRole('button', { name: 'Edit Resume or Job Description' }).click();
  }
  await page.locator('#jd-input').fill('Updated job description');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('resumevane_draft_v1')!).jdText)).toBe('Updated job description');
  await page.getByRole('button', { name: 'Check My Resume Free' }).click();
  await page.getByRole('button', { name: 'Clear all saved draft data from this device' }).click();
  await expect(page.getByLabel('ATS Score Breakdown')).toHaveCount(0);
  await expect(page.locator('#jd-input')).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('resumevane_draft_v1'))).toBeNull();
});

for (const source of [
  { file: 'Fictional_Strong_Resume.docx', roles: 2, education: 1, projects: 2, contains: 'AWS Certified Developer' },
  { file: 'synthetic-2col-canva.pdf', roles: 2, education: 1, projects: 1, contains: 'CI/CD' },
]) {
  test(`source fidelity: ${source.file}`, async ({ page }, testInfo) => {
    await upload(page, '/templates/', resolve('tests/fixtures/resumes', source.file));
    for (const format of ['PDF', 'DOCX', 'Markdown', 'JSON']) {
      const pending = page.waitForEvent('download');
      await page.getByRole('button', { name: `Download ${format}`, exact: true }).click();
      const file = await pending;
      const path = testInfo.outputPath(file.suggestedFilename());
      await file.saveAs(path);
      const text = await readExport(path, format);
      expect(compact(text)).toContain(compact(source.contains));
      if (format === 'PDF') await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
      if (format === 'JSON') {
        const data = JSON.parse(text);
        expect(data.experience).toHaveLength(source.roles);
        expect(data.education).toHaveLength(source.education);
        expect(data.projects).toHaveLength(source.projects);
      }
    }
  });
}

test('four light-paper previews and download actions remain accessible in both themes', async ({ page }) => {
  await page.goto('/templates/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const cards = page.locator('.template-card');
  await expect(cards).toHaveCount(4);
  for (const theme of ['light', 'dark']) {
    await page.evaluate(t => document.documentElement.classList.toggle('dark', t === 'dark'), theme);
    for (const card of await cards.all()) {
      const paper = card.locator('.template-paper');
      expect(await paper.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(theme === 'dark' ? 'rgb(28, 27, 25)' : 'rgb(242, 240, 235)');
      expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
    const actions = await page.getByRole('group', { name: 'Export options' }).boundingBox();
    const previews = await page.getByRole('group', { name: 'Resume template' }).boundingBox();
    // Export buttons must render BELOW the template picker (natural user flow).
    expect(previews!.y + previews!.height).toBeLessThan(actions!.y);
    await expect(page.getByRole('heading', { name: 'Layout Settings' })).toBeVisible();
  }
});

test('desktop input panels align and primary hover never changes bounds or adds a sweep', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  const panels = page.locator('.resume-inputs > div > .flex');
  const left = await panels.nth(0).boundingBox();
  const right = await panels.nth(1).boundingBox();
  expect(left!.y).toBe(right!.y);
  expect(left!.height).toBe(right!.height);
  const button = page.getByRole('button', { name: 'Check My Resume Free' });
  const before = await button.boundingBox();
  await button.hover();
  expect(await button.boundingBox()).toEqual(before);
  expect(await button.evaluate(el => getComputedStyle(el, '::before').content)).toBe('none');
});
