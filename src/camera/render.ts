// Pixel camera rendering: low-res sampling, palette + ordered dithering,
// and a low-res overlay layer (frames, snow, date stamp, countdown) that is
// scaled up with nearest-neighbour so every overlay pixel is a chunky block.

export const OUT_W = 960;
export const OUT_H = 720;
/** Overlay layer resolution: one overlay pixel = 6 output pixels. */
export const OV_W = 160;
export const OV_H = 120;

export type FilterId = 'eight' | 'pine' | 'santa' | 'snow' | 'cocoa' | 'mono';
export type FrameId = 'none' | 'candy' | 'lights' | 'holly' | 'gift';

export const FILTERS: {id: FilterId; label: string}[] = [
  {id: 'eight', label: '8비트'},
  {id: 'pine', label: '솔잎'},
  {id: 'santa', label: '산타'},
  {id: 'snow', label: '눈밤'},
  {id: 'cocoa', label: '코코아'},
  {id: 'mono', label: '흑백'},
];

export const FRAMES: {id: FrameId; label: string}[] = [
  {id: 'none', label: '없음'},
  {id: 'candy', label: '캔디'},
  {id: 'lights', label: '전구'},
  {id: 'holly', label: '호랑'},
  {id: 'gift', label: '선물'},
];

type RGB = [number, number, number];

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Palettes ordered dark → light; mapped by luminance with Bayer dithering.
const PALETTES: Record<Exclude<FilterId, 'eight'>, RGB[]> = {
  pine: ['#0c1f17', '#1f4d3a', '#4f8a5b', '#a8d08d', '#eef7dc'].map(hex),
  santa: ['#1a0a0c', '#6e0f1d', '#d7263d', '#f2c14e', '#fff4e0'].map(hex),
  snow: ['#0b1630', '#22406f', '#4f86c6', '#a9d6f5', '#ffffff'].map(hex),
  cocoa: ['#22120a', '#5a3119', '#9b5f33', '#dca46a', '#fff0d6'].map(hex),
  mono: ['#111111', '#555555', '#9a9a9a', '#dddddd', '#ffffff'].map(hex),
};

const BAYER4 = [
  0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5,
].map(v => (v + 0.5) / 16 - 0.5);

