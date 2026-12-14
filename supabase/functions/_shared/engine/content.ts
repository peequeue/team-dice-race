// Display names and flavour text. Kept in the engine so the replay and the
// server agree. Australian English, no em dashes.
import type { DecisionOption, PowerUp } from './types.ts';

export const POWERUP_NAMES: Record<PowerUp, string> = {
  double_dice: 'All FY KPIs Met!',
  shield: 'Time in lieu',
  lucky_roll: 'Ctrl+Z',
  swap: 'Hot Desk Swap',
};

export const POWERUP_TEXT: Record<PowerUp, string> = {
  double_dice: "Play it at lock-in. Roll 2 dice and add them. Sixes don't roll again, so there's no Meeting Hell risk.",
  shield: "Automatic. Blocks the next trap door you land on, then it's used up.",
  lucky_roll: "Play it at lock-in. If you roll a 1 or 2, it's rerolled. It's used up even if you roll 3 or more.",
  swap: "Play it at lock-in. After you move, you swap squares with the player just ahead of you.",
};

export const DECISION_NAMES: Record<DecisionOption, string> = {
  two_up: 'Two-Up',
  wyr: '1:1 time',
  book_truck: 'Work From Home',
  consignment: 'Submitted project to PRC',
  devils_deal: "Devil's Deal",
};

export const DECISION_TEXT: Record<DecisionOption, string> = {
  two_up: "Call heads or tails. Right: move forward twice the roll that brought you here. Wrong: go back the same amount.",
  wyr: "In your 1:1, guess which way the boss answered a this-or-that question. Right: a random player ahead of you goes back 3. Wrong: you go back 2.",
  book_truck: "Move exactly 4 instead of rolling. No sixes, so no Meeting Hell risk.",
  consignment: "Approved 2 times in 3: you get a power-up, or move forward 3 if you already hold one. Sent back for rework: your next 2 rolls are halved, rounding up.",
  devils_deal: "Move forward 10 straight away. The catch: for the rest of the season, 2 sixes in a row send you to Meeting Hell instead of 3.",
};

export const CURSE_TEXT = {
  lame_steer: 'Sent back for rework: next two rolls will be halved (rounded up)',
};
