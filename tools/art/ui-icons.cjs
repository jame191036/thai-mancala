// Draws the UI icons (16×16) and input button prompts (12×12) in Style A (Warm Gold & Beveled Keycaps, GDD §8).
//   node tools/art/ui-icons.cjs   →  public/assets/ui-icons.png (12 frames of 16×16)
//                                    public/assets/ui-prompts.png (18 frames of 12×12)
// Keep the frame order in sync with src/display/uiIcons.ts.
const os = require('node:os');
const path = require('node:path');
const P = require(process.env.CODIXEL ?? path.join(os.homedir(), '.claude/skills/codixel/core/pixel.js'));

const OUT = path.join(__dirname, '../../public/assets');

// ── Palettes matching Mak Khum (logo.cjs, palette.ts, lid.cjs) ───────────────
const GOLD = P.hueRamp(8, { hue: 41, shift: 22, sat: 0.66, satDrop: 0.2, light: [0.16, 0.82] });
const WOOD = P.hueRamp(8, { hue: 24, shift: 18, sat: 0.38, satDrop: 0.25, light: [0.09, 0.56] });
const CREAM = P.hueRamp(6, { hue: 38, shift: 16, sat: 0.34, satDrop: 0.18, light: [0.34, 0.92] });
const SLATE = P.hueRamp(7, { hue: 258, shift: 14, sat: 0.16, satDrop: 0.1, light: [0.1, 0.62] });
const RED = P.hueRamp(5, { hue: 356, shift: 16, sat: 0.62, satDrop: 0.18, light: [0.22, 0.62] });
const EDGE = [26, 16, 14]; // #1A100E

function fromGrid(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '#') m[y * w + x] = 1;
      else if (ch === '+') m[y * w + x] = 2; // secondary cream highlight
      else if (ch === '!') m[y * w + x] = 3; // red accent (mute X)
    }
  }
  return { w, h, m };
}

function addOutline(buf, color = EDGE) {
  const out = new P.Buf(buf.w, buf.h);
  const dirs = [[0, -1], [-1, 0], [1, 0], [0, 1]];
  for (let y = 0; y < buf.h; y++) {
    for (let x = 0; x < buf.w; x++) {
      if (buf.px[y * buf.w + x]) continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < buf.w && ny < buf.h && buf.px[ny * buf.w + nx]) {
          out.pset(x, y, color);
          break;
        }
      }
    }
  }
  for (let i = 0; i < buf.px.length; i++) if (buf.px[i]) out.px[i] = buf.px[i];
  return out;
}

/** Style A 16×16 icon: warm gold shaded from top-left + 1 px dark outline. */
function renderIcon(grid) {
  const { w, h, m } = fromGrid(grid);
  const b = new P.Buf(w, h);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = at(x, y);
      if (!v) continue;

      const topEmpty = at(x, y - 1) !== v;
      const leftEmpty = at(x - 1, y) !== v;
      const botEmpty = at(x, y + 1) !== v;
      const rightEmpty = at(x + 1, y) !== v;

      if (v === 3) {
        let idx = 3;
        if (topEmpty || leftEmpty) idx = 4;
        else if (botEmpty || rightEmpty) idx = 2;
        b.pset(x, y, RED[idx]);
      } else if (v === 2) {
        let idx = 4;
        if (topEmpty || leftEmpty) idx = 5;
        else if (botEmpty) idx = 3;
        b.pset(x, y, CREAM[idx]);
      } else {
        const grad = 1 - ((x / (w - 1)) * 0.35 + (y / (h - 1)) * 0.65);
        let idx = Math.round(3 + grad * 3);
        if (topEmpty && leftEmpty) idx = 7;
        else if (topEmpty || leftEmpty) idx = Math.min(7, idx + 1);
        else if (botEmpty && rightEmpty) idx = Math.max(2, idx - 2);
        else if (botEmpty) idx = Math.max(2, idx - 1);
        b.pset(x, y, GOLD[P.clamp(idx, 2, 7)]);
      }
    }
  }
  return addOutline(b, EDGE);
}

