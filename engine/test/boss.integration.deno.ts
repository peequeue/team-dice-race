// Boss Fight end-to-end against locally served functions and a fresh local Postgres (see integration.deno.ts).
// Usage: deno run -A engine/test/boss.integration.deno.ts postgres://...  (run before 4pm Sydney on a weekday)
import postgres from 'npm:postgres@3.4.5';

const db = postgres(Deno.args[0]);
const call = async (port: number, body: unknown) => {
  const r = await fetch(`http://127.0.0.1:${port}`, { method: 'POST', body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const ok = (cond: unknown, msg: string) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok  ${msg}`);
};

const boot = await call(8003, { action: 'bootstrap', token: 'boot-token-xyz' });
const adminKey: string = boot.body.key;
const admin = (b: Record<string, unknown>) => call(8003, { key: adminKey, ...b });
const play = (key: string, b: Record<string, unknown>) => call(8002, { key, ...b });

const created = await admin({ action: 'create_season', name: 'Boss test', startDate: '2026-12-07', nicknames: ['A', 'B', 'C', 'D', 'E', 'F'] });
const links: { key: string }[] = created.body.links;
await admin({ action: 'start_season' });
const over = await admin({ action: 'overview' });
const ids: string[] = over.body.players.map((p: { id: string }) => p.id);
const season = over.body.season.id;

// Two past fights, set up before anything resolves: the boss wins on the 10th, the team wins on the 11th.
for (const [date, boss, clicks] of [['2026-12-10', 99, 50], ['2026-12-11', 40, 60]] as const) {
  const [f] = await db`insert into boss_fights (season_id, game_date, boss_clicks) values (${season}, ${date}, ${boss}) returning id`;
  for (const id of ids.slice(0, 5)) await db`insert into boss_attempts (fight_id, player_id, started_at, clicks) values (${f.id}, ${id}, now(), ${clicks})`;
}
// A third with no boss score is simply cancelled.
await db`insert into boss_fights (season_id, game_date) values (${season}, '2026-12-09')`;

const s1 = await play(links[0].key, { action: 'state' });
ok(s1.status === 200, 'catch-up resolution ran');
const log = await db`select game_date::text as d, kind, data from event_log where season_id = ${season} order by game_date, seq`;
const f10 = log.find((e) => e.d === '2026-12-10' && e.kind === 'boss_fight')?.data;
const f11 = log.find((e) => e.d === '2026-12-11' && e.kind === 'boss_fight')?.data;
ok(f10 && f10.won === false && f10.teamAvg === 50, 'boss wins when the team average is lower');
ok(log.find((e) => e.d === '2026-12-11' && e.kind === 'day_start')?.data.event === 'drought', 'the next day became a Budget Freeze');
ok(f11 && f11.won === true && f11.participants === 5, 'team wins with a higher average');
const bonusMoves = log.filter((e) => e.d === '2026-12-11' && e.kind === 'move' && e.data.reason === 'boss_bonus');
ok(bonusMoves.length > 0 && bonusMoves.every((m) => m.data.to - m.data.from === 6 && m.data.passive), 'everyone on the board moved 6, passively');
ok(!log.some((e) => e.d === '2026-12-09' && e.kind === 'boss_fight'), 'a fight with no boss score is skipped');
const st = await db`select game_date::text as d, status from boss_fights where season_id = ${season} order by game_date`;
ok(st.map((r) => r.status).join() === 'cancelled,resolved,resolved', 'fight statuses recorded');

// Today, live.
const today = s1.body.today.gameDate;
ok((await admin({ action: 'boss_schedule', date: today })).body.ok, 'host schedules a fight for today');
const ps = await play(links[1].key, { action: 'state' });
ok(ps.body.boss?.bossReady === false && ps.body.boss.played === 0, 'players see the fight, boss not ready yet');
ok((await play(adminKey, { action: 'boss_start' })).status === 200, 'host starts their go');
ok((await play(adminKey, { action: 'boss_submit', clicks: 55 })).status === 409, 'a go submitted early is rejected');
ok((await play(links[1].key, { action: 'boss_start' })).status === 200, 'player starts their go');
console.log('    (waiting 30 seconds for the goes to finish)');
await new Promise((r) => setTimeout(r, 30500));
ok((await play(links[1].key, { action: 'boss_submit', clicks: 9999 })).status === 400, 'auto-clicker speeds are rejected');
ok((await play(adminKey, { action: 'boss_submit', clicks: 55 })).status === 200, 'host sets the boss score');
ok((await play(links[1].key, { action: 'boss_submit', clicks: 61 })).status === 200, 'player score recorded');
ok((await play(links[1].key, { action: 'boss_start' })).status === 409, 'one official go only');
const ps2 = await play(links[2].key, { action: 'state' });
ok(ps2.body.boss.bossReady && ps2.body.boss.played === 1 && ps2.body.boss.teamAvg === 61, 'team average is shown');
ok(!JSON.stringify(ps2.body).includes('boss_clicks') && ps2.body.boss.myScore === null && !('bossClicks' in ps2.body.boss), "boss score stays hidden from players");
const hs = await play(adminKey, { action: 'state' });
ok(hs.body.boss.myScore === 55, 'the host sees their own score');
ok((await admin({ action: 'overview' })).body.bossFights.length === 4, 'host page lists the fights');
console.log('\nAll Boss Fight checks passed');
await db.end();
