import type { Player, ResourceOptions } from '../../contexts/GameStateContext';
import { art } from './art';
import eyeOfNewtIcon from '../../assets/reagents/eye-of-newt.svg';
import sulphurIcon from '../../assets/reagents/sulphur.svg';
import { REAGENTS, REAGENT_LABELS, TRACK_MAX, type Reagent } from '../../cardLists/reagents';

// Page numbers refer to the official rulebook linked in the README.

export { REAGENTS, TRACK_MAX, type Reagent };

const REAGENT_ICONS: Record<Reagent, string> = {
  mandrake: art('https://i.imgur.com/OBRVBHq.png'),
  eyeOfNewt: eyeOfNewtIcon,
  nightshade: art('https://i.imgur.com/IE7UC04.png'),
  sulphur: sulphurIcon,
  foxglove: art('https://i.imgur.com/Wm2Qha4.png'),
  toadstool: art('https://i.imgur.com/eQyoGQP.png'),
  horn: art('https://i.imgur.com/1zn1W9K.png'),
};

export const REAGENT_INFO = Object.fromEntries(
  REAGENTS.map(reagent => [reagent, { label: REAGENT_LABELS[reagent], icon: REAGENT_ICONS[reagent] }]),
) as Record<Reagent, { label: string; icon: string }>;

export const MANA_ICON = art('https://i.imgur.com/z9Gxixc.png');
export const GOLD_ICON = art('https://i.imgur.com/plvPmY5.png');
export const RESEARCH_COST = 5;

// What each school focuses on is from page 5. Colors are only for telling schools apart.
export const SCHOOLS: Record<string, { color: string; focus: string }> = {
  Conjuring: { color: '#2f6fb5', focus: 'summoning and creation' },
  Sorcery: { color: '#b4342d', focus: 'divination, pyrotechnics and the understanding of magic itself' },
  Alchemy: { color: '#8f6400', focus: 'changing matter (especially into gold) and potions' },
  Enchantment: { color: '#b03a83', focus: 'charms, dazzles, sleep spells and other mind control' },
  Druidry: { color: '#2f7a3d', focus: 'the magics of nature' },
  Thaumaturgy: { color: '#0f7a7d', focus: 'machines, traps, engines and mechanical devices' },
  Necromancy: { color: '#5d4a9c', focus: 'the dark magics of death and the undead' },
};

export const schoolColor = (school: string) => SCHOOLS[school]?.color ?? '#5b5270';

export const reagentEntries = (bundle: Record<string, number>) =>
  REAGENTS.filter(reagent => bundle[reagent] > 0).map(reagent => [reagent, bundle[reagent]] as const);

export const formatReagents = (bundle: Record<string, number>) =>
  reagentEntries(bundle).map(([reagent, amount]) => `${amount} ${REAGENT_INFO[reagent].label}`).join(', ');

export const reagentTotal = (bundle: Record<string, number>) =>
  REAGENTS.reduce((total, reagent) => total + bundle[reagent], 0);

export const storageLimit = (player: Player) => 10 + player.towers.length;

export const addReagents = (have: Record<string, number>, bundle: Record<string, number>, times = 1) =>
  Object.fromEntries(REAGENTS.map(reagent => [reagent, have[reagent] + times * bundle[reagent]])) as ResourceOptions;

// "2 Horn, 1 Mandrake" for what is still needed, or an empty string when the cost can be paid.
export const missingReagents = (have: Record<string, number>, cost: Record<string, number>) =>
  formatReagents(
    Object.fromEntries(REAGENTS.map(reagent => [reagent, Math.max(0, cost[reagent] - have[reagent])])),
  );
