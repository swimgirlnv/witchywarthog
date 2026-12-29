import { REAGENTS, REAGENT_LABELS } from '../../cardLists/reagents';
import { schools } from '../../cardLists/schools';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  points: number;
}

const tile = (id: string, title: string, description: string): Achievement => ({ id, title, description, points: 10 });

// The 20 achievement tiles of the printed game (rulebook page 5). Four are drawn for each game (page 7).
// The rulebook pictures five of them. The full list is from
// https://github.com/keithschaub/lizard-wizard-dashboard (engine/cards/cards.json).
// How each one is met is in ../../scoring.ts.
export const achievementsPool: Achievement[] = [
  ...schools.map(({ id, name }) => tile(`tile-school-${id}`, `5 ${name} cards`, `Own any 5. Uncast spells don't count.`)),
  ...REAGENTS.map(reagent => tile(`tile-reagent-${reagent}`, `7 ${REAGENT_LABELS[reagent]}`, `Hold 7 ${REAGENT_LABELS[reagent]} at once.`)),
  tile('tile-wizards', '5 Wizards', 'Own 5 wizards.'),
  tile('tile-towers', '7 Towers', 'Own 7 towers.'),
  tile('tile-familiars', '7 Familiars', 'Own 7 familiars.'),
  tile('tile-spells', '7 Spells', 'Cast 7 spells.'),
  tile('tile-gold', '10 Gold', 'Have 10 gold.'),
  tile('tile-mana', '100 Mana', 'Have 100 mana.'),
];
