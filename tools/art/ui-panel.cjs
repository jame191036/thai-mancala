// Draws the 9-slice wooden UI buttons, dialogs and focus frame in Style B (Chamfered Flat Wood Plaque + Thin Gold Trim, GDD §8).
//   node tools/art/ui-panel.cjs   →  public/assets/ui-panel.png (4 frames of 24×24, margin 1, spacing 2)
// Frames: 0 = normal button, 1 = active/gold button, 2 = dialog/panel container, 3 = focus frame.
// Keep frame order, size, margin and spacing in sync with src/display/uiPanel.ts.
const os = require('node:os');
const path = require('node:path');
const P = require(process.env.CODIXEL ?? path.join(os.homedir(), '.claude/skills/codixel/core/pixel.js'));

const OUT = path.join(__dirname, '../../public/assets');

const WOOD = P.hueRamp(9, { hue: 24, shift: 18, sat: 0.42, satDrop: 0.24, light: [0.08, 0.58] });
const DARK_WOOD = P.hueRamp(8, { hue: 22, shift: 18, sat: 0.36, satDrop: 0.25, light: [0.06, 0.44] });
const GOLD = P.hueRamp(8, { hue: 40, shift: 22, sat: 0.68, satDrop: 0.18, light: [0.16, 0.78] });
const CREAM = [243, 233, 210]; // #F3E9D2
const EDGE = [26, 16, 14];     // #1A100E

const FRAME = 24;
const MARGIN = 1;
const SPACING = 2;

function makeTileB(kind) {
  const N = FRAME;
  const b = new P.Buf(N, N);
  const cornerDist = (x, y) => Math.min(x, N - 1 - x) + Math.min(y, N - 1 - y);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const cd = cornerDist(x, y);
      if (cd < 2) continue; // 2 px diagonal chamfer on all 4 corners
      const rim = Math.min(x, y, N - 1 - x, N - 1 - y);
      const onOuter = rim === 0 || cd === 2;

      if (kind === 'focus') {
        if (onOuter) b.pset(x, y, EDGE);
        else if (rim === 1 || cd === 3) b.pset(x, y, CREAM);
        continue;
      }

      if (onOuter) {
        b.pset(x, y, EDGE);
        continue;
      }

      const onTrim = rim === 1 || cd === 3;
      if (kind === 'normal') {
        if (onTrim) b.pset(x, y, y === 1 || x === 1 ? WOOD[6] : WOOD[3]);
        else b.pset(x, y, y === N - 2 ? DARK_WOOD[2] : DARK_WOOD[3]);
      } else if (kind === 'active') {
        if (onTrim) b.pset(x, y, y === 1 || x === 1 ? GOLD[7] : GOLD[3]);
        else b.pset(x, y, y === N - 2 ? GOLD[4] : GOLD[5]);
      } else if (kind === 'panel') {
        if (onTrim) b.pset(x, y, y === 1 || x === 1 ? GOLD[6] : GOLD[4]);
        else if (rim === 2 || cd === 4) b.pset(x, y, DARK_WOOD[0]);
        else if (rim === 3 || cd === 5) b.pset(x, y, WOOD[3]);
        else b.pset(x, y, DARK_WOOD[1]);
      }
    }
  }
  return b;
}

const frames = ['normal', 'active', 'panel', 'focus'].map(makeTileB);
const sheetW = MARGIN * 2 + frames.length * FRAME + (frames.length - 1) * SPACING;
const sheetH = MARGIN * 2 + FRAME;
const sheet = new P.Buf(sheetW, sheetH);
frames.forEach((f, i) => sheet.sprite(f, MARGIN + i * (FRAME + SPACING), MARGIN));

P.save(sheet, path.join(OUT, 'ui-panel.png'));
console.log(`wrote ui-panel.png (${frames.length} frames of ${FRAME}x${FRAME}, margin ${MARGIN}, spacing ${SPACING} -> ${sheetW}x${sheetH})`);
