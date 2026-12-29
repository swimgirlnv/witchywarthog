import type { Player } from '../../contexts/GameStateContext';
import type { RecapId, RecapMoment } from '../../recap';
import { kingdomOf } from '../Kingdom/kingdom';
import { art, icon } from '../ui/art';
import { MANA_ICON } from '../ui/gameInfo';

const ICONS: Record<RecapId, string> = {
  spell: icon('research'), run: icon('delve'), turn: icon('build'), bid: icon('recruit'), trade: MANA_ICON, defeat: icon('delve'),
};

export const momentArt = ({ id, image }: RecapMoment) => (image ? art(image) : ICONS[id]);

// Shared pictures leave the game, so they name kingdoms and computer players, never people.
export const publicName = (player: Player, players: Player[]) =>
  (kingdomOf(player.name) || player.aiDifficulty ? player.name : `Player ${players.findIndex(({ id }) => id === player.id) + 1}`);
