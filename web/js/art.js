// Designed pixel art sheets (board, set pieces, items and icons). Loaded once as images;
// anything drawn before they arrive falls back to the code-drawn version, then redraws.
const files = {
  board: 'board-48.png', items: 'items-32.png', start: 'start.png', finish: 'finish.png', hell: 'meeting-hell.png',
  flame1: 'flames-1.png', flame2: 'flames-2.png', flame3: 'flames-3.png', flame4: 'flames-4.png',
  sea1: 'sea-1.png', sea2: 'sea-2.png', sea3: 'sea-3.png',
};
const base = new URL('../img/', import.meta.url);

/** Loaded images by name. Missing until loaded. */
export const ART = {};
const waiting = [];
let left = Object.keys(files).length;
export const artReady = () => left === 0;
/** Calls cb once every sheet has loaded (straight away if they already have). */
export function onArt(cb) { if (left === 0) cb(); else waiting.push(cb); }

if (typeof Image !== 'undefined') {
  for (const [k, f] of Object.entries(files)) {
    const img = new Image();
    img.onload = () => { ART[k] = img; if (--left === 0) waiting.splice(0).forEach((cb) => cb()); };
    img.onerror = () => { if (--left === 0) waiting.splice(0).forEach((cb) => cb()); };
    img.src = new URL(f, base).href;
  }
}

// ---------- items sheet (32px cells, 12 across) ----------
export const ITEM = 32;
const at = (row, col) => [col * ITEM, row * ITEM];
export const COIN_FRAMES = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => at(0, c)); // 0 heads, 4 tails
export const ICONS = {
  // power-ups
  double_dice: at(1, 0), shield: at(1, 1), lucky_roll: at(1, 2), swap: at(1, 3),
  // decisions
  two_up: at(2, 0), wyr: at(2, 1), book_truck: at(2, 2), consignment: at(2, 3), devils_deal: at(2, 4), pass: at(2, 5),
  // daily events
  quiet: at(3, 0), drought: at(3, 1), muster: at(3, 2), sale_day: at(3, 3), big_wet: at(3, 4), good_season: at(3, 5),
  back_of_mob: at(3, 6), audit: at(3, 7), odds_on: at(3, 8), gates_shut: at(3, 9), fair_dinkum: at(3, 10), road_train: at(3, 11),
  // extras
  boss: at(4, 0), streak: at(4, 1), trophy: at(4, 2), medal: at(4, 3), hell: at(4, 4), sparkle: at(4, 5),
};

/** An inline icon for HTML: a 32px cell of the items sheet, shown at `size` px (a multiple of 32 keeps it crisp). */
export function iconHtml(key, size = 32, cls = '') {
  const p = ICONS[key];
  if (!p) return '';
  const k = size / ITEM;
  return `<i class="pxicon ${cls}" aria-hidden="true" style="width:${size}px;height:${size}px;background-position:${-p[0] * k}px ${-p[1] * k}px;background-size:${384 * k}px ${160 * k}px"></i>`;
}

/** Draws an icon (or coin frame) onto a canvas context. */
export function drawItem(g, pos, x, y, size = ITEM) {
  if (!ART.items || !pos) return false;
  g.drawImage(ART.items, pos[0], pos[1], ITEM, ITEM, x, y, size, size);
  return true;
}

// ---------- board sheet (48px cells) ----------
// Row 1: two floor variants per zone, in zone order. Row 2: objects that sit on a square.
export const FLOORS = [0, 1, 2, 3, 4].map((z) => [[z * 2 * 48, 0], [(z * 2 + 1) * 48, 0]]);
export const OBJECTS = {
  powerup: [0, 48], decision: [48, 48], survey: [96, 48], trap: [144, 48], boost: [192, 48],
  consult: [240, 48], agreed: [288, 48], plant: [336, 48],
};

/** An inline board object (48px cell of the board sheet) for HTML, at `size` px. */
export function objectHtml(key, size = 48, cls = '') {
  const p = OBJECTS[key];
  if (!p) return '';
  const k = size / 48;
  return `<i class="pxobj ${cls}" aria-hidden="true" style="width:${size}px;height:${size}px;background-position:${-p[0] * k}px ${-p[1] * k}px;background-size:${480 * k}px ${96 * k}px"></i>`;
}

/** Draws a 48x48 crop of a loaded sheet into a canvas, scaled up crisply to `size`. Returns false if the art isn't loaded. */
export function paintCrop(canvas, sheet, sx, sy, size = 96, w = 48, h = 48) {
  const img = ART[sheet];
  if (!img) return false;
  canvas.width = size; canvas.height = size;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, size, size);
  g.drawImage(img, sx, sy, w, h, 0, 0, size, size);
  return true;
}
