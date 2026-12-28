// Synthesizes all Mak Khum Thai music tracks & SFX (GDD §9) and encodes MP3 + OGG pairs via ffmpeg-static.
//   node tools/audio/synth.cjs   →  public/assets/audio/*.mp3, *.ogg (20 clips × 2 formats = 40 files)
// Instruments: Khim (Karplus-Strong dual-string), Khlui (bamboo flute), Ranat Ek (hardwood xylophone),
// Ching (bronze cymbals), Khong (Thai gong), wooden bowl strikes, marble clinks, lid thud.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ffmpegPath = (() => {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  try {
    return require('ffmpeg-static');
  } catch {
    return 'ffmpeg';
  }
})();

if (!ffmpegPath) throw new Error('ffmpeg binary not found (install ffmpeg or run with ffmpeg-static)');

const OUT_DIR = path.join(__dirname, '../../public/assets/audio');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'makkhum-audio-'));
fs.mkdirSync(OUT_DIR, { recursive: true });

const SR = 44100;
const TAU = Math.PI * 2;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NOTE_SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function hz(name) {
  const m = /^([A-G]#?)(\d)$/.exec(name);
  if (!m) throw new Error(`bad note: ${name}`);
  const midi = (Number(m[2]) + 1) * 12 + NOTE_SEMI[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class Mix {
  constructor(seconds) {
    this.len = Math.ceil(seconds * SR);
    this.L = new Float64Array(this.len);
    this.R = new Float64Array(this.len);
  }
  addMono(startSec, samples, gain = 1, pan = 0) {
    const start = Math.floor(startSec * SR);
    const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    const end = Math.min(this.len, start + samples.length);
    for (let i = Math.max(0, start); i < end; i++) {
      const v = samples[i - start];
      this.L[i] += v * gl;
      this.R[i] += v * gr;
    }
  }
  addReverb(wet = 0.22) {
    const delaysL = [1557, 1617, 1491, 1422];
    const delaysR = [1580, 1640, 1514, 1445];
    const g = 0.68;
    const damp = 0.35;
    const process = (src, delays) => {
      const out = new Float64Array(this.len);
      for (const d of delays) {
        const buf = new Float64Array(d);
        let idx = 0, lp = 0;
        for (let i = 0; i < this.len; i++) {
          const y = buf[idx];
          lp = y * (1 - damp) + lp * damp;
          buf[idx] = src[i] + lp * g;
          out[i] += y * 0.25;
          if (++idx >= d) idx = 0;
        }
      }
      return out;
    };
    const rL = process(this.L, delaysL);
    const rR = process(this.R, delaysR);
    for (let i = 0; i < this.len; i++) {
      this.L[i] += rL[i] * wet;
      this.R[i] += rR[i] * wet;
    }
  }
  wrapLoop(loopSec) {
    const loopLen = Math.floor(loopSec * SR);
    const out = new Mix(loopSec);
    out.len = loopLen;
    out.L = new Float64Array(loopLen);
    out.R = new Float64Array(loopLen);
    for (let i = 0; i < this.len; i++) {
      const j = i % loopLen;
      out.L[j] += this.L[i];
      out.R[j] += this.R[i];
    }
    return out;
  }
  normalize(targetPeak = 0.85) {
    let peak = 0;
    for (let i = 0; i < this.len; i++) {
      const a = Math.max(Math.abs(this.L[i]), Math.abs(this.R[i]));
      if (a > peak) peak = a;
    }
    if (peak < 1e-6) return;
    const scale = targetPeak / peak;
    for (let i = 0; i < this.len; i++) {
      this.L[i] = Math.tanh(this.L[i] * scale * 1.05) / Math.tanh(1.05);
      this.R[i] = Math.tanh(this.R[i] * scale * 1.05) / Math.tanh(1.05);
    }
  }
  exportPair(name, music = false) {
    const wavPath = path.join(TMP_DIR, `${name}.wav`);
    const bytesPerSample = 2;
    const dataBytes = this.len * 2 * bytesPerSample;
    const buf = Buffer.alloc(44 + dataBytes);
    buf.write('RIFF', 0);
    buf.writeUInt32LE(36 + dataBytes, 4);
    buf.write('WAVE', 8);
    buf.write('fmt ', 12);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(2, 22);
    buf.writeUInt32LE(SR, 24);
    buf.writeUInt32LE(SR * 4, 28);
    buf.writeUInt16LE(4, 32);
    buf.writeUInt16LE(16, 34);
    buf.write('data', 36);
    buf.writeUInt32LE(dataBytes, 40);
    let p = 44;
    for (let i = 0; i < this.len; i++) {
      const l = Math.max(-1, Math.min(1, this.L[i]));
      const r = Math.max(-1, Math.min(1, this.R[i]));
      buf.writeInt16LE(Math.round(l * 32767), p);
      buf.writeInt16LE(Math.round(r * 32767), p + 2);
      p += 4;
    }
    fs.writeFileSync(wavPath, buf);

    const mp3 = path.join(OUT_DIR, `${name}.mp3`);
    const ogg = path.join(OUT_DIR, `${name}.ogg`);
    const br = music ? '112k' : '96k';
    const q = music ? '3' : '3';
    execFileSync(ffmpegPath, ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libmp3lame', '-b:a', br, mp3]);
    execFileSync(ffmpegPath, ['-y', '-loglevel', 'error', '-i', wavPath, '-c:a', 'libvorbis', '-q:a', q, ogg]);
  }
}

function synthKhim(freq, dur = 1.6, vel = 0.8, seed = 1) {
  const rng = makeRng(seed);
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  const course = (f, detune) => {
    const fActual = f * detune;
    const N = Math.max(8, Math.round(SR / fActual));
    const line = new Float64Array(N);
    let lp = 0;
    for (let i = 0; i < N; i++) {
      const n = (rng() * 2 - 1) * 0.6 + Math.sin((TAU * i) / N) * 0.45;
      lp = lp * 0.55 + n * 0.45;
      line[i] = lp;
    }
    const decay = Math.pow(0.9968, 440 / fActual);
    let idx = 0;
    let prev = line[N - 1];
    for (let i = 0; i < len; i++) {
      const cur = line[idx];
      const next = 0.5 * (cur + prev) * decay;
      line[idx] = next;
      prev = cur;
      const env = Math.min(1, i / (0.002 * SR)) * Math.exp(-i / (dur * 0.58 * SR));
      out[i] += cur * env * 0.52 * vel;
      if (++idx >= N) idx = 0;
    }
  };
  course(freq, 0.9991);
  course(freq, 1.0009);
  for (let i = 0; i < Math.min(len, 180); i++) {
    const t = i / SR;
    out[i] += Math.sin(TAU * freq * 3.1 * t) * Math.exp(-t * 280) * 0.14 * vel;
  }
  return out;
}

function synthKhlui(freq, dur = 1.0, vel = 0.7, scoop = false, seed = 7) {
  const rng = makeRng(seed);
  const len = Math.floor((dur + 0.18) * SR);
  const out = new Float64Array(len);
  let phase = 0;
  let breathLp = 0;
  const att = 0.065;
  const rel = 0.14;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let env = 1;
    if (t < att) env = Math.sin((t / att) * (Math.PI / 2));
    else if (t > dur) env = Math.max(0, 1 - (t - dur) / rel);
    env = env * env;

    const vibDepth = Math.min(1, Math.max(0, (t - 0.14) / 0.25)) * 0.0075;
    const vib = Math.sin(TAU * 4.7 * t) * vibDepth;
    const gliss = scoop ? -0.022 * Math.exp(-t * 28) : 0;
    const f = freq * (1 + vib + gliss);
    phase += (TAU * f) / SR;

    const tone = Math.sin(phase) * 0.78 + Math.sin(phase * 2) * 0.17 + Math.sin(phase * 3) * 0.045;
    const white = rng() * 2 - 1;
    breathLp = breathLp * 0.82 + white * 0.18;
    const breath = breathLp * (0.045 + 0.06 * Math.exp(-t * 14));
    out[i] = (tone + breath) * env * vel * 0.72;
  }
  return out;
}

function synthRanat(freq, dur = 0.45, vel = 0.85, seed = 3) {
  const rng = makeRng(seed);
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  const modes = [
    [1.0, 1.0, 9.5],
    [2.756, 0.26, 26.0],
    [5.404, 0.09, 55.0],
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.0018);
    let v = 0;
    for (const [ratio, amp, dec] of modes) v += Math.sin(TAU * freq * ratio * t) * amp * Math.exp(-t * dec);
    const tap = (rng() * 2 - 1) * Math.exp(-t * 620) * 0.18;
    out[i] = (v + tap) * att * vel * 0.78;
  }
  return out;
}

function synthChing(open = true, vel = 0.55) {
  const dur = open ? 1.25 : 0.085;
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  const modes = [
    [2920, 0.48, open ? 2.4 : 42],
    [4130, 0.36, open ? 3.1 : 50],
    [5490, 0.28, open ? 4.2 : 60],
    [7360, 0.22, open ? 5.6 : 75],
    [9280, 0.14, open ? 7.4 : 90],
    [11420, 0.08, open ? 9.5 : 110],
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.0012);
    const shimmer = 0.88 + 0.12 * Math.sin(TAU * 6.8 * t);
    let v = 0;
    for (const [f, a, d] of modes) v += Math.sin(TAU * f * t) * a * Math.exp(-t * d);
    out[i] = v * att * shimmer * vel * 0.7;
  }
  return out;
}

function synthKhong(freq = 146.83, dur = 2.8, vel = 0.85) {
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  const modes = [
    [0.5, 0.28, 0.9],
    [1.0, 0.85, 1.15],
    [1.504, 0.42, 1.7],
    [2.006, 0.34, 2.2],
    [2.495, 0.2, 3.1],
    [3.015, 0.14, 4.2],
    [3.98, 0.08, 6.0],
  ];
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = 1 - Math.exp(-t * 55);
    const swell = 0.92 + 0.08 * Math.sin(TAU * 2.4 * t);
    let v = 0;
    for (const [r, a, d] of modes) v += Math.sin(TAU * freq * r * t) * a * Math.exp(-t * d);
    out[i] = v * att * swell * vel * 0.65;
  }
  return out;
}

