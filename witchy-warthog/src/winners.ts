import type { GameState } from './contexts/GameStateContext';
import { callName } from './names';
import { calculateFinalScores } from './scoring';
import { isQueen, isTeamGame } from './team';

const listed = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

// Who won a finished game, in one sentence.
export const winnersLine = (state: GameState) => {
  const winners = calculateFinalScores(state).filter(({ rank }) => rank === 1).map(({ player }) => player);
  if (isTeamGame(state) && winners.some(isQueen)) return 'Queen Glitterhoof keeps the hat!';
  const names = listed(winners.map(callName));
  if (isTeamGame(state)) return `${names} beat Queen Glitterhoof!`;
  return `${names} ${winners.length > 1 ? 'win' : 'wins'}!`;
};
