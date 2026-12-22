// Collage composition: three chosen shots on a pixel-art Christmas card.
// Every decorative shape is drawn on an 8 px grid so it stays crisp.

export type LayoutId = 'strip' | 'row' | 'hero' | 'grid';
export type DecoId = 'pine' | 'candy' | 'night' | 'gift';

export const LAYOUTS: {id: LayoutId; label: string; description: string}[] = [
  {id: 'strip', label: '세로 3컷', description: '포토부스 필름처럼 위에서 아래로'},
  {id: 'row', label: '가로 3컷', description: '파노라마처럼 나란히'},
  {id: 'hero', label: '1 + 2', description: '베스트 컷 하나를 크게'},
  {id: 'grid', label: '트리 4칸', description: '세 장과 픽셀 트리 한 칸'},
];

export const DECOS: {id: DecoId; label: string}[] = [
  {id: 'pine', label: '솔잎'},
  {id: 'candy', label: '캔디'},
  {id: 'night', label: '밤하늘'},
  {id: 'gift', label: '선물'},
];

const U = 8; // one decorative pixel
const P = 48; // outer padding
const G = 24; // gap between photos
const CAPTION = 168;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Plan {
  w: number;
  h: number;
  cells: Rect[];
  art?: Rect;
  caption: Rect;
}

function plan(layout: LayoutId): Plan {
  switch (layout) {
    case 'strip': {
      const cw = 528;
      const ch = 396;
      const w = P * 2 + cw;
      const cells = [0, 1, 2].map(i => ({x: P, y: P + i * (ch + G), w: cw, h: ch}));
      const top = P + ch * 3 + G * 2;
      return {w, h: top + CAPTION, cells, caption: {x: 0, y: top, w, h: CAPTION}};
    }
    case 'row': {
      const cw = 432;
      const ch = 324;
      const w = P * 2 + cw * 3 + G * 2;
      const cells = [0, 1, 2].map(i => ({x: P + i * (cw + G), y: P, w: cw, h: ch}));
      const top = P + ch;
      return {w, h: top + CAPTION, cells, caption: {x: 0, y: top, w, h: CAPTION}};
    }
    case 'hero': {
      const bw = 912;
      const bh = 684;
      const sw = (bw - G) / 2;
      const sh = 332;
      const w = P * 2 + bw;
      const cells = [
        {x: P, y: P, w: bw, h: bh},
        {x: P, y: P + bh + G, w: sw, h: sh},
        {x: P + sw + G, y: P + bh + G, w: sw, h: sh},
      ];
      const top = P + bh + G + sh;
      return {w, h: top + CAPTION, cells, caption: {x: 0, y: top, w, h: CAPTION}};
    }
    case 'grid': {
      const cw = 456;
      const ch = 342;
      const w = P * 2 + cw * 2 + G;
      const at = (c: number, r: number) => ({x: P + c * (cw + G), y: P + r * (ch + G), w: cw, h: ch});
      const top = P + ch * 2 + G;
      return {
        w,
        h: top + CAPTION,
        cells: [at(0, 0), at(1, 0), at(0, 1)],
        art: at(1, 1),
        caption: {x: 0, y: top, w, h: CAPTION},
      };
    }
  }
}

// ─── helpers ────────────────────────────────────────────────────────────────

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function block(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w = U, h = U) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function sprite(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  colors: Record<string, string>,
  scale = U,
) {
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      const c = colors[row[rx]];
      if (c) block(ctx, c, x + rx * scale, y + ry * scale, scale, scale);
    }
  });
}

/** Bitmap-font text rendered small and scaled up with hard edges. */
function chunkyText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  opts: {font: string; size: number; scale: number; color: string; shadow: string},
) {
  const tmp = document.createElement('canvas');
  const t = tmp.getContext('2d', {willReadFrequently: true})!;
  t.font = `${opts.size}px ${opts.font}, monospace`;
  const w = Math.ceil(t.measureText(text).width) + 2;
  const h = Math.ceil(opts.size * 1.3) + 2;
  tmp.width = w;
  tmp.height = h;
  t.font = `${opts.size}px ${opts.font}, monospace`;
  t.textBaseline = 'top';
  t.fillStyle = opts.shadow;
  t.fillText(text, 1, 1);
  t.fillStyle = opts.color;
  t.fillText(text, 0, 0);
  const img = t.getImageData(0, 0, w, h);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = img.data[i] > 110 ? 255 : 0;
  t.putImageData(img, 0, 0);
  const dw = w * opts.scale;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, Math.round(cx - dw / 2), y, dw, h * opts.scale);
}