// ── 12 UI Icons (16×16): order matches UI_ICON_FRAME in src/display/uiIcons.ts ──
const ICON_GRIDS = [
  // 0: pause
  [
    '................',
    '................',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '...###....###...',
    '................',
    '................',
  ],
  // 1: play
  [
    '................',
    '................',
    '...##...........',
    '...####.........',
    '...######.......',
    '...########.....',
    '...##########...',
    '...###########..',
    '...###########..',
    '...##########...',
    '...########.....',
    '...######.......',
    '...####.........',
    '...##...........',
    '................',
    '................',
  ],
  // 2: speed
  [
    '................',
    '................',
    '..##.....##.....',
    '..###....###....',
    '..####...####...',
    '..#####..#####..',
    '..######.######.',
    '..######.######.',
    '..######.######.',
    '..#####..#####..',
    '..####...####...',
    '..###....###....',
    '..##.....##.....',
    '................',
    '................',
    '................',
  ],
  // 3: settings
  [
    '................',
    '......####......',
    '......####......',
    '..##..####..##..',
    '..############..',
    '...##########...',
    '.#####....#####.',
    '.####......####.',
    '.####......####.',
    '.#####....#####.',
    '...##########...',
    '..############..',
    '..##..####..##..',
    '......####......',
    '......####......',
    '................',
  ],
  // 4: stats
  [
    '................',
    '................',
    '...........###..',
    '...........###..',
    '...........###..',
    '......###..###..',
    '......###..###..',
    '......###..###..',
    '..###.###..###..',
    '..###.###..###..',
    '..###.###..###..',
    '..###.###..###..',
    '..###.###..###..',
    '.++++++++++++++.',
    '................',
    '................',
  ],
  // 5: credits
  [
    '................',
    '.....######.....',
    '...##########...',
    '..####....####..',
    '..###..++..###..',
    '.###...++...###.',
    '.###........###.',
    '.###..+++...###.',
    '.###...++...###.',
    '.###...++...###.',
    '.###...++...###.',
    '..###.++++.###..',
    '..####....####..',
    '...##########...',
    '.....######.....',
    '................',
  ],
  // 6: restart
  [
    '................',
    '.........##.....',
    '....########....',
    '..###########...',
    '..####...#####..',
    '.###....######..',
    '.###....#####...',
    '.###............',
    '.###............',
    '.###.......###..',
    '..###......###..',
    '..####....####..',
    '...##########...',
    '.....######.....',
    '................',
    '................',
  ],
  // 7: back
  [
    '................',
    '................',
    '......##........',
    '.....###........',
    '....####........',
    '...##########...',
    '..############..',
    '...############.',
    '....####....###.',
    '.....###....###.',
    '......##....###.',
    '...........###..',
    '.......######...',
    '.......#####....',
    '................',
    '................',
  ],
  // 8: sound_on
  [
    '................',
    '................',
    '......##........',
    '.....###...+....',
    '....####....++..',
    '.#######.+...+..',
    '.#######..+..+..',
    '.#######..+..+..',
    '.#######..+..+..',
    '.#######..+..+..',
    '.#######.+...+..',
    '....####....++..',
    '.....###...+....',
    '......##........',
    '................',
    '................',
  ],
  // 9: sound_off
  [
    '................',
    '................',
    '......##........',
    '.....###........',
    '....####........',
    '.#######.!...!..',
    '.#######.!!.!!..',
    '.#######..!!!...',
    '.#######..!!!...',
    '.#######.!!.!!..',
    '.#######.!...!..',
    '....####........',
    '.....###........',
    '......##........',
    '................',
    '................',
  ],
  // 10: tutorial
  [
    '................',
    '................',
    '....########....',
    '...##########...',
    '..####....####..',
    '..###......###..',
    '..........####..',
    '........#####...',
    '.......####.....',
    '.......###......',
    '.......###......',
    '................',
    '.......###......',
    '.......###......',
    '................',
    '................',
  ],
  // 11: gamepad
  [
    '................',
    '................',
    '................',
    '...#########....',
    '..###########...',
    '.###+####+#+##..',
    '.##+++##+#+#+#..',
    '.###+####+#+##..',
    '.#############..',
    '.####.....####..',
    '.###.......###..',
    '..##.......##...',
    '................',
    '................',
    '................',
    '................',
  ],
];