export function applyFilter(img: ImageData, filter: FilterId) {
  const {data, width} = img;
  if (filter === 'eight') {
    // 3-3-2 style posterize with a light dither: classic 8-bit color.
    const levels = [7, 7, 3];
    for (let i = 0; i < data.length; i += 4) {
      const p = i >> 2;
      const d = BAYER4[((p / width) | 0) % 4 * 4 + (p % width) % 4];
      for (let c = 0; c < 3; c++) {
        const l = levels[c];
        const v = Math.round((data[i + c] / 255) * l + d * 0.55);
        data[i + c] = Math.max(0, Math.min(l, v)) * (255 / l);
      }
    }
    return;
  }
  const pal = PALETTES[filter];
  const n = pal.length - 1;
  for (let i = 0; i < data.length; i += 4) {
    const p = i >> 2;
    const x = p % width;
    const y = (p / width) | 0;
    const lum =
      (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    // slight contrast boost so faces read well in few colors
    const boosted = Math.min(1, Math.max(0, (lum - 0.5) * 1.15 + 0.5));
    const idx = Math.round(boosted * n + BAYER4[(y % 4) * 4 + (x % 4)]);
    const c = pal[Math.max(0, Math.min(n, idx))];
    data[i] = c[0];
    data[i + 1] = c[1];
    data[i + 2] = c[2];
  }
}

// ─── Demo scene (used when no camera is available) ──────────────────────────

export function drawDemoScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0b1630');
  g.addColorStop(1, '#2c4f7c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // moon
  ctx.fillStyle = '#fdf3c4';
  ctx.beginPath();
  ctx.arc(w * 0.82, h * 0.2, h * 0.09, 0, Math.PI * 2);
  ctx.fill();
  // ground
  ctx.fillStyle = '#e8f1fb';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 1.05, w * 0.8, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  // tree, gently swaying
  const sway = Math.sin(t / 900) * w * 0.006;
  const cx = w * 0.42;
  const base = h * 0.86;
  ctx.fillStyle = '#5a3119';
  ctx.fillRect(cx - w * 0.025, base - h * 0.06, w * 0.05, h * 0.08);
  const tiers = [
    [0.3, 0.2],
    [0.24, 0.36],
    [0.17, 0.5],
  ];
  tiers.forEach(([half, top], i) => {
    ctx.fillStyle = i % 2 ? '#2f7a4a' : '#1f5e3a';
    ctx.beginPath();
    ctx.moveTo(cx + sway * (i + 1), h * top);
    ctx.lineTo(cx - w * half * 0.6, base - h * 0.06 - i * h * 0.15);
    ctx.lineTo(cx + w * half * 0.6, base - h * 0.06 - i * h * 0.15);
    ctx.closePath();
    ctx.fill();
  });
  // ornaments that twinkle
  const balls: [number, number, string][] = [
    [-0.08, 0.66, '#d7263d'],
    [0.07, 0.7, '#f2c14e'],
    [-0.03, 0.52, '#7fc8f8'],
    [0.05, 0.44, '#d7263d'],
    [-0.1, 0.76, '#7fc8f8'],
    [0.11, 0.78, '#d7263d'],
  ];
  balls.forEach(([dx, y, c], i) => {
    ctx.fillStyle = Math.sin(t / 300 + i) > -0.6 ? c : '#fff4e0';
    ctx.beginPath();
    ctx.arc(cx + w * dx, h * y, h * 0.022, 0, Math.PI * 2);
    ctx.fill();
  });
  // star
  ctx.fillStyle = '#f2c14e';
  star(ctx, cx + sway * 3, h * 0.18, h * 0.06, t);
  // snowman
  const sx = w * 0.76;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, h * 0.8, h * 0.09, 0, Math.PI * 2);
  ctx.arc(sx, h * 0.66, h * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d7263d';
  ctx.fillRect(sx - h * 0.06, h * 0.7, h * 0.12, h * 0.02);
  ctx.fillStyle = '#111';
  ctx.fillRect(sx - h * 0.025, h * 0.64, h * 0.012, h * 0.012);
  ctx.fillRect(sx + h * 0.013, h * 0.64, h * 0.012, h * 0.012);
}

function star(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + Math.sin(t / 1200) * 0.08;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

// ─── Overlay layer (drawn at OV_W × OV_H) ───────────────────────────────────

export interface Flake {
  x: number;
  y: number;
  vy: number;
  drift: number;
  size: 1 | 2;
}

export function makeSnow(count = 70): Flake[] {
  return Array.from({length: count}, () => ({
    x: Math.random() * OV_W,
    y: Math.random() * OV_H,
    vy: 0.12 + Math.random() * 0.3,
    drift: Math.random() * Math.PI * 2,
    size: Math.random() < 0.25 ? 2 : 1,
  }));
}

export function stepSnow(flakes: Flake[], t: number) {
  for (const f of flakes) {
    f.y += f.vy;
    f.x += Math.sin(t / 700 + f.drift) * 0.15;
    if (f.y > OV_H) {
      f.y = -2;
      f.x = Math.random() * OV_W;
    }
    if (f.x < -2) f.x = OV_W;
    if (f.x > OV_W + 2) f.x = 0;
  }
}

export function drawSnow(o: CanvasRenderingContext2D, flakes: Flake[]) {
  o.fillStyle = '#ffffff';
  for (const f of flakes) {
    o.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
  }
}

const px = (o: CanvasRenderingContext2D, c: string, x: number, y: number, w = 1, h = 1) => {
  o.fillStyle = c;
  o.fillRect(x, y, w, h);
};

function drawCandy(o: CanvasRenderingContext2D) {
  const T = 5;
  for (let x = 0; x < OV_W; x++) {
    for (let y = 0; y < OV_H; y++) {
      const edge = x < T || y < T || x >= OV_W - T || y >= OV_H - T;
      if (!edge) continue;
      const stripe = Math.floor((x + y) / 3) % 2 === 0;
      px(o, stripe ? '#d7263d' : '#fbf6ea', x, y);
    }
  }
  // inner outline
  o.fillStyle = '#6e0f1d';
  o.fillRect(T, T, OV_W - T * 2, 1);
  o.fillRect(T, OV_H - T - 1, OV_W - T * 2, 1);
  o.fillRect(T, T, 1, OV_H - T * 2);
  o.fillRect(OV_W - T - 1, T, 1, OV_H - T * 2);
}

const BULBS = ['#d7263d', '#f2c14e', '#3fa34d', '#7fc8f8', '#ff8ad8'];

function drawLights(o: CanvasRenderingContext2D, t: number) {
  const phase = Math.floor(t / 450);
  const wire = (y0: number, flip: boolean) => {
    for (let x = 0; x < OV_W; x++) {
      const sag = Math.round(Math.abs(Math.sin((x / OV_W) * Math.PI * 4)) * 4);
      const y = flip ? y0 - sag : y0 + sag;
      px(o, '#0f2a1d', x, y);
      if (x % 12 === 6) {
        const i = (x / 12) | 0;
        const on = (i + phase) % 3 !== 0;
        const c = on ? BULBS[i % BULBS.length] : '#3a3a3a';
        const by = flip ? y - 4 : y + 1;
        px(o, '#5d6b63', x - 1, flip ? y - 1 : y + 1, 3, 1);
        px(o, c, x - 1, by + (flip ? 0 : 1), 3, 3);
        px(o, c, x, by + (flip ? -1 : 4), 1, 1);
        if (on) px(o, '#ffffff', x - 1, by + (flip ? 0 : 1), 1, 1);
      }
    }
  };
  wire(1, false);
  wire(OV_H - 2, true);
}

const LEAF = [
  '..GG....',
  '.GGGG...',
  'GGgGGG..',
  '.GGGgGG.',
  '..GGGGGG',
  '...GGgG.',
  '....GG..',
];

function sprite(
  o: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  colors: Record<string, string>,
  mirrorX = false,
  mirrorY = false,
) {
  const h = rows.length;
  rows.forEach((row, ry) => {
    const w = row.length;
    for (let rx = 0; rx < w; rx++) {
      const ch = row[rx];
      if (ch === '.') continue;
      const dx = mirrorX ? w - 1 - rx : rx;
      const dy = mirrorY ? h - 1 - ry : ry;
      px(o, colors[ch], x + dx, y + dy);
    }
  });
}

function hollyCluster(o: CanvasRenderingContext2D, x: number, y: number, mx: boolean, my: boolean) {
  const colors = {G: '#2f7a4a', g: '#1b4d2e'};
  sprite(o, LEAF, x, y, colors, mx, my);
  sprite(o, LEAF.map(r => r.split('').reverse().join('')), x + (mx ? -7 : 7), y + (my ? -2 : 2), colors, !mx, my);
  const bx = x + (mx ? 1 : 6);
  const by = y + (my ? 0 : 4);
  px(o, '#d7263d', bx, by, 2, 2);
  px(o, '#d7263d', bx + 2, by + 1, 2, 2);
  px(o, '#ff8a8a', bx, by, 1, 1);
}

function drawHolly(o: CanvasRenderingContext2D) {
  hollyCluster(o, 2, 2, false, false);
  hollyCluster(o, OV_W - 10, 2, true, false);
  // snowy ground strip
  for (let x = 0; x < OV_W; x++) {
    const hgt = 4 + Math.round(Math.sin(x / 9) * 1.5 + Math.sin(x / 3.7));
    px(o, '#fbf6ea', x, OV_H - hgt, 1, hgt);
    px(o, '#c9e2f5', x, OV_H - 1, 1, 1);
  }
}

function drawGift(o: CanvasRenderingContext2D) {
  const T = 4;
  o.fillStyle = '#d7263d';
  o.fillRect(0, 0, OV_W, T);
  o.fillRect(0, OV_H - T, OV_W, T);
  o.fillRect(0, 0, T, OV_H);
  o.fillRect(OV_W - T, 0, T, OV_H);
  // ribbon running through the border
  o.fillStyle = '#f2c14e';
  o.fillRect(OV_W / 2 - 3, 0, 6, T);
  o.fillRect(OV_W / 2 - 3, OV_H - T, 6, T);
  o.fillRect(0, OV_H / 2 - 3, T, 6);
  o.fillRect(OV_W - T, OV_H / 2 - 3, T, 6);
  // polka dots
  o.fillStyle = '#fbf6ea';
  for (let x = 6; x < OV_W - 4; x += 10) {
    if (Math.abs(x - OV_W / 2) < 8) continue;
    o.fillRect(x, 1, 2, 2);
    o.fillRect(x + 5, OV_H - 3, 2, 2);
  }
  // bow on top
  const BOW = [
    'YY.....YY',
    'YYY...YYY',
    'YyYY.YYyY',
    '.YYYYYYY.',
    'YyYY.YYyY',
    'YYY...YYY',
  ];
  sprite(o, BOW, OV_W / 2 - 4, 0, {Y: '#f2c14e', y: '#b8862b'});
}

export function drawFrame(o: CanvasRenderingContext2D, frame: FrameId, t: number) {
  switch (frame) {
    case 'candy':
      return drawCandy(o);
    case 'lights':
      return drawLights(o, t);
    case 'holly':
      return drawHolly(o);
    case 'gift':
      return drawGift(o);
    default:
  }
}

/** Pixel text with a 1px hard shadow, drawn at overlay resolution. */
export function pixelText(
  o: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {size?: number; color?: string; shadow?: string; align?: CanvasTextAlign; font?: string} = {},
) {
  const {size = 8, color = '#fbf6ea', shadow = '#0c1f17', align = 'left', font = 'Galmuri7'} = opts;
  o.font = `${size}px ${font}, monospace`;
  o.textAlign = align;
  o.textBaseline = 'top';
  o.fillStyle = shadow;
  o.fillText(text, x + 1, y + 1);
  o.fillStyle = color;
  o.fillText(text, x, y);
}

export function stampText(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `'${String(d.getFullYear()).slice(2)} ${p(d.getMonth() + 1)} ${p(d.getDate())}`;
}

/**
 * Snap anti-aliased text pixels on the overlay to fully on/off so bitmap
 * fonts stay crisp when scaled up.
 */
export function hardenAlpha(o: CanvasRenderingContext2D) {
  const img = o.getImageData(0, 0, OV_W, OV_H);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 110 ? 255 : 0;
  o.putImageData(img, 0, 0);
}
