import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const PASS = process.argv[2] || 'pass1';
const OUT_DIR = path.resolve(
  'C:/Users/ABHRONKOSH/.gemini/antigravity/brain/54844339-96cf-4d9b-90f8-adc73edd7209',
  `almanac-${PASS}`
);
fs.mkdirSync(OUT_DIR, { recursive: true });

const BROWSER_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];
const executablePath = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!executablePath) {
  throw new Error('No system Chrome/Edge executable found for Playwright visual audit.');
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Dev server did not respond at ${url}`);
}

async function run() {
  const port = 4179;
  const url = `http://127.0.0.1:${port}/`;

  const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--host', '127.0.0.1', '--strictPort'], {
    shell: true,
    stdio: 'pipe',
  });

  try {
    await waitForServer(url);
    const browser = await chromium.launch({
      executablePath,
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1.5,
    });
    const page = await context.newPage();

    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    // 1. Desktop Default (Bergen live weather) + wait for Open-Meteo response
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT_DIR, '01-desktop-live-hero.png') });
    await page.screenshot({ path: path.join(OUT_DIR, '02-desktop-full.png'), fullPage: true });

    // Read live mapped data for Bergen
    const bergenInfo = await page.evaluate(() => ({
      element: document.documentElement.getAttribute('data-element'),
      phase: document.documentElement.getAttribute('data-time-phase'),
      headline: document.querySelector('.masthead-element')?.textContent?.trim(),
      temp: document.querySelector('.pixel-temp')?.textContent?.trim(),
      city: document.querySelector('.masthead-city')?.textContent?.trim(),
      rationale: document.querySelector('.instrument-block .cell-caption')?.textContent?.trim(),
    }));

    // 2. Switch to Day & Night Observatory lighting to inspect solar day/night sky & lit Fontaine windows
    await page.getByRole('button', { name: /^day$/i }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, '03-desktop-day.png') });

    await page.getByRole('button', { name: /^night$/i }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT_DIR, '04-desktop-night.png') });

    // Reset lighting to Real before testing contrasting real cities
    await page.getByRole('button', { name: /^Real$/i }).click();

    // 4. Test City #2 (Reykjavík) & City #3 (Cairo) via City Search Modal
    const cityReadings = [bergenInfo];
    for (const targetCity of ['Reykjavík', 'Cairo', 'Singapore']) {
      await page.getByRole('button', { name: /Open city search/i }).click();
      await page.waitForTimeout(350);
      if (targetCity === 'Reykjavík') {
        await page.screenshot({ path: path.join(OUT_DIR, '05-desktop-search-modal.png') });
      }
      await page.getByRole('button', { name: targetCity, exact: true }).first().click();
      await page.waitForTimeout(1800);
      const info = await page.evaluate(() => ({
        element: document.documentElement.getAttribute('data-element'),
        phase: document.documentElement.getAttribute('data-time-phase'),
        headline: document.querySelector('.masthead-element')?.textContent?.trim(),
        temp: document.querySelector('.pixel-temp')?.textContent?.trim(),
        city: document.querySelector('.masthead-city')?.textContent?.trim(),
        rationale: document.querySelector('.instrument-block .cell-caption')?.textContent?.trim(),
      }));
      cityReadings.push(info);
      const slug = targetCity.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      await page.screenshot({ path: path.join(OUT_DIR, `06-desktop-city-${slug}.png`) });
    }

    // 5. Style Tile Desktop
    await page.getByRole('button', { name: 'Style Tile' }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, '07-desktop-style-tile.png'), fullPage: true });

    // 6. Mobile Viewport (390×844)
    const mobCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
    });
    const mobPage = await mobCtx.newPage();
    await mobPage.goto(url, { waitUntil: 'networkidle' });
    await mobPage.waitForTimeout(1400);
    await mobPage.screenshot({ path: path.join(OUT_DIR, '08-mobile-live-hero.png') });
    await mobPage.screenshot({ path: path.join(OUT_DIR, '09-mobile-full.png'), fullPage: true });

    await browser.close();

    console.log(`\n✓ VISUAL AUDIT (${PASS}) SAVED -> ${OUT_DIR}`);
    console.log('LIVE REAL-CITY READINGS:');
    for (const r of cityReadings) {
      console.log(`  • ${r.city} -> ${r.headline} (${r.temp}) [${r.phase}] | ${r.rationale}`);
    }
    if (errors.length) {
      console.error('PAGE ERRORS:', errors);
      process.exitCode = 1;
    }
  } finally {
    server.kill();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