// ── 12×12 Button Prompts (Style A: positional 4-button pad + beveled keycaps) ──
function drawPadFace(activeDir) {
  const b = new P.Buf(12, 12);
  const centers = { north: [5, 2], south: [5, 8], west: [2, 5], east: [8, 5] };

  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 11; x++) {
      const d = Math.hypot(x - 5, y - 5);
      if (d <= 5.4) {
        if (d > 4.6) b.pset(x, y, EDGE);
        else if (d > 3.9) b.pset(x, y, x + y < 10 ? SLATE[3] : SLATE[1]);
        else b.pset(x, y, SLATE[0]);
      }
    }
  }

  for (const [dir, [cx, cy]] of Object.entries(centers)) {
    const active = dir === activeDir;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const corner = Math.abs(dx) === 1 && Math.abs(dy) === 1;
        if (corner && !active) continue;
        const px = cx + dx, py = cy + dy;
        if (active) {
          if (corner) b.pset(px, py, GOLD[4]);
          else if ((dx === 0 && dy === -1) || (dx === -1 && dy === 0)) b.pset(px, py, GOLD[7]);
          else if (dx === 0 && dy === 0) b.pset(px, py, GOLD[6]);
          else b.pset(px, py, GOLD[4]);
        } else {
          b.pset(px, py, dx === 0 && dy === 0 ? SLATE[5] : SLATE[3]);
        }
      }
    }
  }
  return b;
}

function drawPadDpad(mode) {
  const b = new P.Buf(12, 12);
  const inV = (x, y) => x >= 4 && x <= 7 && y >= 1 && y <= 10;
  const inH = (x, y) => y >= 4 && y <= 7 && x >= 1 && x <= 10;

  for (let y = 1; y <= 10; y++) {
    for (let x = 1; x <= 10; x++) {
      const v = inV(x, y), h = inH(x, y);
      if (!v && !h) continue;
      const inCenter = v && h;
      const litH = mode === 'lr' || mode === 'all';
      const litV = mode === 'ud' || mode === 'all';
      const lit = (h && !v && litH) || (v && !h && litV) || (inCenter && mode === 'all');

      if (lit) {
        const topLit = (y === 1 || y === 4) && !inCenter;
        const botShade = (y === 10 || y === 7) && !inCenter;
        b.pset(x, y, topLit ? GOLD[7] : botShade ? GOLD[4] : GOLD[6]);
      } else {
        b.pset(x, y, inCenter ? SLATE[2] : SLATE[4]);
      }
    }
  }
  for (let y = 5; y <= 6; y++) for (let x = 5; x <= 6; x++) b.pset(x, y, WOOD[1]);
  return addOutline(b, EDGE);
}

function drawPadStart() {
  const b = new P.Buf(12, 12);
  for (let y = 2; y <= 9; y++) {
    for (let x = 1; x <= 10; x++) {
      if ((x === 1 || x === 10) && (y === 2 || y === 9)) continue;
      b.pset(x, y, y === 2 ? GOLD[6] : y === 9 ? WOOD[1] : y === 8 ? WOOD[2] : WOOD[4]);
    }
  }
  const res = addOutline(b, EDGE);
  for (const y of [3, 5, 7]) for (let x = 3; x <= 8; x++) res.pset(x, y, GOLD[7]);
  return res;
}

function drawKeycap(glyphRows) {
  const b = new P.Buf(12, 12);
  for (let y = 1; y <= 10; y++) {
    for (let x = 1; x <= 10; x++) {
      if ((x === 1 || x === 10) && (y === 1 || y === 10)) continue;
      if (y === 1) b.pset(x, y, CREAM[5]);
      else if (y === 9) b.pset(x, y, WOOD[4]);
      else if (y === 10) b.pset(x, y, WOOD[2]);
      else if (x === 10) b.pset(x, y, CREAM[3]);
      else b.pset(x, y, CREAM[4]);
    }
  }
  const out = addOutline(b, EDGE);
  const gh = glyphRows.length;
  const gw = glyphRows[0].length;
  const ox = Math.floor((12 - gw) / 2);
  const oy = Math.floor((10 - gh) / 2);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      if (glyphRows[y][x] === '#') out.pset(ox + x, oy + y, WOOD[0]);
    }
  }
  return out;
}

