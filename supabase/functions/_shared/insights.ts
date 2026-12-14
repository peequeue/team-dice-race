// Host-only engagement insights: how each player is actually using the game.
// Worked out from lock-ins and the event log, inside the admin function. Never shown to players.
import { sql } from './db.ts';
import type { Season } from './store.ts';

const sydTime = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Sydney', hour: '2-digit', minute: '2-digit', hour12: false });

export async function insights(season: Season) {
  const players = await sql`select id, nickname, held_powerup, streak from players where season_id = ${season.id} order by sort_order`;
  const days = (await sql`select game_date from resolutions where season_id = ${season.id} and status = 'resolved' order by game_date`)
    .map((r) => r.game_date as string);
  const locks = await sql`select player_id, game_date, play_powerup, decision_choice, created_at from lock_ins where season_id = ${season.id}`;
  const events = await sql`
    select game_date, player_id, kind, data from event_log
    where season_id = ${season.id} and kind in ('powerup_gain', 'powerup_used', 'shield_block', 'decision', 'decision_offer', 'hell_sent', 'hell_roll', 'finish')
    order by game_date, seq`;
  const bossTries = await sql`
    select a.player_id, count(*)::int as goes from boss_attempts a join boss_fights f on f.id = a.fight_id
    where f.season_id = ${season.id} and a.clicks is not null group by a.player_id`;
  const fights = (await sql`select count(*)::int as n from boss_fights where season_id = ${season.id} and status = 'resolved'`)[0]?.n ?? 0;

  const lockKey = new Map(locks.map((l) => [`${l.player_id}|${l.game_date}`, l]));
  const byDay = new Map<string, typeof events>();
  for (const e of events) { const k = e.game_date as string; if (!byDay.has(k)) byDay.set(k, []); byDay.get(k)!.push(e); }

  return players.map((p) => {
    let held: string | null = null, inHell = false, finished = false;
    let activeDays = 0, lockIns = 0, skippedPlay = 0, heldDays = 0, gained = 0, played = 0;
    let offered = 0, taken = 0, passed = 0, autoPassed = 0;
    const takenKinds: Record<string, number> = {};
    let lastLock: string | null = null;
    const times: number[] = [];
    for (const d of days) {
      if (finished) break;
      activeDays += 1;
      const l = lockKey.get(`${p.id}|${d}`);
      if (l) {
        lockIns += 1; lastLock = d;
        const t = sydTime.format(new Date(l.created_at)).split(':').map(Number);
        times.push(t[0] * 60 + t[1]);
      }
      // A playable power-up held at the start of the day (Time in lieu works by itself; none work in Meeting Hell).
      if (held && held !== 'shield' && !inHell) {
        heldDays += 1;
        if (l && !l.play_powerup) skippedPlay += 1;
      }
      for (const e of byDay.get(d) ?? []) {
        if (e.player_id !== p.id) continue;
        switch (e.kind) {
          case 'powerup_gain': gained += 1; held = e.data.powerup; break;
          case 'powerup_used': played += 1; held = null; break;
          case 'shield_block': played += 1; held = null; break; // Time in lieu used itself
          case 'decision_offer': offered += 1; break;
          case 'decision':
            if (e.data.choice === 'pass') { if (e.data.auto) autoPassed += 1; else passed += 1; }
            else { taken += 1; takenKinds[e.data.choice] = (takenKinds[e.data.choice] ?? 0) + 1; }
            break;
          case 'hell_sent': inHell = true; break;
          case 'hell_roll': if (e.data.escaped) inHell = false; break;
          case 'finish': finished = true; break;
        }
      }
    }
    times.sort((a, b) => a - b);
    const mid = times.length ? times[Math.floor(times.length / 2)] : null;
    return {
      id: p.id,
      nickname: p.nickname,
      activeDays,
      lockIns,
      autoRolls: activeDays - lockIns,
      lockRate: activeDays ? Math.round((lockIns / activeDays) * 100) : 0,
      lastLockIn: lastLock,
      typicalLockIn: mid === null ? null : `${String(Math.floor(mid / 60)).padStart(2, '0')}:${String(mid % 60).padStart(2, '0')}`,
      streakNow: p.streak,
      powerupsGained: gained,
      powerupsPlayed: played,
      heldNow: p.held_powerup,
      heldPlayableDays: heldDays,
      lockedInWithoutPlaying: skippedPlay,
      decisionsOffered: offered,
      decisionsTaken: taken,
      decisionsPassed: passed,
      decisionsAutoPassed: autoPassed,
      takenKinds,
      bossGoes: bossTries.find((b) => b.player_id === p.id)?.goes ?? 0,
      bossFights: fights,
    };
  });
}
