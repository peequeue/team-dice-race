// Boss Fight: 30 seconds of clicking. The host's score is the boss; the team has to beat it on average.
// Practice as often as you like; one official go each. The server times the official go.
import { paintAvatar } from './sprites.js';
import { sfx } from './sound.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Short status for the sidebar and the turn box. */
export function bossStatusHtml(b, isHost) {
  if (!b) return '';
  const team = b.played ? `Team average <b>${b.teamAvg}</b>, ${b.played} played` : 'Nobody has had a go yet';
  if (isHost) {
    return b.myScore !== null
      ? `<p>Your boss score: <b class="gold">${b.myScore}</b> <span class="note">(hidden from the team)</span></p><p class="note">${team}. At least ${b.minPlayers} need to play.</p>`
      : '<p class="warn">Set your boss score before 4pm, or the fight is called off.</p>';
  }
  if (!b.bossReady) return `<p class="note">The Boss hasn't set a score yet. Check back soon.</p><p class="note">${team}.</p>`;
  return b.myScore !== null
    ? `<p>Your score: <b class="gold">${b.myScore}</b></p><p class="note">${team}. Beat the Boss's hidden score on average to win.</p>`
    : `<p>Beat the Boss on average and everyone moves forward ${b.bonus} at 4pm.</p><p class="note">${team}.</p>`;
}

/**
 * Opens the Boss Fight overlay.
 * opts: { boss, isHost, avatarKey, start(): Promise, submit(clicks): Promise, onClose(changed) }
 */
