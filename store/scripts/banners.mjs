// Renders the App Store creative assets: the product page header (21:9, 3840×1646) and the search results card
// (3:2, 3840×2560), each with its key art inside Apple's art safe area and the photo cards running to the edges.
// Colors come from the app's tokens, type is the site's Plus Jakarta Sans, the wordmark is the site's Logo path and
// the photos are pickld.me's face-free CC0 moment photos. Run from the repo root (Playwright's Chromium, ImageMagick):
//   node store/scripts/banners.mjs && store/scripts/check.sh
// SAFE=1 writes copies with the safe areas outlined to the system temp folder, for review only.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const tokens = readFileSync(join(root, 'apps/mobile/src/theme/tokens.ts'), 'utf8');
const token = (name) => {
  const hex = new RegExp(`^\\s*${name}: '(#[0-9a-f]{6})'`, 'm').exec(tokens)?.[1];
  if (!hex) throw new Error(`colors.${name} not found in tokens.ts`);
  return hex;
};
const c = Object.fromEntries(
  ['brand', 'brandTint', 'brandText', 'ink', 'inkSoft', 'surface', 'photoPlaceholder'].map((n) => [n, token(n)]),
);
const logo = /fillRule="evenodd" d="([^"]+)"/.exec(
  readFileSync(join(root, 'apps/web/src/components/Logo.tsx'), 'utf8'),
)?.[1];
if (!logo) throw new Error('wordmark path not found in Logo.tsx');
const font = (w) => `file://${join(root, `apps/web/src/fonts/PlusJakartaSans_${w}.ttf`)}`;
const photo = (name) => `file://${join(root, 'apps/web/src/marketing/moments', `${name}.jpg`)}`;
const safe = process.env.SAFE === '1';

