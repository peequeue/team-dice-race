// 16-bit placeholder avatars: 32x32 office workers with shading, outlines,
// eye glints and a two-frame walk cycle. Drawn in code, so custom avatars
// (pass two) can replace a key with a hand-drawn sheet later.

// h hair, c shirt, t tie, p trousers
export const PLACEHOLDERS = {
  placeholder_1: { h: '#6b3d1f', c: '#4fa3ff', t: '#b33a3a', p: '#2f3e6e' },
  placeholder_2: { h: '#e0c060', c: '#f2a7b8', t: '#2f3e6e', p: '#3a3a3a' },
  placeholder_3: { h: '#2b2b2b', c: '#5ccf6a', t: '#ffcc33', p: '#5a3d24' },
  placeholder_4: { h: '#b5562a', c: '#e8e4da', t: '#4a6fb5', p: '#36486b' },
  placeholder_5: { h: '#a8a8a8', c: '#b06bff', t: '#e8e4da', p: '#2b2b40' },
  placeholder_6: { h: '#3b2414', c: '#ff8a3d', t: '#2f9e44', p: '#6b2f2f' },
};

import { CUSTOM_AVATARS } from './avatars.js';
import { HD, PALETTE, ALPHABET } from './avatars-hd.js';
import { MOODS, MOOD_NAMES } from './avatars-moods.js';

/** Every avatar the host can pick: the custom ones first, then the placeholder office workers. */
export const AVATAR_KEYS = [...Object.keys(CUSTOM_AVATARS).filter((k) => !CUSTOM_AVATARS[k].hidden), ...Object.keys(PLACEHOLDERS)];
export const avatarColour = (k) => CUSTOM_AVATARS[k]?.colour ?? PLACEHOLDERS[k]?.c ?? '#a99fcf';
export const avatarLabel = (k) => CUSTOM_AVATARS[k]?.label ?? k.replace('placeholder_', 'Office worker ');

export const SPRITE_SIZE = 32;
export const HD_SIZE = 48;
export const hasHd = (k) => !!HD[k];
export const hasMoods = (k) => !!MOODS[k];

// ---------- 48x48 designed avatars ----------

const hdCache = new Map();
let palCache = null;
const palRgb = () => (palCache ??= PALETTE.map(hex));

/**
 * Which designed mood frame to use, if any: a named mood (celebrate, oops) wins, then Meeting Hell,
 * then Devil's Deal. Returns null for the normal idle frames.
 */
function moodFor(key, opts) {
  if (!MOODS[key]) return null;
  if (opts.mood && MOOD_NAMES.includes(opts.mood)) return opts.mood;
  if (opts.hell) return 'hell';
  if (opts.devil) return 'devil';
  return null;
}

/** The 48x48 art for one frame: a designed mood frame when there is one, else the idle frame with code horns and glow. */
function hdFull(key, frame, opts) {
  const mood = moodFor(key, opts);
  const id = `hd48:${key}:${frame}:${mood ?? ''}:${opts.devil ? 1 : 0}:${opts.hell ? 1 : 0}`;
  if (hdCache.has(id)) return hdCache.get(id);
  const cv = document.createElement('canvas');
  cv.width = HD_SIZE; cv.height = HD_SIZE;
  const g = cv.getContext('2d');
  const img = g.createImageData(HD_SIZE, HD_SIZE);
  const src = mood ? MOODS[key][MOOD_NAMES.indexOf(mood)] : HD[key][frame % 2];
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '.') continue;
    const c = palRgb()[ALPHABET.indexOf(ch)];
    img.data.set([c[0], c[1], c[2], 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  if (!mood) {
    if (opts.devil) devilHorns(g, key, HD_SIZE);
    if (opts.hell) hellGlow(g, HD_SIZE);
  }
  hdCache.set(id, cv);
  return cv;
}

/** A 32x32 board token made from the 48x48 art: shrunk smoothly, then snapped back to the art's own colours. */
function hdToken(key, frame, opts) {
  const mood = moodFor(key, opts);
  const id = `hd32:${key}:${frame}:${mood ?? ''}:${opts.devil ? 1 : 0}:${opts.hell ? 1 : 0}`;
  if (hdCache.has(id)) return hdCache.get(id);
  const full = hdFull(key, frame, mood ? { mood } : {});
  const cv = document.createElement('canvas');
  cv.width = SPRITE_SIZE; cv.height = SPRITE_SIZE;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(full, 0, 0, SPRITE_SIZE, SPRITE_SIZE);
  const img = g.getImageData(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 120) { d[i + 3] = 0; continue; }
    const r = (d[i] * 255) / a, gg = (d[i + 1] * 255) / a, b = (d[i + 2] * 255) / a;
    let best = palRgb()[0], bd = Infinity;
    for (const p of palRgb()) { const dd = (p[0] - r) ** 2 * 0.3 + (p[1] - gg) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (dd < bd) { bd = dd; best = p; } }
    d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2]; d[i + 3] = 255;
  }
  // keep a crisp dark edge where the shrink softened it
  const S = SPRITE_SIZE, solid = (x, y) => x >= 0 && y >= 0 && x < S && y < S && d[(y * S + x) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push((y * S + x) * 4);
  for (const i of edge) d.set([20, 16, 31, 255], i);
  g.putImageData(img, 0, 0);
  if (!mood) {
    if (opts.devil) devilHorns(g, key, S);
    if (opts.hell) hellGlow(g, S);
  }
  hdCache.set(id, cv);
  return cv;
}