function synthWoodDrop(baseFreq, dur = 0.095, vel = 0.85, hollow = false, seed = 11) {
  const rng = makeRng(seed);
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  const d1 = hollow ? 17 : 34;
  const d2 = hollow ? 28 : 54;
  const clickF = hollow ? 2900 : 3850;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const att = Math.min(1, t / 0.0012);
    const f = baseFreq * (1 + 0.06 * Math.exp(-t * 180));
    const body =
      Math.sin(TAU * f * t) * 0.8 +
      Math.sin(TAU * f * 1.92 * t) * (hollow ? 0.34 : 0.24) * Math.exp(-t * d2) +
      Math.sin(TAU * f * 3.18 * t) * 0.1 * Math.exp(-t * 95);
    const wood = body * Math.exp(-t * d1);
    const glass = Math.sin(TAU * clickF * t) * Math.exp(-t * 360) * 0.22;
    const noise = (rng() * 2 - 1) * Math.exp(-t * 480) * 0.14;
    out[i] = (wood + glass + noise) * att * vel * 0.82;
  }
  return out;
}

function synthMarbleClink(freq = 3600, vel = 0.55) {
  const dur = 0.045;
  const len = Math.floor(dur * SR);
  const out = new Float64Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const v = Math.sin(TAU * freq * t) * Math.exp(-t * 140) * 0.65 + Math.sin(TAU * freq * 1.63 * t) * Math.exp(-t * 210) * 0.35;
    out[i] = v * Math.min(1, t / 0.0006) * vel;
  }
  return out;
}

