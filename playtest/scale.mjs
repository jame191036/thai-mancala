import { reachMenu } from './lib/common.mjs';
// AC-UI1 / Beta ข้อ 5: Fit 16:9 pixelated scaling, base 480×270, PWA manifest & icons, Thai Mali font.
// Runs with the harness default viewport (1280×720 @ dpr 1 → canvas fills 1280×720 edge-to-edge).
export default [
  reachMenu,
  {
    // GDD §10: all text is drawn with the bundled font. On the production build this also
    // proves the Content-Security-Policy lets the font load.
    name: 'the bundled Mali font is loaded (Thai and Latin)',
    action: 'expect',
    expect: {
      expression: `['400', '700'].every((w) => document.fonts.check(w + ' 12px "Mali"', 'หมากขุม AI 12'))
        && [...document.fonts].filter((f) => f.family.replace(/"/g, '') === 'Mali' && f.status === 'loaded').length`,
      equals: 4,
    },
  },
  // The browser tab: an icon in both sizes, and a page marked as Thai (no offer to translate it).
  {
    name: 'load the tab icons',
    action: 'eval',
    code: `Promise.all([...document.querySelectorAll('link[rel=icon]')].map(async (l) => { const i = new Image(); i.src = l.href; await i.decode(); return [l.getAttribute('sizes'), i.width + 'x' + i.height]; })).then((r) => { window.__icons = r; }, (e) => { window.__icons = String(e); });`,
  },
  { name: 'tab icons answered', action: 'waitFor', expression: `window.__icons !== undefined`, timeout: 3000 },
  { name: 'tab icons of 16 and 32 px, Thai page', action: 'expect', expect: { expression: `[window.__icons, document.documentElement.lang]`, equals: [[['16x16', '16x16'], ['32x32', '32x32']], 'th'] } },
  // PWA manifest & icons load cleanly without CSP violations.
  {
    name: 'fetch PWA manifest and decode PWA icons',
    action: 'eval',
    code: `(async () => {
      const link = document.querySelector('link[rel="manifest"]');
      const res = await fetch(link.href);
      const m = await res.json();
      const sizes = await Promise.all(m.icons.map(async (ic) => {
        const img = new Image();
        img.src = new URL(ic.src, link.href).href;
        await img.decode();
        return img.width + 'x' + img.height;
      }));
      window.__pwa = { display: m.display, orientation: m.orientation, lang: m.lang, sizes };
    })().catch((e) => { window.__pwa = String(e); });`,
  },
  { name: 'PWA manifest answered', action: 'waitFor', expression: `window.__pwa !== undefined`, timeout: 3000 },
  {
    name: 'PWA manifest declares fullscreen landscape and valid 192/512 icons',
    action: 'expect',
    expect: { expression: `window.__pwa`, equals: { display: 'fullscreen', orientation: 'landscape', lang: 'th', sizes: ['192x192', '512x512'] } },
  },
  { name: 'the colour outside the game is the one the backgrounds sink into', action: 'expect', expect: { expression: `[getComputedStyle(document.body).backgroundColor, game.config.backgroundColor.rgba.replace(/\\s/g, '')]`, equals: ['rgb(16, 13, 24)', 'rgba(16,13,24,1)'] } },
  {
    name: 'canvas backing store is the 480×270 base resolution',
    action: 'expect',
    expect: { expression: `[game.canvas.width, game.canvas.height]`, equals: [480, 270] },
  },
  {
    name: 'canvas uses pixelated rendering and fills the 1280×720 viewport in 16:9',
    action: 'expect',
    expect: {
      expression: `(() => {
        const r = game.canvas.getBoundingClientRect();
        const ir = getComputedStyle(game.canvas).imageRendering;
        return [Math.round(r.width), Math.round(r.height), /pixelated|crisp-edges/.test(ir)];
      })()`,
      equals: [1280, 720, true],
    },
  },
  {
    name: 'rotate overlay stays hidden in landscape',
    action: 'expect',
    expect: { expression: `document.getElementById('rotate-overlay').hidden`, equals: true },
  },
];
