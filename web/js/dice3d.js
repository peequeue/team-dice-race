// A 16-bit style 3D die: a small cube drawn at low resolution on a canvas, shown scaled up with
// pixelated rendering. It tumbles, bounces, and settles with the value facing you.
// Tense rolls slow right down and teeter on an edge before falling.

const RES = 56; // canvas pixels; CSS scales it up
const OUT = '#14101f';

// quaternions [w, x, y, z]
const qMul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const qAxis = (x, y, z, ang) => { const s = Math.sin(ang / 2); const n = Math.hypot(x, y, z) || 1; return [Math.cos(ang / 2), (x / n) * s, (y / n) * s, (z / n) * s]; };
const qNorm = (q) => { const n = Math.hypot(...q) || 1; return q.map((v) => v / n); };
function qSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > 0.9995) return qNorm(a.map((v, i) => v + (b[i] - v) * t));
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, i) => (v * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s);
}
function rot(q, v) {
  const [w, x, y, z] = q;
  const [vx, vy, vz] = v;
  const ix = w * vx + y * vz - z * vy, iy = w * vy + z * vx - x * vz, iz = w * vz + x * vy - y * vx, iw = -x * vx - y * vy - z * vz;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
}

// Faces: normal, u, v axes and value. Opposite faces add up to 7.
const FACES = [
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], val: 1 },
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], val: 6 },
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], val: 3 },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], val: 4 },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], val: 2 },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], val: 5 },
];
const PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]] };
// Turns the face with this value towards the viewer.
const ALIGN = { 1: [1, 0, 0, 0], 6: qAxis(0, 1, 0, Math.PI), 3: qAxis(0, 1, 0, -Math.PI / 2), 4: qAxis(0, 1, 0, Math.PI / 2), 2: qAxis(1, 0, 0, Math.PI / 2), 5: qAxis(1, 0, 0, -Math.PI / 2) };
const TILT = qMul(qAxis(0, 1, 0, -0.42), qAxis(1, 0, 0, 0.36)); // show a bit of the top and side
const LIGHT = (() => { const l = [-0.45, 0.65, 0.65]; const n = Math.hypot(...l); return l.map((x) => x / n); })();

function restFor(value, quarter = 0) {
  return qNorm(qMul(TILT, qMul(qAxis(0, 0, 1, quarter * Math.PI / 2), ALIGN[value])));
}

function draw(g, q, hop = 0, glow = null) {
  g.clearRect(0, 0, RES, RES);
  const S = 13.5, D = 7, cx = RES / 2, cy = RES / 2 + 3 - hop;
  const proj = (p) => { const f = D / (D - p[2]); return [cx + p[0] * S * f, cy - p[1] * S * f, p[2]]; };
  // shadow on the floor
  g.fillStyle = 'rgba(0,0,0,0.28)';
  const sw = Math.max(8, 26 - hop * 0.6);
  g.beginPath(); g.ellipse(RES / 2, RES / 2 + 19, sw / 2, 3, 0, 0, Math.PI * 2); g.fill();
  const faces = FACES.map((f) => {
    const n = rot(q, f.n), u = rot(q, f.u), v = rot(q, f.v);
    return { f, n, u, v, depth: n[2] };
  }).filter((x) => x.n[2] > 0.02).sort((a, b) => a.depth - b.depth);
  for (const { f, n, u, v } of faces) {
    const corner = (a, b) => proj([n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b]);
    const pts = [corner(-0.92, -0.92), corner(0.92, -0.92), corner(0.92, 0.92), corner(-0.92, 0.92)];
    const light = 0.62 + 0.38 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    const c = Math.round(255 * light), c2 = Math.round(246 * light), c3 = Math.round(232 * light);
    g.fillStyle = `rgb(${c},${c2},${c3})`;
    g.strokeStyle = OUT; g.lineWidth = 1.6; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke();
    // pips, foreshortened with the face
    g.fillStyle = f.val === 6 && glow === 'six' ? '#d8282a' : OUT;
    for (const [a, b] of PIPS[f.val]) {
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const t = (k / 8) * Math.PI * 2;
        const p = corner(a * 0.48 + Math.cos(t) * 0.16, b * 0.48 + Math.sin(t) * 0.16);
        k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      }
      g.closePath(); g.fill();
    }
  }
}