function buildBgmMenu() {
  const beat = 60 / 85;
  const loopBeats = 32;
  const loopSec = loopBeats * beat;
  const mix = new Mix(loopSec + 2.8);

  const melody = [
    [0, 'A4', 1.5, true], [1.5, 'B4', 0.5, false], [2, 'D5', 1.0, true], [3, 'B4', 1.0, false],
    [4, 'A4', 1.0, false], [5, 'F#4', 1.0, false], [6, 'E4', 1.5, true], [7.5, 'D4', 0.5, false],
    [8, 'E4', 1.0, true], [9, 'F#4', 1.0, false], [10, 'A4', 1.5, true], [11.5, 'B4', 0.5, false],
    [12, 'A4', 2.0, false], [14, 'F#4', 1.5, false],
    [16, 'D5', 1.5, true], [17.5, 'E5', 0.5, false], [18, 'F#5', 1.0, true], [19, 'E5', 1.0, false],
    [20, 'D5', 1.0, false], [21, 'B4', 1.0, false], [22, 'A4', 2.0, true],
    [24, 'B4', 1.0, false], [25, 'A4', 0.5, false], [25.5, 'F#4', 0.5, false], [26, 'E4', 1.0, true], [27, 'F#4', 1.0, false],
    [28, 'D4', 2.5, true], [31, 'E4', 0.9, false],
  ];
  melody.forEach(([b, n, d, sc], i) => {
    mix.addMono(b * beat, synthKhlui(hz(n), d * beat * 0.94, 0.58, sc, 100 + i), 0.72, -0.14);
  });

  const khimPattern = [
    ['D3', 'A3', 'D4', 'F#4', 'A4', 'F#4', 'D4', 'A3'],
    ['D3', 'A3', 'E4', 'F#4', 'A4', 'E4', 'D4', 'A3'],
    ['E3', 'B3', 'E4', 'F#4', 'A4', 'F#4', 'E4', 'B3'],
    ['A3', 'D4', 'F#4', 'A4', 'D5', 'A4', 'F#4', 'D4'],
    ['B3', 'D4', 'F#4', 'B4', 'D5', 'B4', 'F#4', 'D4'],
    ['A3', 'E4', 'A4', 'B4', 'D5', 'B4', 'A4', 'E4'],
    ['E3', 'B3', 'E4', 'A4', 'F#4', 'E4', 'D4', 'A3'],
    ['D3', 'A3', 'D4', 'F#4', 'A4', 'F#4', 'D4', 'A3'],
  ];
  khimPattern.forEach((bar, bi) => {
    bar.forEach((n, si) => {
      const t = (bi * 4 + si * 0.5) * beat;
      const vel = si === 0 ? 0.54 : si === 4 ? 0.48 : 0.34;
      mix.addMono(t, synthKhim(hz(n), 1.35, vel, 300 + bi * 16 + si), 0.55, si % 2 === 0 ? 0.18 : 0.08);
    });
  });

  for (let b = 0; b < loopBeats; b += 2) {
    const open = b % 4 === 0;
    mix.addMono(b * beat, synthChing(open, open ? 0.16 : 0.13), 0.55, 0.25);
  }

  mix.addReverb(0.28);
  const looped = mix.wrapLoop(loopSec);
  looped.normalize(0.82);
  looped.exportPair('bgm_menu', true);
}

