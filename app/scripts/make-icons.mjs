// Draws the app icon and splash screens for the web app, iOS and Android from one design,
// so they never drift apart. Needs Playwright (the same one the end-to-end tests use).
//
//   node scripts/make-icons.mjs
//
// Re-run after changing the mark below, then `npx cap sync`.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('playwright');

const INK = '#1b1915';
const PAPER = '#f5f1e8';
const NIGHT = '#141311';
const CREAM = '#fffdf8';
const MARK = '#ffd84a';

const font = readFileSync(join(app, 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')).toString('base64');

/** The letter and its highlighter stroke, in a 100×100 box. */
const glyph = (letter, stroke) => `
  <text x="50" y="69" text-anchor="middle" font-family="Mark" font-size="74" fill="${letter}">A</text>
  <rect x="24" y="77" width="52" height="7.5" rx="3.75" fill="${stroke}"/>`;

/** kind: full = square edge to edge · rounded = with corners · circle · glyph = letter only, with room around it. */
function iconSvg(kind) {
  const scale = kind === 'glyph' ? 0.58 : kind === 'maskable' ? 0.8 : 1;
  const inner = `<g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${glyph(CREAM, MARK)}</g>`;
  const ground =
    kind === 'glyph' ? '' : kind === 'rounded' ? `<rect width="100" height="100" rx="22.5" fill="${INK}"/>` : kind === 'circle' ? `<circle cx="50" cy="50" r="50" fill="${INK}"/>` : `<rect width="100" height="100" fill="${INK}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">${ground}${inner}</svg>`;
}

/** The mark on a plain ground, sized from the shorter side. */
function splashSvg(width, height, dark) {
  const size = Math.round(Math.min(width, height) * 0.22);
  const x = (width - size) / 2;
  const y = (height - size) / 2;
  const tile = dark ? CREAM : INK;
  const letter = dark ? INK : CREAM;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%">
    <rect width="${width}" height="${height}" fill="${dark ? NIGHT : PAPER}"/>
    <svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100">
      <rect width="100" height="100" rx="22.5" fill="${tile}"/>${glyph(letter, MARK)}
    </svg>
  </svg>`;
}

const page = (svg) => `<!doctype html><style>
  @font-face { font-family: Mark; src: url(data:font/woff2;base64,${font}) format('woff2'); }
  html, body { margin: 0; height: 100%; background: transparent; }
  svg { display: block; }
</style>${svg}`;

const browser = await chromium.launch();
async function render(file, width, height, svg, transparent = false) {
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await tab.setContent(page(svg));
  await tab.evaluate(() => document.fonts.ready);
  mkdirSync(dirname(file), { recursive: true });
  await tab.screenshot({ path: file, omitBackground: transparent });
  await tab.close();
}
const icon = (file, size, kind) => render(join(app, file), size, size, iconSvg(kind), kind !== 'full' && kind !== 'maskable');

// Web
await icon('public/icons/icon-32.png', 32, 'rounded');
await icon('public/icons/icon-192.png', 192, 'rounded');
await icon('public/icons/icon-512.png', 512, 'rounded');
await icon('public/icons/icon-maskable-512.png', 512, 'maskable');
await icon('public/icons/apple-touch-icon.png', 180, 'full');

// iOS: one 1024 square without transparency; the system rounds it.
const ios = 'ios/App/App/Assets.xcassets';
await icon(`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 'full');
for (const [name, dark] of [['splash-2732x2732', false], ['splash-2732x2732-dark', true]]) {
  await render(join(app, `${ios}/Splash.imageset/${name}.png`), 2732, 2732, splashSvg(2732, 2732, dark));
}
const scales = ['1x', '2x', '3x'];
writeFileSync(
  join(app, `${ios}/Splash.imageset/Contents.json`),
  `${JSON.stringify(
    {
      images: [
        ...scales.map((scale) => ({ idiom: 'universal', filename: 'splash-2732x2732.png', scale })),
        ...scales.map((scale) => ({ idiom: 'universal', filename: 'splash-2732x2732-dark.png', scale, appearances: [{ appearance: 'luminosity', value: 'dark' }] })),
      ],
      info: { version: 1, author: 'xcode' },
    },
    null,
    2,
  )}\n`,
);

// Android
const res = 'android/app/src/main/res';
for (const [density, size] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await icon(`${res}/mipmap-${density}/ic_launcher.png`, size, 'rounded');
  await icon(`${res}/mipmap-${density}/ic_launcher_round.png`, size, 'circle');
  await icon(`${res}/mipmap-${density}/ic_launcher_foreground.png`, Math.round(size * 2.25), 'glyph');
}
writeFileSync(join(app, `${res}/values/ic_launcher_background.xml`), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${INK.toUpperCase()}</color>\n</resources>\n`);
const splashes = { 'drawable': [480, 320], 'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280], 'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920], 'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280] };
for (const [folder, [w, h]] of Object.entries(splashes)) await render(join(app, `${res}/${folder}/splash.png`), w, h, splashSvg(w, h, false));

await browser.close();
console.log('Icons and splash screens written for web, iOS and Android.');
