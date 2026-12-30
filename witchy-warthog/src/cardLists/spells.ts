import type { ResourceOptions, Spell } from '../contexts/GameStateContext';
import { noReagents, type Reagent } from './reagents';
import { schoolNamed, WILD } from './schools';

// The 65 spell cards of the printed game (rulebook page 5): 61 different spells, four of them with a second copy.
// Names, schools, costs and effects were read from photos of the printed cards in
// https://github.com/keithschaub/lizard-wizard-dashboard (engine/cards/spells_from_pc.json and art/cards).
// The effects are described here in our own words. What each one does is in ../spellEffects.ts.

export const SPELL_RESEARCH_COST = 5;

const IMAGE = 'https://i.imgur.com/XifSj3R.png';

interface SpellFace {
  name: string;
  school: string;
  effect: string;
  description: string;
  cost: Partial<ResourceOptions>;
  duration: Spell['duration'];
  copies?: number;
}

const ongoing = (school: string, effect: string, name: string, cost: Partial<ResourceOptions>, description: string, copies = 1): SpellFace =>
  ({ school, effect, name, cost, description, duration: 'ongoing', copies });
const once = (school: string, effect: string, name: string, cost: Partial<ResourceOptions>, description: string, copies = 1): SpellFace =>
  ({ school, effect, name, cost, description, duration: 'once', copies });

const SHIELD = 'Blocks the next harmful spell a rival casts at you, then leaves the game.';
const DESTROY = 'Destroy any one card a rival owns.';

