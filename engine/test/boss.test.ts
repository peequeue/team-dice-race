import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveDay, scriptedRng } from '../../supabase/functions/_shared/engine/index.ts';
import { day, plainBoard, player } from './helpers.ts';

const boss = (bossClicks: number, clicks: number[], minPlayers = 2) => ({
  bossClicks, minPlayers, bonus: 6, scores: clicks.map((c, i) => ({ playerId: 'abcdefgh'[i], clicks: c })),
});
const fight = (r: ReturnType<typeof resolveDay>) => r.log.find((e) => e.kind === 'boss_fight')!.data;

test('Boss Fight: a team average above the boss moves everyone 6, before their roll', () => {
  const r = resolveDay(day([player('a', { position: 10 }), player('b', { position: 20 })], { boss: boss(60, [61, 60]) }), scriptedRng([1, 1]));
  assert.equal(fight(r).won, true);
  assert.equal(fight(r).teamAvg, 60.5);
  assert.deepEqual(r.players.map((p) => p.position), [17, 27]);
  const kinds = r.log.map((e) => e.kind);
  assert.ok(kinds.indexOf('boss_fight') < kinds.indexOf('dice'));
});

test('Boss Fight: the +6 never triggers the square it lands on', () => {
  const squares = plainBoard({ 16: { type: 'trap', payload: { drop: 10, text: 'x' }, revealed: true }, 19: { type: 'normal', revealed: true } });
  const r = resolveDay(day([player('a', { position: 10 })], { squares, boss: boss(50, [70], 1) }), scriptedRng([3]));
  assert.equal(r.players[0].position, 19); // 10 + 6 = 16 (no trap) then rolled 3
  assert.ok(!r.log.some((e) => e.kind === 'trap'));
});

test('Boss Fight: matching the boss is not enough, and nobody moves', () => {
  const r = resolveDay(day([player('a', { position: 10 }), player('b', { position: 20 })], { boss: boss(60, [60, 60]) }), scriptedRng([1, 1]));
  assert.equal(fight(r).won, false);
  assert.deepEqual(r.players.map((p) => p.position), [11, 21]);
});

test('Boss Fight: too few players is a forfeit', () => {
  const r = resolveDay(day([player('a'), player('b')], { boss: boss(10, [99], 5) }), scriptedRng([1, 1]));
  assert.equal(fight(r).forfeit, true);
  assert.equal(fight(r).won, false);
});

test('Boss Fight: Meeting Hell players stay put; the bonus can finish the race', () => {
  const r = resolveDay(day([player('a', { inHell: true }), player('b', { position: 88 })], { boss: boss(10, [50, 50]) }), scriptedRng([2]));
  assert.equal(r.players[0].inHell, true);
  assert.ok(r.players[1].finishedOn);
  assert.equal(r.winnerId, 'b');
});

test('Boss Fight check: that trap does trigger on an ordinary roll', () => {
  const squares = plainBoard({ 16: { type: 'trap', payload: { drop: 10, text: 'x' }, revealed: true } });
  const r = resolveDay(day([player('a', { position: 13 })], { squares }), scriptedRng([3]));
  assert.ok(r.log.some((e) => e.kind === 'trap'));
});
