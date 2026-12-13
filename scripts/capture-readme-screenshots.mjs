import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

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
  await page.screenshot({ path: path.join(OUT, 'wayfinder-desktop.png'), fullPage: true });

  // Verify 0 live Open-Meteo calls during Wayfinder browsing & shuffle!
  console.log(`WAYFINDER LIVE OPEN-METEO CALLS: ${wayfinderOpenMeteoCalls} (MUST BE 0)`);
  trackingWayfinder = false;

  // 2. Fast-travel to a live Hydro city from Wayfinder
  await page.locator('.wayfinder-card__btn').first().click();
  await page.waitForTimeout(1900);
  await page.getByRole('button', { name: /^day$/i }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.join(OUT, 'main-hydro-fontaine.png') });

  // 3. Fast-travel to a live Pyro city from Wayfinder
  await page.getByRole('button', { name: 'Wayfinder' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('tab', { name: /Pyro/i }).click();
  await page.waitForTimeout(900);
  await page.locator('.wayfinder-card__btn').first().click();
  await page.waitForTimeout(1900);
  await page.getByRole('button', { name: /^day$/i }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.join(OUT, 'main-pyro-natlan.png') });

  // 4. Fast-travel to a live Cryo city from Wayfinder (Night Observatory showcase)
  await page.getByRole('button', { name: 'Wayfinder' }).click();
  await page.waitForTimeout(450);
  await page.getByRole('tab', { name: /Cryo/i }).click();
  await page.waitForTimeout(900);
  await page.locator('.wayfinder-card__btn').first().click();
  await page.waitForTimeout(1900);
  await page.getByRole('button', { name: /^night$/i }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(550);
  await page.screenshot({ path: path.join(OUT, 'main-cryo-snezhnaya.png') });

  // 5. Mobile Screenshots (390×844)
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
  await mob.goto('http://127.0.0.1:4188/#/wayfinder', { waitUntil: 'networkidle' });
  await mob.waitForTimeout(950);
  await mob.getByRole('tab', { name: /Hydro/i }).click();
  await mob.waitForTimeout(950);
  await mob.evaluate(() => window.scrollTo(0, 0));
  await mob.screenshot({ path: path.join(OUT, 'wayfinder-mobile.png') });

  await mob.locator('.wayfinder-card__btn').first().click();
  await mob.waitForTimeout(1900);
  await mob.evaluate(() => window.scrollTo(0, 0));
  await mob.screenshot({ path: path.join(OUT, 'main-mobile.png') });

  await browser.close();
  console.log('✓ ALL SCREENSHOTS CAPTURED IN docs/screenshots/');
} finally {
  server.close();
}