export function openBossFight(opts) {
  const ov = document.getElementById('bossOv');
  const box = ov.querySelector('.cardbox');
  const b = opts.boss;
  const seconds = b.seconds ?? 30;
  let changed = false;
  let cleanup = () => {};
  const close = () => { cleanup(); ov.classList.add('hidden'); document.removeEventListener('keydown', onKey); opts.onClose?.(changed); };
  const onKey = (e) => { if (e.key === 'Escape' && !running) close(); };
  let running = false;
  document.addEventListener('keydown', onKey);
  ov.classList.remove('hidden');

  const head = (kicker, title) => `<div class="cardhead"><canvas id="bossAv"></canvas><div><div class="kicker">${esc(kicker)}</div><h2>${esc(title)}</h2></div></div>`;
  const paintHead = () => { try { paintAvatar(box.querySelector('#bossAv'), opts.isHost ? 'boss' : opts.avatarKey, 0, { scale: 4 }); } catch { /* placeholder */ } };
  const canGo = () => (opts.isHost ? b.myScore === null : b.bossReady && b.myScore === null);

  function intro(msg = '') {
    const rules = opts.isHost
      ? `<p>Click as fast as you can for ${seconds} seconds. Your score sets the target for the team, and stays hidden until the 4pm replay.</p>
         <p class="note">Practise as much as you like. You get one official go.</p>`
      : `<p>Click as fast as you can for ${seconds} seconds. If the team's average beats the Boss's hidden score, <b>everyone moves forward ${b.bonus} squares</b> at 4pm, and the square you land on doesn't count. If the Boss wins, tomorrow is a <b>Budget Freeze</b>.</p>
         <p class="note">At least ${b.minPlayers} players need to have a go. Mouse or one finger only. Practise as much as you like; you get one official go.</p>`;
    box.innerHTML = `${head('Boss Fight', opts.isHost ? 'Set the boss score' : 'Beat the Boss')}
      <div class="bossbody">${rules}${opts.isHost ? bossStatusHtml(b, true) : `<p class="note">${b.played ? `Team average so far: <b>${b.teamAvg}</b>, ${b.played} played.` : 'Nobody has had a go yet.'}${b.myScore !== null ? ` Your score: <b class="gold">${b.myScore}</b>.` : ''}</p>`}${msg ? `<p class="warn">${esc(msg)}</p>` : ''}</div>
      <div class="row bossbtns">
        <button class="btn ghost" data-b="close">Close</button>
        <button class="btn" data-b="practice">Practice</button>
        <button class="btn gold" data-b="official" ${canGo() ? '' : 'disabled'}>${canGo() ? 'OFFICIAL GO' : opts.isHost ? 'SCORE SET' : b.bossReady ? 'DONE' : 'NOT OPEN YET'}</button>
      </div>`;
    paintHead();
    box.querySelector('[data-b="close"]').onclick = close;
    box.querySelector('[data-b="practice"]').onclick = () => countdown(false);
    box.querySelector('[data-b="official"]').onclick = () => { if (canGo()) countdown(true); };
  }

  function countdown(official) {
    running = true;
    box.innerHTML = `${head(official ? 'Official go' : 'Practice', 'Get ready...')}<div class="bosscount">3</div>`;
    paintHead();
    const el = box.querySelector('.bosscount');
    let n = 3;
    sfx('step');
    const t = setInterval(() => {
      n -= 1;
      if (n > 0) { el.textContent = String(n); sfx('step'); return; }
      clearInterval(t);
      go(official);
    }, 800);
    cleanup = () => clearInterval(t);
  }

  async function go(official) {
    if (official) {
      try { await opts.start(); } catch (e) { running = false; intro(e.message); return; }
    }
    box.innerHTML = `${head(official ? 'Official go' : 'Practice', 'CLICK!')}
      <div class="bosshud"><span class="bossclicks">0</span><span class="bosstime">${seconds.toFixed(1)}s</span></div>
      <div class="bossbar"><i></i></div>
      <button class="bosspad" type="button">CLICK!</button>`;
    paintHead();
    const pad = box.querySelector('.bosspad');
    const countEl = box.querySelector('.bossclicks');
    const timeEl = box.querySelector('.bosstime');
    const bar = box.querySelector('.bossbar i');
    let clicks = 0;
    const down = new Set();
    const t0 = performance.now();
    const onDown = (e) => {
      e.preventDefault();
      if (!e.isTrusted || down.size) { down.add(e.pointerId); return; } // one pointer at a time; no scripted clicks
      down.add(e.pointerId);
      clicks += 1;
      countEl.textContent = String(clicks);
      pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit');
      if (clicks % 5 === 0) sfx('step');
    };
    const onUp = (e) => down.delete(e.pointerId);
    pad.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
    let raf = 0;
    const tick = () => {
      const left = Math.max(0, seconds - (performance.now() - t0) / 1000);
      timeEl.textContent = `${left.toFixed(1)}s`;
      bar.style.width = `${(left / seconds) * 100}%`;
      if (left > 0) raf = requestAnimationFrame(tick);
      else finish();
    };
    const stopAll = () => { cancelAnimationFrame(raf); pad.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); };
    cleanup = stopAll;
    raf = requestAnimationFrame(tick);

    async function finish() {
      stopAll();
      pad.disabled = true;
      sfx('win');
      let msg = '';
      if (official) {
        try { await opts.submit(clicks); changed = true; if (opts.isHost) b.myScore = clicks; else b.myScore = clicks; }
        catch (e) { msg = e.message; }
      }
      running = false;
      const cps = (clicks / seconds).toFixed(1);
      box.innerHTML = `${head(official ? 'Official go' : 'Practice', `${clicks} clicks`)}
        <div class="bossbody"><p class="bossbig">${clicks}</p><p class="note" style="text-align:center">That's ${cps} a second.</p>
        ${msg ? `<p class="warn">${esc(msg)}</p>` : official ? `<p class="ok" style="text-align:center">${opts.isHost ? 'Boss score locked in. The team never sees it until 4pm.' : 'Locked in. See how the team went at 4pm.'}</p>` : '<p class="note" style="text-align:center">Practice only. Nothing was recorded.</p>'}</div>
        <div class="row bossbtns"><button class="btn ghost" data-b="again">${official ? 'Back' : 'Try again'}</button><button class="btn gold" data-b="close">Done</button></div>`;
      paintHead();
      box.querySelector('[data-b="close"]').onclick = close;
      box.querySelector('[data-b="again"]').onclick = () => intro();
    }
  }

  intro();
}
