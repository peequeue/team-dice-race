// Boss Fight: the host sets a 30-second click score, the team tries to beat it on average.
// One official go each, timed by the server. The host's score stays hidden until the 4pm replay.
import { sql, type Sql } from './db.ts';
import { HttpError } from './http.ts';
import { lockInDate, msUntilReveal } from './engine/index.ts';
import type { BossFightInput } from './engine/index.ts';
import type { Season } from './store.ts';

export const BOSS_SECONDS = 30;
export const BOSS_BONUS = 6;
export const BOSS_MIN_PLAYERS = 5;
const MAX_CPS = 15; // anything faster is an auto-clicker
const RESTART_AFTER_MS = 2 * 60 * 1000; // an abandoned go can be restarted after this

/** Today's fight, if one is scheduled for the current lock-in date. */
export async function todaysFight(season: Season, now = new Date()) {
  const [f] = await sql`select * from boss_fights where season_id = ${season.id} and game_date = ${lockInDate(now)} and status = 'scheduled'`;
  return f ?? null;
}

function assertOpen(now: Date) {
  if (msUntilReveal(now) <= 0) throw new HttpError(409, 'The Boss Fight closed at 4pm.');
}

/** Public summary for players and the host view. Never includes the boss's score. */
export async function fightSummary(season: Season, playerId: string | null, now = new Date()) {
  const f = await todaysFight(season, now);
  if (!f) return null;
  const tries = await sql`select player_id, clicks from boss_attempts where fight_id = ${f.id}`;
  const done = tries.filter((t) => t.clicks !== null);
  const mine = playerId ? tries.find((t) => t.player_id === playerId) : null;
  const avg = done.length ? done.reduce((s, t) => s + t.clicks, 0) / done.length : null;
  return {
    date: f.game_date as string,
    seconds: BOSS_SECONDS,
    bonus: BOSS_BONUS,
    minPlayers: BOSS_MIN_PLAYERS,
    bossReady: f.boss_clicks !== null,
    played: done.length,
    teamAvg: avg === null ? null : Math.round(avg * 10) / 10,
    playedIds: done.map((t) => t.player_id as string),
    myScore: playerId === null ? f.boss_clicks : mine?.clicks ?? null, // the host sees their own score
  };
}

/** Starts an official go. `who` is a player id, or null for the host. */
export async function startGo(season: Season, who: string | null, now = new Date()) {
  assertOpen(now);
  const f = await todaysFight(season, now);
  if (!f) throw new HttpError(404, 'No Boss Fight today.');
  if (who === null) {
    if (f.boss_clicks !== null) throw new HttpError(409, 'Your boss score is already set.');
    await sql`update boss_fights set boss_started_at = ${now} where id = ${f.id}`;
    return { startedAt: now.toISOString(), seconds: BOSS_SECONDS };
  }
  const [t] = await sql`select * from boss_attempts where fight_id = ${f.id} and player_id = ${who}`;
  if (t && t.clicks !== null) throw new HttpError(409, "You've had your go.");
  if (t && now.getTime() - new Date(t.started_at).getTime() < RESTART_AFTER_MS) throw new HttpError(409, 'Your go has already started.');
  await sql`
    insert into boss_attempts (fight_id, player_id, started_at) values (${f.id}, ${who}, ${now})
    on conflict (fight_id, player_id) do update set started_at = excluded.started_at`;
  return { startedAt: now.toISOString(), seconds: BOSS_SECONDS };
}

/** Records the clicks for a go that has just finished. */
export async function submitGo(season: Season, who: string | null, clicksIn: unknown, now = new Date()) {
  assertOpen(now);
  const clicks = Math.floor(Number(clicksIn));
  if (!Number.isFinite(clicks) || clicks < 0) throw new HttpError(400, 'Clicks must be a number');
  if (clicks > MAX_CPS * BOSS_SECONDS) throw new HttpError(400, `That's over ${MAX_CPS} clicks a second. Mouse or one finger only, no auto-clickers.`);
  const f = await todaysFight(season, now);
  if (!f) throw new HttpError(404, 'No Boss Fight today.');
  const startedAt = who === null ? f.boss_started_at
    : (await sql`select started_at, clicks from boss_attempts where fight_id = ${f.id} and player_id = ${who}`)[0]?.started_at;
  if (!startedAt) throw new HttpError(409, 'Start your go first.');
  const elapsed = (now.getTime() - new Date(startedAt).getTime()) / 1000;
  if (elapsed < BOSS_SECONDS - 1.5) throw new HttpError(409, 'That go finished early.');
  if (elapsed > BOSS_SECONDS + 45) throw new HttpError(409, 'That go timed out. Try again in a couple of minutes.');
  if (who === null) {
    const r = await sql`update boss_fights set boss_clicks = ${clicks} where id = ${f.id} and boss_clicks is null returning id`;
    if (!r.length) throw new HttpError(409, 'Your boss score is already set.');
  } else {
    const r = await sql`update boss_attempts set clicks = ${clicks}, submitted_at = ${now} where fight_id = ${f.id} and player_id = ${who} and clicks is null returning player_id`;
    if (!r.length) throw new HttpError(409, "You've had your go.");
  }
  return { clicks };
}

/** Engine input for a game date being resolved, or null. Marks a fight with no boss score as cancelled. */
export async function bossInputFor(tx: Sql, season: Season, date: string, activePlayers: number): Promise<{ id: string; input: BossFightInput } | null> {
  const [f] = await tx`select * from boss_fights where season_id = ${season.id} and game_date = ${date} and status = 'scheduled'`;
  if (!f) return null;
  if (f.boss_clicks === null) {
    await tx`update boss_fights set status = 'cancelled', result = ${tx.json({ reason: 'no boss score' } as never)} where id = ${f.id}`;
    return null;
  }
  const scores = (await tx`select player_id, clicks from boss_attempts where fight_id = ${f.id} and clicks is not null`)
    .map((t) => ({ playerId: t.player_id as string, clicks: t.clicks as number }));
  return {
    id: f.id,
    input: { bossClicks: f.boss_clicks, scores, minPlayers: Math.min(BOSS_MIN_PLAYERS, activePlayers), bonus: BOSS_BONUS },
  };
}