// [photo, #tag or '', left px, top px, width px, rotation deg]; a card is 3:4.
const card = ([img, tag, x, y, w, r]) =>
  `<div class="card" style="left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg)"><img src="${photo(img)}">${
    tag ? `<span>#${tag}</span>` : ''
  }</div>`;

const wordmark = (h) =>
  `<svg height="${h}" width="${(h * 588) / 243}" viewBox="29 12 588 243"><path fill="${c.brand}" fill-rule="evenodd" d="${logo}"/></svg>`;

const page = ({ width, height, safeBox, body }) => `<!doctype html><html><head><style>
@font-face{font-family:J;font-weight:600;src:url(${font('600SemiBold')})}
@font-face{font-family:J;font-weight:800;src:url(${font('800ExtraBold')})}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${width}px;height:${height}px;overflow:hidden;background:${c.brandTint};font-family:J;position:relative}
.card{position:absolute;aspect-ratio:3/4;border-radius:44px;overflow:hidden;border:12px solid ${c.surface};background:${c.photoPlaceholder};box-shadow:0 40px 80px -36px rgba(10,12,8,.55)}
.card img{width:100%;height:100%;object-fit:cover;display:block}
.card::after{content:'';position:absolute;inset:55% 0 0;background:linear-gradient(transparent,rgba(10,12,8,.55))}
.card span{z-index:1;position:absolute;left:30px;bottom:24px;color:${c.surface};font-weight:800;font-size:44px;text-shadow:0 2px 12px rgba(0,0,0,.4)}
h1{color:${c.ink};font-weight:800;letter-spacing:-.04em;line-height:1.02}
h1 em{font-style:normal;color:${c.brandText}}
p{color:${c.inkSoft};font-weight:600;line-height:1.35}
.phone{position:absolute;border:22px solid ${c.ink};border-radius:96px;overflow:hidden;background:${c.ink};box-shadow:0 60px 120px -50px rgba(10,12,8,.6)}
.phone img{display:block;width:100%;border-radius:74px}
.safe{position:absolute;outline:6px dashed #e0245e;z-index:99}
</style></head><body>${body}${
  safe
    ? `<div class="safe" style="left:${safeBox[0]}px;top:${safeBox[1]}px;width:${safeBox[2]}px;height:${safeBox[3]}px"></div>`
    : ''
}</body></html>`;

// Product page header: safe area 1646×661 at (1097, 493).
const header = page({
  width: 3840,
  height: 1646,
  safeBox: [1097, 493, 1646, 661],
  body: [
    // Auxiliary art: moment cards running off both sides.
    ...[
      ['whereami-2', '', -120, 260, 460, -8],
      ['afternoon-2', '', 250, 900, 430, 7],
      ['mebusywith-2', '', 330, 120, 420, 6],
      ['ootd-3', '', 600, 660, 400, -6],
      ['evening-3', '', 2920, 120, 420, -6],
      ['whoamiwith-3', '', 2830, 820, 430, 7],
      ['afternoon-3', '', 3270, 420, 460, 8],
      ['morning-2', '', 3500, 1080, 420, -7],
    ].map(card),
    // Key art in the safe area: a fan of three moments and the headline.
    ...[
      ['evening-1', '', 1400, 600, 340, 13],
      ['whoamiwith-1', '', 1210, 600, 340, -13],
      ['morning-1', 'morning', 1300, 565, 360, 0],
    ].map(card),
    `<div style="position:absolute;left:1800px;top:625px;width:930px">${wordmark(100)}
<h1 style="margin-top:30px;font-size:112px">One jar a day.<br><em>Eight moments.</em></h1></div>`,
  ].join(''),
});

// Search results card: safe area 2168×1030 at (836, 765).
const search = page({
  width: 3840,
  height: 2560,
  safeBox: [836, 765, 2168, 1030],
  body: [
    ...[
      ['whereami-1', '', -60, 120, 520, -7],
      ['afternoon-1', '', 520, -180, 500, 6],
      ['evening-2', '', 1100, 40, 480, -5],
      ['mebusywith-3', '', 2300, -160, 500, 6],
      ['whereami-3', '', 2880, 60, 500, -6],
      ['morning-3', '', 3400, -80, 520, 7],
      ['ootd-2', '', -100, 1700, 520, 6],
      ['afternoon-3', '', 470, 2000, 500, -6],
      ['evening-3', '', 1080, 1900, 480, 5],
      ['mebusywith-1', '', 2300, 2000, 500, -5],
      ['whoamiwith-3', '', 2900, 1820, 500, 7],
      ['evening-1', '', 3420, 2040, 520, -6],
    ].map(card),
    // Key art: headline left, the real Today screen right with two moments fanned behind it.
    `<div style="position:absolute;left:900px;top:930px;width:1250px">${wordmark(120)}
<h1 style="margin-top:44px;font-size:150px">One jar a day.<br><em>Eight moments.</em></h1>
<p style="margin-top:40px;font-size:62px;max-width:1150px">Share your real day with the people who read you.</p></div>`,
    ...[
      ['whereami-2', '', 2260, 920, 360, -12],
      ['afternoon-1', '', 2560, 970, 360, 12],
    ].map(card),
    `<div class="phone" style="left:2340px;top:780px;width:470px"><img src="file://${join(
      root,
      'store/iphone/raw/6.9/today.jpg',
    )}"></div>`,
  ].join(''),
});

const out = join(root, 'store/iphone/creative');
const tmp = join(root, 'store/.tmp');
mkdirSync(out, { recursive: true });
mkdirSync(tmp, { recursive: true });
const browser = await chromium.launch();
for (const [name, html, width, height] of [
  ['header-3840x1646', header, 3840, 1646],
  ['search-results-3840x2560', search, 3840, 2560],
]) {
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, html);
  const pg = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await pg.goto(`file://${file}`);
  await pg.evaluate(() => document.fonts.ready);
  const shot = join(tmp, `${name}.png`);
  await pg.screenshot({ path: shot });
  await pg.close();
  const dest = safe ? join(tmpdir(), `${name}-safe.png`) : join(out, `${name}.png`);
  // 8-bit RGB PNG with no alpha and no metadata (App Store Connect refuses alpha; the header must be PNG).
  execFileSync('magick', [shot, '-alpha', 'off', '-colorspace', 'sRGB', '-strip', '-depth', '8', `PNG24:${dest}`]);
  console.log(dest);
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