function buildBgmGame() {
  const beat = 60 / 72;
  const loopBeats = 32;
  const loopSec = loopBeats * beat;
  const mix = new Mix(loopSec + 3.0);
  const rng = makeRng(777);

  const breeze = new Float64Array(mix.len);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < mix.len; i++) {
    const w = rng() * 2 - 1;
    b0 = 0.992 * b0 + w * 0.03;
    b1 = 0.98 * b1 + b0 * 0.08;
    b2 = 0.96 * b2 + b1 * 0.12;
    const t = i / SR;
    const swell = 0.55 + 0.45 * Math.sin(TAU * (t / loopSec) * 2);
    breeze[i] = b2 * swell * 0.16;
  }
  mix.addMono(0, breeze, 0.35, 0);

  const addBird = (startSec, f0, f1, pan) => {
    const dur = 0.24;
    const len = Math.floor(dur * SR);
    const s = new Float64Array(len);
    let ph = 0;
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const f = f0 + (f1 - f0) * Math.sin(u * Math.PI);
      ph += (TAU * f) / SR;
      s[i] = Math.sin(ph) * Math.sin(u * Math.PI) ** 2 * 0.09;
    }
    mix.addMono(startSec, s, 0.5, pan);
  };
  addBird(3.4, 2150, 2680, -0.55);
  addBird(3.75, 2220, 2520, -0.52);
  addBird(15.8, 2400, 1980, 0.55);
  addBird(23.1, 2050, 2550, -0.4);

  const sparseKhim = [
    [0, 'D4', 0.46], [1.5, 'A4', 0.38], [3, 'F#4', 0.34],
    [6, 'E4', 0.36], [7, 'D4', 0.32],
    [8, 'B3', 0.42], [9.5, 'F#4', 0.36], [11, 'A4', 0.4],
    [13.5, 'D5', 0.36], [14.5, 'B4', 0.3],
    [16, 'A3', 0.44], [17.5, 'E4', 0.36], [19, 'A4', 0.38],
    [22, 'F#4', 0.36], [23, 'E4', 0.3],
    [24, 'D3', 0.46], [25.5, 'A3', 0.36], [27, 'D4', 0.38], [28.5, 'F#4', 0.32],
  ];
  sparseKhim.forEach(([b, n, vel], i) => {
    mix.addMono(b * beat, synthKhim(hz(n), 2.2, vel, 900 + i), 0.72, i % 2 === 0 ? -0.22 : 0.22);
  });

  mix.addMono(10 * beat, synthKhlui(hz('A4'), 1.8 * beat, 0.26, true, 950), 0.55, -0.25);
  mix.addMono(12 * beat, synthKhlui(hz('F#4'), 1.6 * beat, 0.22, false, 951), 0.55, -0.25);
  mix.addMono(26 * beat, synthKhlui(hz('E4'), 1.6 * beat, 0.24, true, 952), 0.55, 0.25);
  mix.addMono(28 * beat, synthKhlui(hz('D4'), 2.2 * beat, 0.22, false, 953), 0.55, 0.25);

  mix.addReverb(0.36);
  const looped = mix.wrapLoop(loopSec);
  looped.normalize(0.75);
  looped.exportPair('bgm_game', true);
}

