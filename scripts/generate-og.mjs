import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

const OUT = join(process.cwd(), 'public', 'og-image.png');
const WIDTH = 1200;
const HEIGHT = 630;

const DARK_OBSIDIAN = '#111315';
const DEEP_TEAL = '#2DD4BF';

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: ${WIDTH}px;
    height: ${HEIGHT}px;
    background: ${DARK_OBSIDIAN};
    color: #F1F5F9;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    overflow: hidden;
  }
  body {
    position: relative;
    background: ${DARK_OBSIDIAN};
  }

  /* ---------- Header ---------- */
  .header {
    position: absolute;
    top: 56px;
    left: 60px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .rv-mark {
    width: 44px;
    height: 44px;
    display: block;
  }
  .wordmark {
    font-size: 29px;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #FFFFFF;
  }
  .wordmark span {
    color: ${DEEP_TEAL};
  }
  .pill {
    margin-left: 10px;
    padding: 3px 10px;
    border-radius: 999px;
    background: ${DEEP_TEAL};
    color: ${DARK_OBSIDIAN};
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    white-space: nowrap;
  }

  /* ---------- Left column ---------- */
  .left {
    position: absolute;
    left: 60px;
    top: 230px;
    max-width: 520px;
  }
  .headline {
    font-size: 44px;
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: -0.03em;
    color: #FFFFFF;
    margin-bottom: 22px;
    max-width: 500px;
  }
  .subtitle {
    font-size: 19px;
    font-weight: 400;
    line-height: 1.5;
    color: #94A3B8;
    max-width: 470px;
    margin-bottom: 46px;
  }
  .url-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 7px 14px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    background: rgba(255, 255, 255, 0.04);
    color: #FFFFFF;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .url-pill::before {
    content: '';
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: ${DEEP_TEAL};
  }

  /* ---------- Right column: floating glass ATS score card ---------- */
  .right {
    position: absolute;
    right: 60px;
    top: 130px;
    width: 320px;
  }
  .glass {
    position: relative;
    padding: 28px 26px 26px;
    border-radius: 20px;
    background: #181B1F;
    border: 1px solid #272B30;
    overflow: hidden;
  }
  .glass::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0; height: 1px;
    background: linear-gradient(90deg, transparent, rgba(20, 184, 166, 0.45), transparent);
  }
  .score {
    font-size: 46px;
    font-weight: 900;
    line-height: 1;
    letter-spacing: -0.04em;
    color: #FFFFFF;
    margin-bottom: 4px;
  }
  .score-slash {
    color: rgba(255, 255, 255, 0.35);
    font-weight: 400;
  }
  .status {
    font-size: 13.5px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${DEEP_TEAL};
    margin-bottom: 24px;
  }
  .checks { list-style: none; }
  .checks li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14.5px;
    font-weight: 500;
    color: #E2E8F0;
    margin-bottom: 10px;
  }
  .checks li:last-child { margin-bottom: 0; }
  .check {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border-radius: 50%;
    background: #059669;
    color: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 800;
    line-height: 1;
    box-shadow: 0 0 0 2px rgba(5, 150, 105, 0.35);
  }
</style>
</head>
<body>
  <header class="header">
    <svg class="rv-mark" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" rx="14" fill="#0F766E"/>
      <text x="32" y="40" text-anchor="middle" fill="#FFFFFF" font-family="system-ui" font-weight="900" font-size="28">RV</text>
    </svg>
    <div class="wordmark">Resume<span>Vane</span></div>
    <div class="pill">100% BROWSER-LOCAL</div>
  </header>

  <section class="left">
    <h1 class="headline">Check your resume for ATS.</h1>
    <p class="subtitle">Find missing keywords. Export a clearer resume. Free checks stay in your browser.</p>
    <a class="url-pill" href="https://resumevane.dev" target="_blank" rel="noopener">
      resumevane.dev
    </a>
  </section>

  <section class="right">
    <div class="glass">
      <div class="score">A clearer CV.</div>
      <div class="status">Ready for your next role</div>
      <ul class="checks">
        <li><div class="check">✓</div>Contact &amp; Structure</li>
        <li><div class="check">✓</div>Keyword Match</li>
        <li><div class="check">✓</div>Clean PDF Export</li>
      </ul>
    </div>
  </section>
</body>
</html>
`;

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setViewportSize({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);

    await page.screenshot({ path: OUT, fullPage: false });
  } finally {
    await browser.close();
  }

  // Verify dimensions from PNG header (IHDR width/height at bytes 16-23, big-endian).
  const buf = readFileSync(OUT);
  const isPNG = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (!isPNG) throw new Error('Output is not a valid PNG');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const sizeKB = (buf.length / 1024).toFixed(1);

  console.log(`Generated ${OUT}`);
  console.log(`Dimensions: ${width}x${height} (expected ${WIDTH}x${HEIGHT})`);
  console.log(`File size: ${sizeKB} KB`);

  if (width !== WIDTH || height !== HEIGHT) {
    throw new Error(`Dimension mismatch: got ${width}x${height}, expected ${WIDTH}x${HEIGHT}`);
  }
})();