const SPELL_FACES: SpellFace[] = [
  ongoing('Alchemy', 'crystalBall', 'Crystal Ball', { eyeOfNewt: 3 }, 'Hold 5 gather cards instead of 3.'),
  once('Alchemy', 'evolve', 'Evolve', { eyeOfNewt: 3 }, 'Turn one of your familiars into a wizard of the same school.'),
  once('Alchemy', 'invisibilityPotion', 'Invisibility Potion', {}, 'Pay any number of Eye of Newt. Steal 1 gold for each from one rival.'),
  ongoing('Alchemy', 'masterAlchemist', 'Master Alchemist', { eyeOfNewt: 2, horn: 1 }, '+1 VP for every 2 gold you have at the end.'),
  ongoing('Alchemy', 'powerfulHelper', 'Powerful Helper', { eyeOfNewt: 3 }, 'When a familiar scores a school, gain 1 more gold for each wizard and familiar you own of it.'),
  once('Alchemy', 'scribe', 'Scribe', { eyeOfNewt: 2, mandrake: 1 }, 'Take one of the top 5 spells in the deck and cast it for free.'),
  once('Alchemy', 'spellShield', 'Spell Shield', { eyeOfNewt: 2 }, SHIELD),
  ongoing('Alchemy', 'transform', 'Transform', { eyeOfNewt: 3 }, 'Before you convert, trade 2 of a reagent for 1 of another.'),
  once('Alchemy', 'transmute', 'Transmute', { eyeOfNewt: 2, sulphur: 1 }, 'Turn any number of reagents into gold, 2 for 1.'),

  once('Conjuring', 'creation', 'Creation', { horn: 4 }, 'Take any face-up card on the board for free.'),
  ongoing('Conjuring', 'energyCircle', 'Energy Circle', { horn: 2, toadstool: 2 }, '+5 mana whenever any player summons a familiar.'),
  once('Conjuring', 'manaDrain', 'Mana Drain', { horn: 3, nightshade: 1 }, 'Steal 15 mana from a rival.'),
  ongoing('Conjuring', 'manaLeak', 'Mana Leak', { horn: 3, foxglove: 1 }, '+5 mana whenever any player recruits a wizard.'),
  once('Conjuring', 'spellShield', 'Spell Shield', { horn: 2 }, SHIELD, 2),
  ongoing('Conjuring', 'summonHelper', 'Summon Helper', { horn: 2, mandrake: 1 }, 'Familiars cost you 5 less mana.'),
  ongoing('Conjuring', 'treasure', 'Treasure', { horn: 2, eyeOfNewt: 1 }, '+2 gold each time you enter the dungeon.'),

  ongoing('Druidry', 'adeptConversion', 'Adept Conversion', { toadstool: 2, mandrake: 2 }, 'Convert 2 kinds of reagent at once.'),
  ongoing('Druidry', 'bloom', 'Bloom', { toadstool: 3 }, 'Take 1 extra reagent of your choice when you gather.'),
  once('Druidry', 'earthquake', 'Earthquake', { toadstool: 2, sulphur: 1 }, 'Destroy a rival\'s tower.'),
  ongoing('Druidry', 'energize', 'Energize', { toadstool: 3, foxglove: 1 }, 'Raise a reagent\'s value by 3 before you convert it.'),
  once('Druidry', 'destroyCard', 'Flame Bolt', { toadstool: 2, sulphur: 1 }, DESTROY),
  ongoing('Druidry', 'manaGarden', 'Mana Garden', { toadstool: 2, mandrake: 2 }, '+5 mana whenever you gather.'),
  ongoing('Druidry', 'maximumGather', 'Maximum Gather', { toadstool: 3 }, 'Gather every reagent on the card, not just 3.'),
  once('Druidry', 'obscure', 'Obscure', { toadstool: 2, foxglove: 1 }, 'A rival can\'t get into the dungeon the next time they try.'),
  ongoing('Druidry', 'potentServant', 'Potent Servant', { toadstool: 3 }, '+1 VP for each familiar you own.'),
  ongoing('Druidry', 'rootCellar', 'Root Cellar', { toadstool: 2, sulphur: 1 }, 'Store 10 more reagents.', 2),

  once('Enchantment', 'charm', 'Charm', { mandrake: 3, foxglove: 2 }, 'Take a wizard from a rival.'),
  once('Enchantment', 'haste', 'Haste', { mandrake: 2, toadstool: 1 }, 'Take another action this turn.'),
  ongoing('Enchantment', 'orderOfTheWand', 'Order of the Wand', { mandrake: 3, foxglove: 1 }, '+2 VP for each wizard you own.'),
  ongoing('Enchantment', 'secretSociety', 'Secret Society', { mandrake: 2, sulphur: 1 }, 'Harmful spells aimed at your wizards hit one of them at random.'),
  once('Enchantment', 'spellShield', 'Spell Shield', { mandrake: 2 }, SHIELD),
  ongoing('Enchantment', 'spiritShield', 'Spirit Shield', { mandrake: 2, sulphur: 1 }, 'Survive one more hit on each trip into the dungeon.'),
  once('Enchantment', 'swapo', 'Swapo', { mandrake: 2, sulphur: 2 }, 'Swap one of your wizards or towers for a rival\'s.'),
  once('Enchantment', 'timeShift', 'Time Shift', { mandrake: 2, foxglove: 1 }, 'Remove the top 5 cards of any deck from the game.'),
  once('Enchantment', 'wandTax', 'Wand Tax', { mandrake: 2, eyeOfNewt: 1 }, 'Gain 2 gold for each card you own of one school.'),

  ongoing('Necromancy', 'blockDenizens', 'Block Denizens', { nightshade: 2, foxglove: 1 }, 'Dungeon denizens don\'t hit you. Each gives you 1 gold.'),
  ongoing('Necromancy', 'blockGiant', 'Block Giant', { nightshade: 2, eyeOfNewt: 1 }, 'Giants don\'t hit you. Each gives you 1 gold.'),
  ongoing('Necromancy', 'blockGoblin', 'Block Goblin', { nightshade: 2, horn: 1 }, 'Goblinoids don\'t hit you. Each gives you 1 gold.'),
  ongoing('Necromancy', 'blockUndead', 'Block Undead', { nightshade: 3 }, 'Undead don\'t hit you. Each gives you 1 gold.'),
  ongoing('Necromancy', 'controlUndead', 'Control Undead', { nightshade: 4 }, 'Undead don\'t hit you. Keep each one you meet for 3 VP.'),
  once('Necromancy', 'demonicPossession', 'Demonic Possession', { nightshade: 2, mandrake: 1 }, 'Take a familiar from a rival and use it at once.'),
  once('Necromancy', 'destroyCard', 'Disintegrate', { nightshade: 2, foxglove: 2 }, DESTROY),
  once('Necromancy', 'rise', 'Rise', { nightshade: 2, mandrake: 1 }, 'Use one of your familiars again.'),
  ongoing('Necromancy', 'undying', 'Undying', { nightshade: 2, foxglove: 1, horn: 1 }, '+3 VP for each Necromancy wizard and familiar you own.'),

  once('Sorcery', 'destroyCard', 'Disintegrate', { foxglove: 2, nightshade: 2 }, DESTROY),
  ongoing('Sorcery', 'divination', 'Divination', { foxglove: 2, sulphur: 1 }, 'Enter the dungeon as an action, without a familiar.'),
  once('Sorcery', 'energyPulse', 'Energy Pulse', { foxglove: 3, mandrake: 1 }, 'Destroy every Spell Shield that anyone owns.'),
  once('Sorcery', 'destroyCard', 'Flame Bolt', { foxglove: 2, sulphur: 1 }, DESTROY),
  ongoing('Sorcery', 'hoardMana', 'Hoard Mana', { foxglove: 3, eyeOfNewt: 1 }, '+1 VP for every 7 mana you have at the end.'),
  once('Sorcery', 'scryDungeon', 'Scry Dungeon', { foxglove: 2, nightshade: 1 }, 'Look at the top 10 dungeon cards and keep all the treasure.'),
  once('Sorcery', 'scryFamiliar', 'Scry Familiar', { foxglove: 2, horn: 1 }, 'Take one of the top 5 familiars in the deck for free.'),
  once('Sorcery', 'scryTower', 'Scry Tower', { foxglove: 2, sulphur: 1 }, 'Take one of the top 5 towers in the deck for free.'),
  once('Sorcery', 'scryWizard', 'Scry Wizard', { foxglove: 2, mandrake: 1 }, 'Take one of the top 5 wizards in the deck for free.'),

  ongoing('Thaumaturgy', 'inexpensive', 'Inexpensive', { sulphur: 2, eyeOfNewt: 1 }, 'Towers cost you 1 less gold.'),
  ongoing('Thaumaturgy', 'manaFountain', 'Mana Fountain', { sulphur: 2, foxglove: 2 }, '+5 mana whenever any player builds a tower.'),
  ongoing('Thaumaturgy', 'miracle', 'Miracle', { sulphur: 2, toadstool: 1 }, 'You may swap the two halves of the gather card you play.'),
  ongoing('Thaumaturgy', 'perfectReagent', 'Perfect Reagent', { sulphur: 2, toadstool: 1 }, 'Towers cost you 1 less reagent.'),
  ongoing('Thaumaturgy', 'pulsingTowers', 'Pulsing Towers', { sulphur: 3, toadstool: 1 }, '+1 VP for each tower you own.'),
  once('Thaumaturgy', 'spellShield', 'Spell Shield', { sulphur: 2 }, SHIELD, 2),
  once('Thaumaturgy', 'trap', 'Trap!', { sulphur: 2, mandrake: 1 }, 'Shuffle a trap into the dungeon. It counts as 2 hits.', 2),

  ongoing('Wild', 'archMage', 'Arch-Mage', { mandrake: 1, sulphur: 1, toadstool: 1, horn: 1, nightshade: 1, foxglove: 1, eyeOfNewt: 1 }, '+3 VP for each different wizard school you own. Counts as any school when scoring.'),
];

// The spells with a star at the bottom of the printed card. The rulebook's optional rules (page 15) take them out
// for a game without 'gotcha' moments: they hurt a rival, or only protect against the ones that do.
const STARRED = new Set([
  'charm', 'demonicPossession', 'destroyCard', 'earthquake', 'energyPulse', 'invisibilityPotion', 'manaDrain', 'obscure',
  'secretSociety', 'spellShield', 'swapo',
]);
export const isStarred = (spell: Pick<Spell, 'effect'>) => STARRED.has(spell.effect);

// The one spell without a fixed price: any number of this reagent.
export const variableCost = (spell: Pick<Spell, 'effect'>): Reagent | null =>
  spell.effect === 'invisibilityPotion' ? 'eyeOfNewt' : null;

export const allSpells: Spell[] = SPELL_FACES.flatMap(({ copies = 1, school, cost, ...face }) =>
  Array.from({ length: copies }, (_, copy) => ({
    ...face,
    id: `spell-${face.effect}-${face.name}-${school}-${copy + 1}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    power: school === 'Wild' ? WILD : schoolNamed(school),
    cost: { ...noReagents(), ...cost },
    manaCost: SPELL_RESEARCH_COST,
    isCast: false,
    image: IMAGE,
  })));
