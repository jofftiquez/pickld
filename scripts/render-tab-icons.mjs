// Renders the native tab bar's Moments, Jars and Discover icons (D-108) from the app's Phosphor icon font, so the iOS 26
// Liquid Glass bar uses the same glyphs as the custom bar. Today's image is the Pickld "P" (Joff) and is not rendered here.
// Usage: node scripts/render-tab-icons.mjs   (writes apps/mobile/assets/tabs/<name>.png, @2x and @3x)
// Black on transparent; iOS draws them as template images in the bar's own colors.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

import { icons } from '../apps/mobile/src/components/icons.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'apps/mobile/assets/tabs');
const glyphs = JSON.parse(readFileSync(resolve(root, 'apps/mobile/src/components/iconGlyphs.json'), 'utf8'));
const font = readFileSync(resolve(root, 'apps/mobile/assets/fonts/Phosphor.ttf')).toString('base64');
const POINTS = 26; // UIKit's tab bar image size.
// Tab name → icon in icons.ts (Discover uses the compass, D-130).
const TABS = { moments: 'moments', jars: 'jars', discover: 'compass' };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const scale of [1, 2, 3]) {
  const page = await browser.newPage({ viewport: { width: POINTS, height: POINTS }, deviceScaleFactor: scale });
  for (const [name, icon] of Object.entries(TABS)) {
    await page.setContent(
      `<style>@font-face{font-family:P;src:url(data:font/ttf;base64,${font})}html,body{margin:0;background:transparent}` +
        `i{display:block;width:${POINTS}px;height:${POINTS}px;font:${POINTS}px/${POINTS}px P;font-style:normal;color:#000;text-align:center}</style>` +
        `<i>&#${glyphs[icons[icon]]};</i>`,
    );
    await page.evaluate(() => document.fonts.ready);
    await page
      .locator('i')
      .screenshot({ path: resolve(out, scale === 1 ? `${name}.png` : `${name}@${scale}x.png`), omitBackground: true });
  }
  await page.close();
}
await browser.close();
console.log(`Wrote ${out}`);