function buildJingleRoundEnd() {
  const mix = new Mix(3.4);
  mix.addMono(0.02, synthKhong(hz('D3'), 2.8, 0.85), 0.9, 0);
  [[0.55, 'A4'], [0.78, 'F#4'], [1.02, 'E4'], [1.28, 'D4']].forEach(([t, n], i) => {
    mix.addMono(t, synthKhim(hz(n), 1.6, i === 3 ? 0.72 : 0.54, 410 + i), 0.72, (i - 1.5) * 0.12);
  });
  mix.addMono(1.28, synthChing(true, 0.35), 0.6, 0.2);
  mix.addReverb(0.28);
  mix.normalize(0.86);
  mix.exportPair('jingle_round_end', true);
}

function buildJingleWin() {
  const step = 60 / 120 / 2;
  const mix = new Mix(4.0);
  const notes = [
    [0, 'D4', 0.72], [0.5, 'E4', 0.74], [1.0, 'F#4', 0.78], [1.5, 'A4', 0.82],
    [2.0, 'B4', 0.85], [2.5, 'A4', 0.78], [3.0, 'B4', 0.86], [3.5, 'D5', 0.92],
    [4.2, 'D5', 0.8], [4.55, 'E5', 0.84], [4.9, 'F#5', 0.88], [5.25, 'E5', 0.82],
    [5.6, 'F#5', 0.9], [6.0, 'A5', 0.96], [6.4, 'F#5', 0.82], [6.8, 'D5', 0.95],
  ];
  notes.forEach(([st, n, v], i) => {
    mix.addMono(0.05 + st * step, synthRanat(hz(n), 0.55, v, 500 + i), 0.82, ((i % 3) - 1) * 0.14);
  });
  const fin = 0.05 + 6.8 * step;
  mix.addMono(fin, synthKhong(hz('D3'), 2.1, 0.78), 0.75, 0);
  mix.addMono(fin, synthChing(true, 0.45), 0.65, 0.22);
  ['D4', 'A4', 'F#5'].forEach((n, i) => mix.addMono(fin + i * 0.03, synthKhim(hz(n), 1.9, 0.62, 550 + i), 0.6, (i - 1) * 0.2));
  mix.addReverb(0.26);
  mix.normalize(0.88);
  mix.exportPair('jingle_win', true);
}

