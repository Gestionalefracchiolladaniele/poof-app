// Generate Poof app icons from design siga/poof-happy.svg using headless Chrome.
// No new npm deps — we drive the already-installed Chrome with --screenshot.
//
// Produces:
//   assets/icon.png           1024x1024  full icon (dark-amber bg + Poof + aura)
//   assets/adaptive-icon.png  1024x1024  Android foreground (TRANSPARENT bg + Poof)
//
// Run: node scripts/gen-icon.mjs

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const SVG = readFileSync(join(ROOT, 'design siga', 'poof-happy.svg'), 'utf8');

const CHROME_CANDIDATES = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const CHROME = CHROME_CANDIDATES.find(existsSync);
if (!CHROME) {
  console.error('No Chrome/Edge found. Aborting.');
  process.exit(1);
}

// The figure SVG already has width="200" height="404". We strip those so CSS
// height controls it, and force the fig id onto the root <svg>.
const figSvg = SVG
  .replace(/width="200"/, '')
  .replace(/height="404"/, '')
  .replace('<svg ', '<svg id="fig" preserveAspectRatio="xMidYMid meet" ');

function pageHtml({ withBackground, figHeight, w = 1024, h = 1024, auraTop = '42%', auraSize = 760 }) {
  const bg = withBackground
    ? 'background: linear-gradient(160deg, #241A0C 0%, #16100A 55%, #0E0906 100%);'
    : 'background: transparent;';
  const aura = withBackground
    ? `#stage::before{content:"";position:absolute;left:50%;top:${auraTop};width:${auraSize}px;height:${auraSize}px;
        transform:translate(-50%,-50%);
        background:radial-gradient(circle,rgba(212,175,90,0.22) 0%,rgba(212,175,90,0) 70%);}`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
    html,body{margin:0;padding:0;background:transparent;}
    #stage{width:${w}px;height:${h}px;${bg}position:relative;overflow:hidden;}
    ${aura}
    #fig{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
         height:${figHeight}px;width:auto;}
  </style></head><body><div id="stage">${figSvg}</div></body></html>`;
}

function shoot(html, outPath, size = { w: 1024, h: 1024 }) {
  const dir = mkdtempSync(join(tmpdir(), 'poof-icon-'));
  const htmlPath = join(dir, 'icon.html');
  const pngPath = join(dir, 'shot.png');
  writeFileSync(htmlPath, html, 'utf8');
  execFileSync(CHROME, [
    '--headless',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--default-background-color=00000000', // transparent where bg is transparent
    `--window-size=${size.w},${size.h}`,
    `--screenshot=${pngPath}`,
    `file://${htmlPath.replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' });
  if (!existsSync(pngPath)) throw new Error('screenshot not produced for ' + outPath);
  copyFileSync(pngPath, outPath);
  rmSync(dir, { recursive: true, force: true });
  console.log('wrote', outPath);
}

// Full icon: figure ~70% of height, on dark-amber bg.
shoot(pageHtml({ withBackground: true, figHeight: 720 }), join(ROOT, 'assets', 'icon.png'));
// Adaptive foreground: Android masks to a circle/squircle (~66% safe zone), so
// the tall figure must be small enough that head (ember) + filter aren't clipped.
shoot(pageHtml({ withBackground: false, figHeight: 470 }), join(ROOT, 'assets', 'adaptive-icon.png'));

// Splash: expo-splash-screen draws the image (scaled to imageWidth) centered on
// its own backgroundColor (#16100A). So the splash asset is the MASCOT ONLY on a
// transparent square — the dark bg comes from the plugin, no double background.
const SPLASH = 1200;
shoot(
  pageHtml({ withBackground: false, figHeight: Math.round(SPLASH * 0.82), w: SPLASH, h: SPLASH }),
  join(ROOT, 'assets', 'splash.png'),
  { w: SPLASH, h: SPLASH },
);

console.log('done');