function drawPhoto(ctx: CanvasRenderingContext2D, img: CanvasImageSource & {width: number; height: number}, r: Rect, edge: string, shadow: string) {
  block(ctx, shadow, r.x - U + U, r.y - U + U, r.w + U * 2, r.h + U * 2);
  block(ctx, edge, r.x - U, r.y - U, r.w + U * 2, r.h + U * 2);
  const iw = img.width;
  const ih = img.height;
  const target = r.w / r.h;
  let sw = iw;
  let sh = ih;
  if (iw / ih > target) sw = ih * target;
  else sh = iw / target;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, r.x, r.y, r.w, r.h);
}

const TREE = [
  '.....Y.....',
  '....YYY....',
  '.....G.....',
  '....GGG....',
  '...GGRGG...',
  '....GGG....',
  '...GGGGG...',
  '..GGBGGYG..',
  '...GGGGG...',
  '..GGGGGGG..',
  '.GYGGGGRGG.',
  'GGGGGBGGGGG',
  '.....T.....',
  '.....T.....',
];
const TREE_COLORS = {G: '#2f7a4a', Y: '#f2c14e', R: '#d7263d', B: '#7fc8f8', T: '#6b3b1f'};

const HOLLY = ['.GG.GG.', 'GGGRGGG', '.G.RR..'];
const HOLLY_COLORS = {G: '#2f7a4a', R: '#d7263d'};

const BOW = ['YY...YY', 'YYY.YYY', '.YYYYY.', 'YYY.YYY', 'Y.....Y'];

interface Palette {
  bg: string;
  edge: string;
  shadow: string;
  title: string;
  titleShadow: string;
  sub: string;
}

function background(ctx: CanvasRenderingContext2D, deco: DecoId, w: number, h: number): Palette {
  const rand = rng(2512);
  switch (deco) {
    case 'pine': {
      block(ctx, '#163a26', 0, 0, w, h);
      for (let y = 0; y < h; y += U * 2)
        for (let x = ((y / U / 2) % 2) * U; x < w; x += U * 4) block(ctx, '#1b4430', x, y);
      for (let i = 0; i < (w * h) / 9000; i++)
        block(ctx, rand() < 0.8 ? '#fbf6ea' : '#a9d6f5', Math.floor((rand() * w) / U) * U, Math.floor((rand() * h) / U) * U);
      return {bg: '#163a26', edge: '#fbf6ea', shadow: '#06120c', title: '#fbf6ea', titleShadow: '#06120c', sub: '#f2c14e'};
    }
    case 'candy': {
      block(ctx, '#fbf6ea', 0, 0, w, h);
      const T = U * 3;
      for (let y = 0; y < h; y += U)
        for (let x = 0; x < w; x += U) {
          if (x >= T && y >= T && x < w - T && y < h - T) continue;
          if (Math.floor((x + y) / (U * 2)) % 2 === 0) block(ctx, '#d7263d', x, y);
        }
      return {bg: '#fbf6ea', edge: '#d7263d', shadow: '#6e0f1d', title: '#d7263d', titleShadow: '#6e0f1d', sub: '#2f7a4a'};
    }
    case 'night': {
      block(ctx, '#0b1630', 0, 0, w, h);
      for (let i = 0; i < (w * h) / 6000; i++) {
        const x = Math.floor((rand() * w) / U) * U;
        const y = Math.floor((rand() * h) / U) * U;
        const r = rand();
        block(ctx, r < 0.15 ? '#f2c14e' : r < 0.3 ? '#7fc8f8' : '#fbf6ea', x, y);
        if (r < 0.06) {
          // little twinkle cross
          block(ctx, '#f2c14e', x - U, y);
          block(ctx, '#f2c14e', x + U, y);
          block(ctx, '#f2c14e', x, y - U);
          block(ctx, '#f2c14e', x, y + U);
        }
      }
      return {bg: '#0b1630', edge: '#fbf6ea', shadow: '#02060f', title: '#f2c14e', titleShadow: '#3a2402', sub: '#a9d6f5'};
    }
    case 'gift': {
      block(ctx, '#c41f35', 0, 0, w, h);
      for (let y = U * 2; y < h; y += U * 6)
        for (let x = ((y / (U * 6)) % 2) * U * 3 + U * 2; x < w; x += U * 6) block(ctx, '#e8495c', x, y, U * 2, U * 2);
      // ribbon cross behind everything
      block(ctx, '#f2c14e', Math.round(w / 2 / U) * U - U * 2, 0, U * 4, h);
      block(ctx, '#f2c14e', 0, Math.round(h / 2 / U) * U - U * 2, w, U * 4);
      return {bg: '#c41f35', edge: '#fbf6ea', shadow: '#5a0a16', title: '#fbf6ea', titleShadow: '#5a0a16', sub: '#f2c14e'};
    }
  }
}