function buildJingleLose() {
  const beat = 60 / 70;
  const mix = new Mix(4.4);
  [[0.0, 'A4', 0.9, true], [0.95, 'F#4', 0.9, false], [1.9, 'E4', 1.0, true], [2.95, 'D4', 1.6, false]].forEach(([b, n, d, sc], i) => {
    mix.addMono(0.08 + b * beat, synthKhlui(hz(n), d * beat, 0.68, sc, 600 + i), 0.84, -0.08);
  });
  mix.addMono(0.08, synthKhim(hz('B3'), 2.2, 0.46, 610), 0.55, 0.15);
  mix.addMono(0.08 + 1.9 * beat, synthKhim(hz('A3'), 2.2, 0.44, 611), 0.55, 0.15);
  mix.addMono(0.08 + 2.95 * beat, synthKhim(hz('D3'), 2.5, 0.52, 612), 0.58, 0.12);
  mix.addMono(0.08 + 2.95 * beat + 0.04, synthKhim(hz('A3'), 2.3, 0.4, 613), 0.52, -0.15);
  mix.addReverb(0.32);
  mix.normalize(0.82);
  mix.exportPair('jingle_lose', true);
}

function saveSfx(name, fn) {
  const mix = fn();
  mix.normalize(0.86);
  mix.exportPair(name, false);
}