// Where the Devil's Deal horns go on each 48x48 design: base of the left and right horn, on the head.
const HORNS = {
  boot: [[9, 7], [19, 7]], bulldozer: [[9, 10], [17, 10]], sailboat: [[15, 7], [26, 7]], racecar: [[20, 20], [29, 20]],
  heeler: [[26, 9], [35, 9]], platypus: [[24, 19], [33, 19]], angus: [[27, 12], [38, 12]], viking: [[17, 6], [29, 6]], boss: [[12, 5], [31, 5]],
};
// A small curved horn, base at (0,0), tip leaning outwards. Full size, and a smaller one for 32px tokens.
const HORN_FULL = [[0, 0], [1, 0], [2, 0], [0, -1], [1, -1], [2, -1], [0, -2], [1, -2], [-1, -3], [0, -3], [-1, -4], [-2, -5]];
const HORN_SMALL = [[0, 0], [1, 0], [0, -1], [1, -1], [0, -2], [-1, -3]];

/** Red devil horns on the head. `S` is 48 (full) or 32 (token). */
function devilHorns(g, key, S) {
  const k = S / HD_SIZE;
  const shape = S === HD_SIZE ? HORN_FULL : HORN_SMALL;
  const w = Math.max(...shape.map(([x]) => x));
  for (const [i, [bx, by]] of (HORNS[key] ?? [[S * 0.3, 6], [S * 0.6, 6]]).entries()) {
    const ox = Math.round(bx * k), oy = Math.round(by * k), mirror = i === 1;
    const pts = shape.map(([x, y]) => [ox + (mirror ? w - x : x), oy + y]);
    g.fillStyle = '#14101f';
    for (const [x, y] of pts) g.fillRect(x - 1, y - 1, 3, 3);
    for (const [j, [x, y]] of pts.entries()) {
      g.fillStyle = j < 3 ? '#9a1416' : y <= oy - 3 ? '#ff7a6a' : '#e8282a';
      g.fillRect(x, y, 1, 1);
    }
  }
}