function drawMouse() {
  const b = new P.Buf(12, 12);
  for (let y = 1; y <= 10; y++) {
    for (let x = 2; x <= 9; x++) {
      if ((x === 2 || x === 9) && (y === 1 || y === 10)) continue;
      if ((x === 2 || x === 9) && y === 9) {
        b.pset(x, y, CREAM[2]);
        continue;
      }
      const isLeftBtn = y <= 4 && x <= 5;
      const isRightBtn = y <= 4 && x >= 6;
      if (isLeftBtn) b.pset(x, y, y === 1 ? GOLD[7] : GOLD[5]);
      else if (isRightBtn) b.pset(x, y, CREAM[3]);
      else b.pset(x, y, y === 10 ? CREAM[2] : CREAM[4]);
    }
  }
  for (let x = 2; x <= 9; x++) b.pset(x, 5, WOOD[2]);
  for (let y = 1; y <= 5; y++) b.pset(5, y, WOOD[2]);
  return addOutline(b, EDGE);
}

function drawTouch() {
  const b = new P.Buf(12, 12);
  const grid = [
    '............',
    '..++....++..',
    '.+........+.',
    '....##......',
    '....##......',
    '....##.##...',
    '..####.###..',
    '..########..',
    '...#######..',
    '...######...',
    '....####....',
    '............',
  ];
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const ch = grid[y][x];
      if (ch === '.') continue;
      b.pset(x, y, ch === '+' ? GOLD[6] : y <= 5 ? CREAM[5] : y >= 9 ? CREAM[3] : CREAM[4]);
    }
  }
  return addOutline(b, EDGE);
}

const KEY_GLYPHS = {
  up: ['..#..', '.###.', '#.#.#', '..#..', '..#..'],
  down: ['..#..', '..#..', '#.#.#', '.###.', '..#..'],
  left: ['..#..', '.#...', '#####', '.#...', '..#..'],
  right: ['..#..', '...#.', '#####', '...#.', '..#..'],
  enter: ['.....#', '.....#', '.#...#', '######', '.#....'],
  esc: ['##.##.##', '#..#..#.', '##.##.#.', '#...#.#.', '##.##.##'],
  f: ['####', '#...', '###.', '#...', '#...'],
  p: ['###.', '#..#', '###.', '#...', '#...'],
  c: ['.###', '#...', '#...', '#...', '.###'],
};

// Order matches PROMPT_FRAME in src/display/uiIcons.ts.
const PROMPT_FRAMES = [
  drawPadFace('south'),    // 0: pad_south
  drawPadFace('east'),     // 1: pad_east
  drawPadFace('north'),    // 2: pad_north
  drawPadDpad('lr'),       // 3: pad_dpad_lr
  drawPadDpad('ud'),       // 4: pad_dpad_ud
  drawPadDpad('all'),      // 5: pad_dpad_all
  drawPadStart(),          // 6: pad_start
  drawKeycap(KEY_GLYPHS.up),    // 7: key_up
  drawKeycap(KEY_GLYPHS.down),  // 8: key_down
  drawKeycap(KEY_GLYPHS.left),  // 9: key_left
  drawKeycap(KEY_GLYPHS.right), // 10: key_right
  drawKeycap(KEY_GLYPHS.enter), // 11: key_enter
  drawKeycap(KEY_GLYPHS.esc),   // 12: key_esc
  drawKeycap(KEY_GLYPHS.f),     // 13: key_f
  drawKeycap(KEY_GLYPHS.p),     // 14: key_p
  drawKeycap(KEY_GLYPHS.c),     // 15: key_c
  drawMouse(),                  // 16: mouse_click
  drawTouch(),                  // 17: touch_tap
];

const iconFrames = ICON_GRIDS.map(renderIcon);
P.save(P.pack(iconFrames, { cols: 6 }), path.join(OUT, 'ui-icons.png'));
P.save(P.pack(PROMPT_FRAMES, { cols: 6 }), path.join(OUT, 'ui-prompts.png'));
console.log(`wrote ui-icons.png (${iconFrames.length} frames of 16x16) and ui-prompts.png (${PROMPT_FRAMES.length} frames of 12x12)`);
