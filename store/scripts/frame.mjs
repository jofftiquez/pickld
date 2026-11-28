// Frames the raw Simulator captures in store/iphone/raw/6.9 as App Store screenshots in pickld.me's style, at both
// sizes App Store Connect takes for current iPhones. Colors come from the app's tokens; type is the site's Plus Jakarta
// Sans. Run from the repo root (needs Playwright's Chromium and ImageMagick):
//   node store/scripts/frame.mjs && store/scripts/check.sh
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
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
  ['brand', 'brandTint', 'brandText', 'ink', 'inkSoft', 'background', 'surface', 'onDarkMuted'].map((n) => [
    n,
    token(n),
  ]),
);
const font = (w) => `file://${join(root, `apps/web/src/fonts/PlusJakartaSans_${w}.ttf`)}`;

// Order is the order on the product page; the first three show in search results.
const slides = [
  {
    shot: 'today',
    theme: 'light',
    eyebrow: 'Pickld',
    title: 'One jar a day.<br><em>Eight moments.</em>',
    sub: 'One photo for each moment, morning to evening.',
  },
  {
    shot: 'jar',
    theme: 'tint',
    eyebrow: 'Your jar',
    title: 'Your real day,<br><em>in one jar.</em>',
    sub: 'Add a line for the day and share it with the people who read you.',
  },
  {
    shot: 'jars',
    theme: 'light',
    eyebrow: 'Jars',
    title: 'Only the people<br><em>you read.</em>',
    sub: 'Newest first. Nothing mixed in, nothing ranked by likes.',
  },
  {
    shot: 'close-friends',
    theme: 'dark',
    eyebrow: 'Close friends',
    title: 'Close friends<br><em>for the small stuff.</em>',
    sub: 'Share a moment with just your list. Nobody is told who is on it.',
  },
  {
    shot: 'calm',
    theme: 'tint',
    eyebrow: 'Calm controls',
    title: 'Calm<br><em>by default.</em>',
    sub: 'Hide like counts, take a break and set quiet hours.',
  },
  {
    shot: 'mention',
    theme: 'light',
    eyebrow: 'Tags',
    title: 'Tag the people<br><em>you were with.</em>',
    sub: 'Mention friends who read you back.',
  },
  {
    shot: 'shop',
    theme: 'tint',
    eyebrow: 'Stickers',
    title: 'Stickers for<br><em>real days.</em>',
    sub: 'Decorate your moments with stickers, bubbles and text.',
  },
  {
    shot: 'memories',
    theme: 'dark',
    eyebrow: 'Memories',
    title: 'On this day,<br><em>one year ago.</em>',
    sub: 'Every jar you fill becomes a memory to look back on.',
  },
];

const themes = {
  light: { bg: c.background, title: c.ink, em: c.brandText, sub: c.inkSoft, pillBg: c.brandTint, pillFg: c.brandText },
  tint: { bg: c.brandTint, title: c.ink, em: c.brandText, sub: c.inkSoft, pillBg: c.surface, pillFg: c.brandText },
  dark: { bg: c.ink, title: c.surface, em: c.brand, sub: c.onDarkMuted, pillBg: c.brand, pillFg: c.surface },
};

const html = (s, img) => {
  const t = themes[s.theme];
  return `<!doctype html><html><head><style>
@font-face{font-family:J;font-weight:600;src:url(${font('600SemiBold')})}
@font-face{font-family:J;font-weight:800;src:url(${font('800ExtraBold')})}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:100vw;height:100vh;overflow:hidden;background:${t.bg};font-family:J}
.head{padding:11vw 8vw 0}
.pill{display:inline-block;padding:1.5vw 3.2vw;border-radius:99vw;background:${t.pillBg};color:${t.pillFg};font-weight:800;font-size:3vw;letter-spacing:.08em;text-transform:uppercase}
h1{margin-top:4vw;color:${t.title};font-weight:800;font-size:9.6vw;line-height:1.04;letter-spacing:-.04em}
h1 em{font-style:normal;color:${t.em}}
p{margin-top:3.6vw;color:${t.sub};font-weight:600;font-size:4.3vw;line-height:1.4;max-width:80vw}
.phone{position:absolute;left:50%;bottom:7vw;transform:translateX(-50%);width:68vw;border:2.2vw solid ${c.ink};border-radius:11vw;overflow:hidden;background:${c.ink};box-shadow:0 6vw 14vw -6vw rgba(10,12,8,.55)}
.dark .phone{border-color:#2a2f24;box-shadow:0 6vw 14vw -6vw rgba(0,0,0,.9)}
.phone img{display:block;width:100%;border-radius:8.8vw}
</style></head><body class="${s.theme}"><div class="head"><span class="pill">${s.eyebrow}</span><h1>${s.title}</h1><p>${s.sub}</p></div>
<div class="phone"><img src="${img}"></div></body></html>`;
};

const sizes = { 6.9: [1320, 2868], 6.3: [1206, 2622] };
const browser = await chromium.launch();
const tmp = join(root, 'store/.tmp');
mkdirSync(tmp, { recursive: true });
for (const [name, [width, height]] of Object.entries(sizes)) {
  const out = join(root, 'store/iphone/framed', name);
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  for (const [i, s] of slides.entries()) {
    const file = join(tmp, `${s.shot}.html`);
    writeFileSync(file, html(s, `file://${join(root, 'store/iphone/raw/6.9', `${s.shot}.jpg`)}`));
    await page.goto(`file://${file}`);
    await page.evaluate(() => document.fonts.ready);
    const png = join(tmp, `${name}-${s.shot}.png`);
    await page.screenshot({ path: png });
    const jpg = join(out, `${String(i + 1).padStart(2, '0')}-${s.shot}.jpg`);
    // Flattened sRGB JPEG, no alpha and no metadata (App Store Connect refuses alpha channels).
    execFileSync('magick', [
      png,
      '-alpha',
      'off',
      '-colorspace',
      'sRGB',
      '-strip',
      '-sampling-factor',
      '4:4:4',
      '-quality',
      '93',
      jpg,
    ]);
    console.log(jpg);
  }
  await page.close();
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