function hellGlow(g, S) {
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(255, 70, 0, 0.32)';
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over';
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb = ([r, g, b]) => `rgb(${r | 0},${g | 0},${b | 0})`;
/** Lighten (f > 0) or darken (f < 0) a #rrggbb colour. */
export const shade = (h, f) => rgb(hex(h).map((c) => (f >= 0 ? c + (255 - c) * f : c * (1 + f))));

const cache = new Map();

/** Returns an offscreen 32x32 canvas for an avatar, frame 0 or 1. */
export function spriteCanvas(avatarKey, frame = 0, opts = {}) {
  if (HD[avatarKey]) return opts.full ? hdFull(avatarKey, frame, opts) : hdToken(avatarKey, frame, opts);
  const id = `${avatarKey}:${frame}:${opts.devil ? 1 : 0}:${opts.hell ? 1 : 0}`;
  if (cache.has(id)) return cache.get(id);
  const cv = document.createElement('canvas');
  cv.width = SPRITE_SIZE;
  cv.height = SPRITE_SIZE;
  const g = cv.getContext('2d');
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const custom = CUSTOM_AVATARS[avatarKey];
  if (custom) {
    custom.draw(px, shade, frame % 2);
    if (opts.devil) {
      const [l, r, y] = custom.horns;
      px(l, y, 2, 3, '#e8282a'); px(l - 1, y, 1, 1, '#e8282a'); px(l, y, 1, 1, '#ff7a6a');
      px(r, y, 2, 3, '#b81c1e'); px(r + 2, y, 1, 1, '#b81c1e');
    }
    return finish(g, px, cv, id, opts);
  }
  const pal = PLACEHOLDERS[avatarKey] ?? PLACEHOLDERS.placeholder_1;
  const skin = '#f1c39b';

  // legs and shoes: frame 1 steps
  const step = frame % 2 ? 1 : 0;
  px(10, 25, 5, 4 + step, pal.p); px(17, 25, 5, 4 - step, pal.p);
  px(13, 25, 2, 4, shade(pal.p, -0.35)); px(20, 25, 2, 4, shade(pal.p, -0.35));
  px(9, 29 + step, 6, 2, '#2b2b33'); px(17, 29 - step, 6, 2, '#2b2b33');
  px(10, 29 + step, 2, 1, '#6a6a7a'); px(18, 29 - step, 2, 1, '#6a6a7a');
  // torso with light from the left
  px(8, 16, 16, 9, pal.c);
  px(20, 16, 4, 9, shade(pal.c, -0.28));
  px(8, 16, 1, 9, shade(pal.c, 0.35));
  px(8, 24, 16, 1, shade(pal.c, -0.4));
  // collar and tie
  px(12, 16, 3, 2, '#ffffff'); px(17, 16, 3, 2, '#ffffff'); px(14, 17, 1, 1, '#d8d8e0'); px(17, 17, 1, 1, '#d8d8e0');
  px(15, 16, 2, 2, pal.t); px(15, 18, 2, 5, pal.t); px(16, 18, 1, 5, shade(pal.t, -0.3)); px(15, 23, 2, 1, shade(pal.t, -0.45));
  // arms swing opposite to legs
  px(6, 17 + step, 2, 7, pal.c); px(24, 17 - step, 2, 7, shade(pal.c, -0.28));
  px(6, 24 + step, 2, 2, skin); px(24, 24 - step, 2, 2, shade(skin, -0.15));
  // neck and head
  px(14, 14, 4, 2, shade(skin, -0.18));
  px(10, 4, 12, 11, skin);
  px(19, 5, 3, 10, shade(skin, -0.14));
  px(11, 13, 9, 2, shade(skin, -0.08));
  px(9, 8, 1, 3, shade(skin, -0.1)); px(22, 8, 1, 3, shade(skin, -0.22));
  // eyes with glints, brows, mouth, cheeks
  for (const ex of [12, 17]) { px(ex, 8, 2, 3, '#1b1730'); px(ex, 8, 1, 1, '#ffffff'); px(ex, 7, 2, 1, shade(pal.h, -0.2)); }
  px(14, 12, 3, 1, '#9b4a4a');
  px(11, 11, 1, 1, '#f29a9a'); px(20, 11, 1, 1, '#e08585');
  // hair with a highlight streak
  px(9, 2, 14, 4, pal.h);
  px(10, 1, 12, 1, pal.h);
  px(9, 6, 2, 4, pal.h); px(21, 6, 2, 4, shade(pal.h, -0.25));
  px(13, 6, 5, 1, pal.h); px(18, 6, 2, 1, shade(pal.h, -0.2));
  px(19, 2, 4, 4, shade(pal.h, -0.25));
  px(11, 2, 5, 1, shade(pal.h, 0.4)); px(12, 3, 2, 1, shade(pal.h, 0.25));
  // Devil's Deal horns
  if (opts.devil) {
    px(8, 0, 2, 3, '#e8282a'); px(7, 0, 1, 1, '#e8282a'); px(8, 0, 1, 1, '#ff7a6a');
    px(22, 0, 2, 3, '#b81c1e'); px(24, 0, 1, 1, '#b81c1e');
  }
  return finish(g, px, cv, id, opts);
}

/** Dark outline around the shape, then the Meeting Hell glow. */
function finish(g, px, cv, id, opts) {
  // dark outline around everything
  const img = g.getImageData(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  const S = SPRITE_SIZE;
  const solid = (x, y) => x >= 0 && y >= 0 && x < S && y < S && img.data[(y * S + x) * 4 + 3] > 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) px(x, y, 1, 1, '#14101f');
  }
  // Meeting Hell glow
  if (opts.hell) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255, 70, 0, 0.32)';
    g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';
  }
  cache.set(id, cv);
  return cv;
}

/**
 * Draws an avatar into a visible canvas. `scale` keeps its old meaning (multiples of 16px),
 * so scale 2 is 32px (1:1), 4 is 64px and 6 is 96px.
 */
export function paintAvatar(canvas, avatarKey, frame = 0, opts = {}) {
  let size = 16 * (opts.scale ?? 2);
  if (HD[avatarKey] && size >= HD_SIZE) {
    // Designed art: draw the 48x48 frame at a whole-number multiple, so every pixel stays square.
    size = HD_SIZE * Math.max(1, Math.round(size / HD_SIZE));
    canvas.width = size; canvas.height = size;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, size, size);
    g.drawImage(hdFull(avatarKey, frame, opts), 0, 0, size, size);
    return;
  }
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, size, size);
  g.drawImage(spriteCanvas(avatarKey, frame, opts), 0, 0, size, size);
}
