import type { Moment, Progress } from '../progress';
import { playSound } from './sound';
import type { SoundName } from './synth';

// Which sound goes with what happened in the game.

const RIVAL_VOLUME = 0.45;

const momentSound = (moment: Moment): SoundName => {
  if (moment.kind === 'cast') return moment.spell.power.name.toLowerCase() as SoundName;
  return moment.kind;
};

// In step with the effects on the board, which come one after another.
export const playMomentSounds = (moments: Moment[], viewerId: string | null, betweenMs: number) => moments.forEach((moment, index) => {
  const isRival = viewerId !== null && moment.playerId !== viewerId;
  playSound(momentSound(moment), isRival ? RIVAL_VOLUME : 1, index * betweenMs);
});

// The chime also reaches players who are looking at another tab, so that they know to come back.
export const playTurnSound = ({ finalRound, turn }: Progress, viewerId: string | null) => {
  if (finalRound) playSound('finalRound');
  else if (turn && turn.fromId !== turn.toId && (!viewerId || turn.toId === viewerId)) playSound('turn');
};
