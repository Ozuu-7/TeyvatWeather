import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const SKYGUESSR_ONLY = process.argv.includes('--skyguessr-only');
const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'docs/screenshots');
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const filePath = path.join(DIST, cleanUrl === '/' ? 'index.html' : cleanUrl);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

await new Promise((r) => server.listen(4188, '127.0.0.1', r));

const exe = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find((p) => fs.existsSync(p));

try {
  const browser = await chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

  let wayfinderOpenMeteoCalls = 0;
  let trackingWayfinder = false;
  page.on('request', (req) => {
    if (trackingWayfinder && req.url().includes('open-meteo.com')) {
      wayfinderOpenMeteoCalls++;
    }
  });

  if (!SKYGUESSR_ONLY) {
    // 1. Open directly to Wayfinder to verify ZERO live Open-Meteo API calls
    await page.goto('http://127.0.0.1:4188/#/wayfinder', { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    trackingWayfinder = true;

    // Click through Hydro, Pyro, Cryo + Shuffle while verifying 0 Open-Meteo requests
    await page.getByRole('tab', { name: /Hydro/i }).click();
    await page.waitForTimeout(950);
    await page.getByRole('button', { name: /Shuffle Cities/i }).click();
    await page.waitForTimeout(950);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, 'wayfinder-desktop.png'), fullPage: true, animations: 'disabled' });

    // Verify 0 live Open-Meteo calls during Wayfinder browsing & shuffle!
    console.log(`WAYFINDER LIVE OPEN-METEO CALLS: ${wayfinderOpenMeteoCalls} (MUST BE 0)`);
    trackingWayfinder = false;

    // 2. Fast-travel to a live Hydro city from Wayfinder
    await page.locator('.wayfinder-card__btn').first().click();
    await page.locator('.fast-travel-overlay').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: /^day$/i }).click({ force: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(OUT, 'main-hydro-fontaine.png'), animations: 'disabled' });

    // 3. Fast-travel to a live Pyro city from Wayfinder
    await page.getByRole('button', { name: 'Wayfinder' }).click({ force: true });
    await page.waitForTimeout(450);
    await page.getByRole('tab', { name: /Pyro/i }).click();
    await page.waitForTimeout(900);
    await page.locator('.wayfinder-card__btn').first().click();
    await page.locator('.fast-travel-overlay').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: /^day$/i }).click({ force: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(OUT, 'main-pyro-natlan.png'), animations: 'disabled' });

    // 4. Fast-travel to a live Cryo city from Wayfinder (Night Observatory showcase)
    await page.getByRole('button', { name: 'Wayfinder' }).click({ force: true });
    await page.waitForTimeout(450);
    await page.getByRole('tab', { name: /Cryo/i }).click();
    await page.waitForTimeout(900);
    await page.locator('.wayfinder-card__btn').first().click();
    await page.locator('.fast-travel-overlay').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(900);
    await page.getByRole('button', { name: /^night$/i }).click({ force: true });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(OUT, 'main-cryo-snezhnaya.png'), animations: 'disabled' });
  }

  // 5. Skyguessr Daily + Endless verification (ZERO live Open-Meteo calls!)
  let skyguessrOpenMeteoCalls = 0;
  let trackingSkyguessr = false;
  page.on('request', (req) => {
    if (trackingSkyguessr && req.url().includes('open-meteo.com')) {
      skyguessrOpenMeteoCalls++;
    }
  });

  // Open Skyguessr cleanly in a fresh tab with tutorial dismissed so mid-game UI is crystal clear
  const gamePage = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  gamePage.on('request', (req) => {
    if (req.url().includes('open-meteo.com')) {
      skyguessrOpenMeteoCalls++;
    }
  });
  await gamePage.addInitScript(() => {
    localStorage.setItem('teyvat-weather:skyguessr:tutorial-seen:v1', 'true');
  });
  await gamePage.goto('http://127.0.0.1:4188/#/skyguessr', { waitUntil: 'networkidle' });
  await gamePage.waitForTimeout(950);

  // Submit 2 guesses so the screenshot showcases distance, compass arrow, glowing glyphs, and unlocked hints!
  const input = gamePage.locator('#skyguessr-city-input');
  await input.fill('Paris');
  await gamePage.waitForTimeout(200);
  await input.press('Enter');
  await gamePage.waitForTimeout(450);

  // Only submit a second guess if Paris didn't accidentally win Day 1!
  if (await input.isVisible()) {
    await input.fill('Tokyo');
    await gamePage.waitForTimeout(200);
    await input.press('Enter');
    await gamePage.waitForTimeout(450);
  }

  await gamePage.evaluate(() => window.scrollTo(0, 0));
  await gamePage.waitForTimeout(250);
  await gamePage.screenshot({ path: path.join(OUT, 'skyguessr-desktop.png'), fullPage: true, animations: 'disabled' });

  // Also test Endless mode & New Mystery Sky button while verifying 0 Open-Meteo requests!
  await gamePage.getByRole('tab', { name: /^Endless$/i }).click();
  await gamePage.waitForTimeout(600);
  await gamePage.getByRole('button', { name: /New Mystery Sky/i }).click();
  await gamePage.waitForTimeout(500);
  console.log(`SKYGUESSR LIVE OPEN-METEO CALLS: ${skyguessrOpenMeteoCalls} (MUST BE 0)`);
  if (skyguessrOpenMeteoCalls > 0) {
    throw new Error(`Skyguessr made ${skyguessrOpenMeteoCalls} live Open-Meteo calls!`);
  }
  await gamePage.close();

  // 6. Mobile Screenshots (390×844)
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
  await mob.addInitScript(() => {
    localStorage.setItem('teyvat-weather:skyguessr:tutorial-seen:v1', 'true');
  });

  await mob.goto('http://127.0.0.1:4188/#/skyguessr', { waitUntil: 'domcontentloaded' });
  await mob.waitForTimeout(950);
  await mob.evaluate(() => window.scrollTo(0, 0));
  await mob.screenshot({ path: path.join(OUT, 'skyguessr-mobile.png'), animations: 'disabled' });

  if (!SKYGUESSR_ONLY) {
    await mob.goto('http://127.0.0.1:4188/#/wayfinder', { waitUntil: 'networkidle' });
    await mob.waitForTimeout(950);
    await mob.getByRole('tab', { name: /Hydro/i }).click();
    await mob.waitForTimeout(950);
    await mob.evaluate(() => window.scrollTo(0, 0));
    await mob.screenshot({ path: path.join(OUT, 'wayfinder-mobile.png'), animations: 'disabled' });

    await mob.locator('.wayfinder-card__btn').first().click();
    await mob.waitForTimeout(1900);
    await mob.evaluate(() => window.scrollTo(0, 0));
    await mob.screenshot({ path: path.join(OUT, 'main-mobile.png'), animations: 'disabled' });
  }

  await browser.close();
  console.log('✓ ALL SCREENSHOTS CAPTURED IN docs/screenshots/');
} finally {
  server.close();
}
