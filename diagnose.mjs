import { chromium } from 'playwright';

async function diagnose() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  const consoleMessages = [];
  const networkErrors = [];
  
  page.on('console', msg => {
    consoleMessages.push({ type: msg.type(), text: msg.text() });
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  
  page.on('pageerror', error => {
    errors.push(error.message);
  });
  
  page.on('response', response => {
    if (response.status() >= 400) {
      networkErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  
  try {
    await page.goto('http://localhost:4322/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    
    // Wait a bit for hydration
    await page.waitForTimeout(5000);
    
    // Check for main element
    const mainExists = await page.locator('main').count();
    console.log(`\n=== MAIN ELEMENTS: ${mainExists} ===`);
    
    // Check for astro-island
    const islands = await page.locator('astro-island').count();
    console.log(`\n=== ASTRO ISLANDS COUNT: ${islands} ===`);
    
    // Check for specific elements
    const uploadSection = await page.locator('text=Upload Resume').count();
    const jdTextarea = await page.locator('textarea[id="jd-input"]').count();
    console.log(`=== UPLOAD SECTION: ${uploadSection} ===`);
    console.log(`=== JD TEXTAREA (id=jd-input): ${jdTextarea} ===`);
    
    // Also check for any textarea with jd
    const allTextareas = await page.locator('textarea').count();
    console.log(`=== ALL TEXTAREAS: ${allTextareas} ===`);
    
    // Check for Workspace component
    const workspace = await page.locator('.min-h-screen').count();
    console.log(`=== WORKSPACE CONTAINERS: ${workspace} ===`);
    
    // Check for progress indicator steps
    const progressSteps = await page.locator('nav[aria-label="Workflow progress"]').count();
    console.log(`=== PROGRESS NAV: ${progressSteps} ===`);
    
    // Check for ATS X-Ray section
    const atsXray = await page.locator('text=ATS X-Ray View').count();
    console.log(`=== ATS X-RAY VIEW: ${atsXray} ===`);
    
    // Check for Keyword Match section
    const keywordMatch = await page.locator('text=Keyword Match').count();
    console.log(`=== KEYWORD MATCH: ${keywordMatch} ===`);
    
    // Check for Slop Detection
    const slopDetection = await page.locator('text=AI-Slop Detection').count();
    console.log(`=== SLOP DETECTION: ${slopDetection} ===`);
    
    // Check for Consistency Check
    const consistencyCheck = await page.locator('text=4-Way Consistency Check').count();
    console.log(`=== CONSISTENCY CHECK: ${consistencyCheck} ===`);
    
    // Check for Smart Prompt
    const smartPrompt = await page.locator('text=Smart Prompt Generator').count();
    console.log(`=== SMART PROMPT: ${smartPrompt} ===`);
    
    // Check for Export
    const exportSection = await page.locator('text=Export Your Resume').count();
    console.log(`=== EXPORT SECTION: ${exportSection} ===`);
    
    // Check for Knockout Quiz
    const knockout = await page.locator('text=Indian Market Knockout').count();
    console.log(`=== KNOCKOUT QUIZ: ${knockout} ===`);
    
    console.log('\n=== NETWORK ERRORS ===');
    networkErrors.forEach(e => console.log(e));
    
    console.log('\n=== CONSOLE MESSAGES ===');
    consoleMessages.forEach(m => console.log(`[${m.type}] ${m.text}`));
    
    console.log('\n=== ERRORS ===');
    errors.forEach(e => console.log(e));
    
    const title = await page.title();
    console.log(`\n=== PAGE TITLE: ${title} ===`);
    
  } catch (err) {
    console.error('Navigation error:', err.message);
  }
  
  await browser.close();
}

diagnose().catch(console.error);