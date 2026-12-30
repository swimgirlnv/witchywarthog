import type { RecapId, RecapMoment } from '../../recap';
import { art, icon } from '../ui/art';
import { MANA_ICON } from '../ui/gameInfo';

const ICONS: Record<RecapId, string> = {
  spell: icon('research'), run: icon('delve'), turn: icon('build'), bid: icon('recruit'), trade: MANA_ICON, defeat: icon('delve'),
};

export const momentArt = ({ id, image }: RecapMoment) => (image ? art(image) : ICONS[id]);