const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Makes a die on this canvas. */
export function createDie(cv) {
  cv.width = RES; cv.height = RES;
  const g = cv.getContext('2d');
  let raf = 0, done = null, q = restFor(1), value = 1, glow = null;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; if (done) { const d = done; done = null; d(); } };
  return {
    get value() { return value; },
    set(v, opts = {}) {
      stop();
      value = v; glow = opts.glow ?? null;
      q = restFor(v, opts.quarter ?? 0);
      draw(g, q, 0, glow);
    },
    /** Tumbles for `ms`, then lands on `final`. Returns a promise that settles when it lands. */
    roll(final, ms, { tense = false, glow: gl = null } = {}) {
      stop();
      value = final; glow = gl;
      const target = restFor(final, Math.floor(Math.random() * 4));
      // teeter: half way between the final face and a neighbour, on an edge
      const edge = qSlerp(target, qNorm(qMul(qAxis(1, 0.25, 0, Math.PI / 2), target)), 0.5);
      let axis = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
      let spin = 22 + Math.random() * 6; // radians a second
      let cur = qNorm(qMul(qAxis(...axis, Math.random() * 6), q));
      const t0 = performance.now();
      let last = t0;
      const freeEnd = tense ? 0.55 : 0.62;
      let settleFrom = null, settleAt = 0;
      return new Promise((resolve) => {
        done = resolve;
        const frame = (now) => {
          const t = Math.min(1, (now - t0) / ms);
          const dt = (now - last) / 1000; last = now;
          let hop = 0;
          if (t < freeEnd) {
            // free tumble with bounces that die away, and the occasional change of axis on a bounce
            const k = t / freeEnd;
            spin *= Math.pow(tense ? 0.2 : 0.35, dt * (1000 / ms) * 2.4);
            cur = qNorm(qMul(qAxis(...axis, spin * dt), cur));
            const bounces = tense ? 4 : 3;
            const phase = k * bounces;
            hop = Math.abs(Math.sin(phase * Math.PI)) * 18 * (1 - k) ** 1.4;
            if (Math.floor(phase) !== Math.floor(phase - dt * bounces / (ms * freeEnd / 1000))) axis = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
            draw(g, cur, hop, null);
          } else if (tense) {
            // roll up onto an edge, wobble there, then drop onto the final face
            if (!settleFrom) { settleFrom = cur; settleAt = t; }
            const k = (t - settleAt) / (1 - settleAt);
            let o;
            if (k < 0.35) o = qSlerp(settleFrom, edge, easeInOut(k / 0.35));
            else if (k < 0.75) {
              const w = Math.sin(((k - 0.35) / 0.4) * Math.PI * 4) * 0.06 * (1 - (k - 0.35) / 0.4);
              o = qSlerp(edge, target, 0.04 + w);
            } else o = qSlerp(edge, target, easeOutBack((k - 0.75) / 0.25));
            draw(g, o, 0, null);
          } else {
            if (!settleFrom) { settleFrom = cur; settleAt = t; }
            const k = (t - settleAt) / (1 - settleAt);
            draw(g, qSlerp(settleFrom, target, easeOutBack(k)), Math.abs(Math.sin(k * Math.PI)) * 3 * (1 - k), null);
          }
          if (t < 1) raf = requestAnimationFrame(frame);
          else { q = target; draw(g, q, 0, glow); raf = 0; const d = done; done = null; d?.(); }
        };
        raf = requestAnimationFrame(frame);
      });
    },
    finish() { if (raf) { stop(); draw(g, q = restFor(value), 0, glow); } },
  };
}
