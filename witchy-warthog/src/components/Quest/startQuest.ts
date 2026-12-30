import { characterById } from '../../ai/characters';
import type { GameOptions, useGameState } from '../../contexts/GameStateContext';
import type { Quest } from '../../quest';

export const startQuest = (
  startSoloGame: ReturnType<typeof useGameState>['startSoloGame'], quest: Quest, options: GameOptions, kingdom: string, displayName?: string,
) => startSoloGame(
  kingdom,
  quest.rivals.map(({ id, difficulty }) => ({ name: characterById(id).name, difficulty })),
  displayName,
  options,
);