function drawArt(ctx: CanvasRenderingContext2D, r: Rect, pal: Palette, year: number) {
  block(ctx, pal.shadow, r.x, r.y, r.w + U, r.h + U);
  block(ctx, '#0b1630', r.x - U, r.y - U, r.w + U * 2, r.h + U * 2);
  const rand = rng(77);
  for (let i = 0; i < 40; i++)
    block(ctx, '#fbf6ea', r.x + Math.floor((rand() * r.w) / U) * U, r.y + Math.floor((rand() * r.h * 0.7) / U) * U);
  // snowy ground
  block(ctx, '#e8f1fb', r.x - U, r.y + r.h - U * 6, r.w + U * 2, U * 7);
  const s = U * 2;
  const tw = TREE[0].length * s;
  sprite(ctx, TREE, r.x + (r.w - tw) / 2 - U * 6, r.y + r.h - TREE.length * s - U * 3, TREE_COLORS, s);
  chunkyText(ctx, String(year), r.x + r.w - U * 12, r.y + r.h - U * 18, {
    font: 'Galmuri11',
    size: 11,
    scale: 4,
    color: '#f2c14e',
    shadow: '#3a2402',
  });
}

export interface CollageOptions {
  layout: LayoutId;
  deco: DecoId;
  title: string;
  hasDate: boolean;
  date?: Date;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function renderCollage(shots: string[], opts: CollageOptions): Promise<HTMLCanvasElement> {
  await Promise.all([
    document.fonts?.load('11px Galmuri11'),
    document.fonts?.load('7px Galmuri7'),
  ]);
  const images = await Promise.all(shots.map(loadImage));
  const p = plan(opts.layout);
  const canvas = document.createElement('canvas');
  canvas.width = p.w;
  canvas.height = p.h;
  const ctx = canvas.getContext('2d')!;
  const pal = background(ctx, opts.deco, p.w, p.h);
  const date = opts.date ?? new Date();

  p.cells.forEach((cell, i) => {
    const img = images[i];
    if (img) drawPhoto(ctx, img, cell, pal.edge, pal.shadow);
  });
  if (p.art) drawArt(ctx, p.art, pal, date.getFullYear());

  // caption
  const c = p.caption;
  const title = (opts.title.trim() || 'MERRY CHRISTMAS').slice(0, 24);
  const scale = c.w < 800 ? 4 : 5;
  chunkyText(ctx, title, c.w / 2, c.y + U * 4, {
    font: 'Galmuri11',
    size: 11,
    scale,
    color: pal.title,
    shadow: pal.titleShadow,
  });
  if (opts.hasDate) {
    const pad = (n: number) => String(n).padStart(2, '0');
    chunkyText(ctx, `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`, c.w / 2, c.y + U * 4 + 15 * scale + U, {
      font: 'Galmuri7',
      size: 8,
      scale: 3,
      color: pal.sub,
      shadow: pal.titleShadow,
    });
  }
  // corner holly / bow
  if (opts.deco === 'gift') {
    sprite(ctx, BOW, P - U, c.y + U * 5, {Y: '#f2c14e'}, U);
    sprite(ctx, BOW, c.w - P - U * 6, c.y + U * 5, {Y: '#f2c14e'}, U);
  } else {
    sprite(ctx, HOLLY, P - U, c.y + U * 6, HOLLY_COLORS, U);
    sprite(ctx, HOLLY, c.w - P - U * 6, c.y + U * 6, HOLLY_COLORS, U);
  }
  return canvas;
}

/** Numbered stand-in shots for the layout previews. */
export function placeholderShots(): string[] {
  const colors = ['#2f6a4c', '#7a1020', '#22406f'];
  return colors.map((bg, i) => {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 120;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 160, 120);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 0; y < 120; y += 8) for (let x = (y / 8) % 2 ? 8 : 0; x < 160; x += 16) ctx.fillRect(x, y, 8, 8);
    ctx.fillStyle = '#fbf6ea';
    ctx.font = 'bold 56px Galmuri11, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), 80, 64);
    return c.toDataURL('image/png');
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  );
}