function buildAllSfx() {
  [760, 825, 715, 870].forEach((f, i) => {
    saveSfx(`sfx_drop_${i + 1}`, () => {
      const m = new Mix(0.11);
      m.addMono(0.002, synthWoodDrop(f, 0.095, 0.9, false, 10 + i), 1, 0);
      return m;
    });
  });

  saveSfx('sfx_drop_store', () => {
    const m = new Mix(0.18);
    m.addMono(0.002, synthWoodDrop(430, 0.16, 0.95, true, 20), 1, 0);
    m.addReverb(0.12);
    return m;
  });

  saveSfx('sfx_pickup', () => {
    const m = new Mix(0.17);
    const clinks = [
      [0.004, 3100, 0.65, -0.18],
      [0.024, 3850, 0.8, 0.12],
      [0.048, 3420, 0.72, -0.06],
      [0.072, 4380, 0.68, 0.2],
      [0.098, 3650, 0.52, 0.0],
    ];
    for (const [t, f, v, p] of clinks) m.addMono(t, synthMarbleClink(f, v), 0.9, p);
    m.addMono(0.005, synthWoodDrop(520, 0.07, 0.35, false, 25), 0.6, 0);
    return m;
  });

  saveSfx('sfx_capture', () => {
    const m = new Mix(1.25);
    m.addMono(0.005, synthChing(true, 0.85), 0.95, 0);
    [0.09, 0.145, 0.195, 0.24, 0.29, 0.345, 0.41].forEach((t, i) => {
      m.addMono(t, synthWoodDrop(420 + (i % 3) * 35, 0.11, 0.62 - i * 0.04, true, 30 + i), 0.78, (i - 3) * 0.08);
      m.addMono(t + 0.01, synthMarbleClink(3200 + i * 240, 0.42), 0.55, (3 - i) * 0.08);
    });
    m.addReverb(0.22);
    return m;
  });

  saveSfx('sfx_extra_turn', () => {
    const m = new Mix(0.75);
    m.addMono(0.005, synthRanat(hz('A4'), 0.32, 0.82, 40), 0.9, -0.14);
    m.addMono(0.095, synthRanat(hz('B4'), 0.32, 0.86, 41), 0.9, 0.0);
    m.addMono(0.185, synthRanat(hz('D5'), 0.48, 0.95, 42), 0.95, 0.14);
    m.addReverb(0.2);
    return m;
  });

  saveSfx('sfx_pass', () => {
    const m = new Mix(0.38);
    m.addMono(0.005, synthRanat(hz('E4'), 0.18, 0.55, 50), 0.85, -0.1);
    m.addMono(0.11, synthRanat(hz('D4'), 0.24, 0.5, 51), 0.85, 0.1);
    m.addReverb(0.14);
    return m;
  });

  saveSfx('sfx_dead_pit', () => {
    const rng = makeRng(60);
    const m = new Mix(0.32);
    const len = Math.floor(0.28 * SR);
    const thud = new Float64Array(len);
    let ph = 0, lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const f = 92 + 78 * Math.exp(-t * 36);
      ph += (TAU * f) / SR;
      const body = Math.sin(ph) * Math.exp(-t * 18) * 0.85;
      const n = rng() * 2 - 1;
      lp = lp * 0.72 + n * 0.28;
      const dust = lp * Math.sin(Math.min(1, t / 0.04) * Math.PI * 0.5) * Math.exp(-t * 14) * 0.42;
      thud[i] = (body + dust) * Math.min(1, t / 0.003);
    }
    m.addMono(0.005, thud, 1, 0);
    m.addMono(0.005, synthWoodDrop(310, 0.09, 0.55, true, 61), 0.7, 0);
    return m;
  });

  saveSfx('sfx_round_end', () => {
    const m = new Mix(2.4);
    m.addMono(0.005, synthKhong(hz('D3'), 2.3, 0.9), 1, 0);
    m.addReverb(0.24);
    return m;
  });

  saveSfx('sfx_select', () => {
    const m = new Mix(0.06);
    m.addMono(0.002, synthWoodDrop(1180, 0.045, 0.65, false, 70), 0.9, 0);
    return m;
  });

  saveSfx('sfx_invalid', () => {
    const m = new Mix(0.14);
    m.addMono(0.003, synthWoodDrop(235, 0.065, 0.75, false, 80), 0.9, 0);
    m.addMono(0.055, synthWoodDrop(195, 0.065, 0.6, false, 81), 0.8, 0);
    return m;
  });

  saveSfx('sfx_ui_click', () => {
    const m = new Mix(0.065);
    m.addMono(0.002, synthWoodDrop(1020, 0.05, 0.78, false, 90), 0.95, 0);
    return m;
  });

  saveSfx('sfx_ui_back', () => {
    const m = new Mix(0.095);
    m.addMono(0.002, synthWoodDrop(640, 0.05, 0.65, false, 95), 0.85, 0);
    m.addMono(0.032, synthWoodDrop(490, 0.055, 0.55, false, 96), 0.85, 0);
    return m;
  });
}

try {
  buildBgmMenu();
  buildBgmGame();
  buildJingleRoundEnd();
  buildJingleWin();
  buildJingleLose();
  buildAllSfx();
} finally {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

const files = fs.readdirSync(OUT_DIR);
const totalKb = files.reduce((s, f) => s + fs.statSync(path.join(OUT_DIR, f)).size, 0) / 1024;
console.log(`wrote ${files.length} audio files to public/assets/audio/ (${totalKb.toFixed(1)} KB total)`);
