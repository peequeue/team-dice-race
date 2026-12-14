// "Your result": a plain summary of one resolved day for one player, built only from the
// day's resolved event log (never re-rolled, never inferred from the final square alone).
// It includes things other players did to you during their turns (1:1 time, desk swaps)
// and team results (Boss Fight).
import { POWERUP_NAMES } from './replay.js';

const where = (pos, size) => (pos === -1 ? 'Meeting Hell' : pos > size ? 'Long Service Leave' : pos <= 0 ? 'reception' : `square ${pos}`);
const Where = (pos, size) => { const w = where(pos, size); return w[0].toUpperCase() + w.slice(1); };

/**
 * @param log resolved events [{kind, playerId, data}]
 * @param meId the viewer's player id
 * @param nick {playerId: nickname}
 * @param size board size
 * @returns {start, end, headline, short, lines[]} or null if the viewer isn't in the log
 */
export function buildRecap(log, meId, nick, size) {
  if (!meId || !log?.length) return null;
  const start = log.find((e) => e.kind === 'day_start')?.data.positions?.[meId];
  const endPos = log.find((e) => e.kind === 'day_end')?.data.positions?.[meId];
  if (start === undefined || endPos === undefined) return null;
  const name = (id) => nick[id] ?? 'Someone';
  const lines = [];
  let current = null;
  let lastDice = null;
  for (const e of log) {
    const d = e.data ?? {};
    if (e.kind === 'turn_start') current = e.playerId;
    if (e.kind === 'boss_fight') {
      if (d.cancelled) continue;
      lines.push(d.won ? `Boss Fight won! Everyone moved forward ${d.bonus}.` : 'The Boss won the Boss Fight, so the next game day is a Budget Freeze.');
      continue;
    }
    // things other players did to you
    if (e.playerId !== meId) {
      if (e.kind === 'wyr' && d.correct && d.targetId === meId) lines.push(`${name(e.playerId)} guessed right in 1:1 time. You were picked at random from the players ahead and moved back 3.`);
      if (e.kind === 'swap' && d.targetId === meId) lines.push(`${name(e.playerId)} played Hot Desk Swap and took your desk. You moved to square ${d.from}.`);
      continue;
    }
    switch (e.kind) {
      case 'turn_start': if (!d.manual) lines.push("You didn't lock in, so your turn rolled automatically."); break;
      case 'decision': if (d.choice === 'pass' && d.auto) lines.push('Your pending decision counted as Pass.'); break;
      case 'two_up': lines.push(`Two-Up: you called ${d.call} and it came up ${d.heads ? 'heads' : 'tails'}. ${d.won ? 'Forward' : 'Back'} ${d.amount}.`); break;
      case 'wyr': {
        const opt = (k) => (k === 'a' ? d.optionA : d.optionB);
        if (d.correct) lines.push(d.targetId ? `1:1 time: you and the boss both picked ${opt(d.answer)}. ${name(d.targetId)} was picked at random and moved back 3.` : `1:1 time: you guessed right, but nobody was ahead of you.`);
        else lines.push(`1:1 time: you ${d.pick ? `picked ${opt(d.pick)}` : "didn't pick an answer"}, the boss picked ${opt(d.answer)}. Back 2.`);
        break;
      }
      case 'consignment': lines.push(d.result === 'powerup' ? 'The PRC approved your project.' : 'The PRC sent your project back for rework. Your next 2 rolls are halved, rounding up.'); break;
      case 'devils_deal': lines.push("Devil's Deal: forward 10. From now on, 2 sixes in a row send you to Meeting Hell."); break;
      case 'book_truck': lines.push('You worked from home: exactly 4 squares, no dice.'); break;
      case 'glass_ceiling': lines.push('Still waiting on industry, so no move today.'); break;
      case 'cpi_roll': lines.push('Agreed in principle: exactly 4 squares, no dice.'); break;
      case 'powerup_used': if (d.powerup !== 'swap') lines.push(`You played ${POWERUP_NAMES[d.powerup]}.`); break;
      case 'dice':
        if (d.total === null) break; // Meeting Hell: reported below
        lastDice = d;
        lines.push(`You rolled ${d.dice.length === 1 ? `a ${d.dice[0]}` : d.dice.join(', then ')}${d.double ? ' (two dice)' : ''}${d.lucky ? `, after Ctrl+Z undid a ${d.luckyFrom}` : ''}.${d.total !== d.dice.reduce((s, x) => s + x, 0) ? ` Today's event made it ${d.total}.` : ''}`);
        break;
      case 'curse': lines.push(`Rework halved your ${d.before} to ${d.after}.`); break;
      case 'hell_sent': lines.push(`${d.sixes} sixes in a row: your move was cancelled and you were dragged into Meeting Hell.`); break;
      case 'hell_roll': lines.push(d.escaped ? 'You rolled the 6 you needed and escaped Meeting Hell, back to square 1.' : `You rolled a ${d.die} in Meeting Hell. You need a 6 to get out.`); break;
      case 'move':
        if (d.reason === 'consignment_bonus') lines.push('Your hands were already full, so it was 3 bonus squares instead.');
        if (d.reason === 'bonus_roll' || d.reason === 'streak_bonus') { /* reported with its own event */ }
        break;
      case 'trap':
        lines.push(d.effect ? `Trap door on square ${d.idx}: consult with industry. Your next roll won't move you.` : `Trap door on square ${d.idx}: ${d.text}. Back ${d.drop}.`);
        break;
      case 'shield_block': lines.push(`Time in lieu blocked a trap door on square ${d.idx}.`); break;
      case 'trap_shut': lines.push(`Change Freeze kept the trap door on square ${d.idx} shut.`); break;
      case 'boost':
        lines.push(d.effect === 'cpi' ? `Agreed in principle on square ${d.idx}. Your next roll is exactly 4.` : `Good surprise on square ${d.idx}: ${d.text}. Forward ${d.gain}.`);
        break;
      case 'survey': lines.push(d.positive ? `Engagement survey: great result. Forward ${d.amount}.` : `Engagement survey: poor result. Back ${d.amount}.`); break;
      case 'powerup_gain': lines.push(`You picked up ${POWERUP_NAMES[d.powerup]}${d.source === 'streak' ? ' as a streak reward' : d.source === 'consignment' ? ' from the PRC' : ''}.`); break;
      case 'powerup_full': if (d.source === 'square') lines.push("You landed on a power-up square, but you're already holding one."); break;
      case 'swap': lines.push(d.targetId ? `Hot Desk Swap: you swapped desks with ${name(d.targetId)}.` : 'Hot Desk Swap: nobody was ahead of you to swap with.'); break;
      case 'decision_offer': lines.push('You landed on a decision square. Choose next time you lock in.'); break;
      case 'streak_reward': lines.push(`${d.streak} lock-ins in a row: streak reward.`); break;
      case 'bonus_roll': lines.push(`A bonus roll from the host: ${d.die} more.`); break;
      case 'finish': lines.push(d.winner ? 'You made it to Long Service Leave first. You win the season!' : "You're off on Long Service Leave."); break;
    }
  }
  void lastDice;
  let headline;
  let short;
  if (start === -1 && endPos === -1) { headline = 'Still in Meeting Hell'; short = 'still in Meeting Hell'; }
  else if (endPos === -1) { headline = `${Where(start, size)} → Meeting Hell`; short = 'into Meeting Hell'; }
  else if (start === -1) { headline = `Meeting Hell → ${where(endPos, size)}`; short = `out, on ${where(endPos, size)}`; }
  else {
    const net = Math.min(endPos, size + 1) - start;
    const move = net > 0 ? `Forward ${net}` : net < 0 ? `Back ${-net}` : 'No change';
    headline = `${Where(start, size)} → ${where(endPos, size)} · ${move}`;
    short = endPos > size ? 'Long Service Leave!' : `square ${endPos} (${net > 0 ? `+${net}` : net})`;
  }
  return { start, end: endPos, headline, short, lines };
}
