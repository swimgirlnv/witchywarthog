import type { DungeonCard, Familiar, GameState, Player, ResourceOptions, Spell, Tower, Wizard } from './contexts/GameStateContext';
import { callName } from './names';
import { REAGENTS, REAGENT_LABELS, reagentBundle } from './cardLists/reagents';
import { trapCards } from './cardLists/dungeon';
import { shuffleArray } from './cardLists/shuffle';
import {
  canCastSpell, canCastTogether, dungeonIsOpen, gainGold, handSize, hasCast, payReagents, reagentTotal, removeCardFromOffer, storageLimit,
} from './rules';
import { familiarGold, largestSchoolCount, ownedCards } from './scoring';
import { foesOf } from './team';

// What the 65 spells do when they are cast, and the choices the active player still has to make.
// Ongoing effects are in rules.ts, and effects that score are in scoring.ts.
// Every function here changes the state it is given, so give it a copy.

export type Prompt =
  // Pick 2 different starting reagents (page 6). Everyone does this before the first turn.
  | { kind: 'start' }
  // Cast one spell after gathering, or any number after a familiar's Gather and Cast (page 13).
  // After casting several at once, passedOver holds the spells the player could have added but didn't.
  | { kind: 'cast'; many: boolean; passedOver?: string[] }
  // A spell that is paid for and takes effect as soon as the ones cast before it are done.
  | { kind: 'effect'; spellId: string }
  // Discard down to the storage limit. Casting comes first (page 13).
  | { kind: 'storage' }
  | { kind: 'dungeon' }
  // Choose a power for a familiar that was not just summoned.
  | { kind: 'familiar'; familiarId: string }
  | { kind: 'spell'; effect: string; name: string }
  // The second half of Swapo: the card to give for the one chosen.
  | { kind: 'swap'; name: string; rivalId: string; cardId: string };

export type FamiliarPowerId = 'scoreSchool' | 'gatherResourcesAndCastSpells' | 'newResearch' | 'enterDungeon';

export type ChoiceCard =
  | { kind: 'wizard'; card: Wizard }
  | { kind: 'tower'; card: Tower }
  | { kind: 'familiar'; card: Familiar }
  | { kind: 'spell'; card: Spell };

export interface Choice {
  id: string;
  label: string;
  detail?: string;
  // Why picking it would be a waste.
  warning?: string;
  card?: ChoiceCard;
  // Carries out the choice and says what happened.
  run: () => string;
}

export interface PromptView {
  prompt: Prompt;
  title: string;
  hint: string;
  choices: Choice[];
  // Set when the player picks reagents instead of one of the choices.
  pick?: { from: ResourceOptions; exactly?: number; inPairs?: boolean; run: (picked: ResourceOptions) => string };
}

const currentPrompt = (state: GameState): Prompt | undefined => state.prompts?.[state.prompts.length - 1];

const ask = (state: GameState, prompt: Prompt) => { state.prompts = [...(state.prompts ?? []), prompt]; };

const heldReagents = ({ resources }: Player): ResourceOptions =>
  Object.fromEntries(REAGENTS.map(reagent => [reagent, resources[reagent]])) as ResourceOptions;

const rivalsOf = foesOf;

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

// A Spell Shield takes the blow for its owner and leaves the game.
const shieldOf = (rival: Player) => rival.spells.find(spell => spell.isCast && spell.effect === 'spellShield');
// Cast shields lie open on the table, so whoever picks a target may know.
const shieldWarning = (rival: Player) => (shieldOf(rival) ? { warning: 'Has a Spell Shield' } : {});
const attack = (rival: Player, effect: () => string) => {
  const shield = shieldOf(rival);
  if (!shield) return effect();
  rival.spells = rival.spells.filter(spell => spell !== shield);
  return `${callName(rival)}'s Spell Shield blocked it.`;
};

// Secret Society sends spells aimed at a wizard to a random one of its owner's.
const wizardHit = (rival: Player, wizard: Wizard) =>
  (hasCast(rival, 'secretSociety') ? shuffleArray(rival.wizards)[0] : wizard);

const without = <T extends { id: string }>(cards: T[], removed: T) => cards.filter(card => card.id !== removed.id);

const cardsOf = (player: Player): ChoiceCard[] => [
  ...player.wizards.map(card => ({ kind: 'wizard' as const, card })),
  ...player.towers.map(card => ({ kind: 'tower' as const, card })),
  ...player.familiars.map(card => ({ kind: 'familiar' as const, card })),
  ...player.spells.map(card => ({ kind: 'spell' as const, card })),
];

const addCard = (player: Player, item: ChoiceCard) => {
  switch (item.kind) {
    case 'wizard': player.wizards.push(item.card); break;
    case 'tower': player.towers.push(item.card); break;
    case 'familiar': player.familiars.push(item.card); break;
    default: player.spells.push({ ...item.card, isCast: false });
  }
};

const removeCard = (player: Player, { kind, card }: ChoiceCard) => {
  switch (kind) {
    case 'wizard': player.wizards = without(player.wizards, card as Wizard); break;
    case 'tower': player.towers = without(player.towers, card as Tower); break;
    case 'familiar': player.familiars = without(player.familiars, card as Familiar); break;
    default: player.spells = without(player.spells, card as Spell);
  }
};

// One choice for each card of a rival that the spell can hit.
const rivalCardChoices = (
  state: GameState, player: Player, kinds: ChoiceCard['kind'][], hit: (rival: Player, item: ChoiceCard) => string,
): Choice[] => rivalsOf(state, player).flatMap(rival => cardsOf(rival)
  .filter(({ kind }) => kinds.includes(kind))
  .map(item => ({
    id: `${rival.id}:${item.card.id}`,
    label: item.card.name,
    detail: `${callName(rival)}'s ${item.kind}`,
    ...shieldWarning(rival),
    card: item,
    run: () => attack(rival, () => hit(rival, item)),
  })));

const destroy = (rival: Player, item: ChoiceCard) => {
  const target: ChoiceCard = item.kind === 'wizard' ? { kind: 'wizard', card: wizardHit(rival, item.card) } : item;
  removeCard(rival, target);
  return `Destroyed ${callName(rival)}'s ${target.card.name}.`;
};

const drawHand = (state: GameState, player: Player) => {
  while (player.resourceCards.length < handSize(player)) {
    if (state.resourceDeck.length === 0) {
      state.resourceDeck = shuffleArray(state.resourceDiscard);
      state.resourceDiscard = [];
    }
    const drawn = state.resourceDeck.pop();
    if (!drawn) return;
    player.resourceCards.push(drawn);
  }
};

// The played card goes to the discard pile and the hand is filled up again (page 9). An empty deck is made from the discards.
export const replaceGatherCard = (state: GameState, player: Player, playedId: string) => {
  state.resourceDiscard.push(...player.resourceCards.filter(card => card.id === playedId));
  player.resourceCards = player.resourceCards.filter(card => card.id !== playedId);
  drawHand(state, player);
};

const enterDungeon = (state: GameState, player: Player) => {
  if (player.obscured) {
    player.obscured = false;
    return 'Obscure hid the way into the dungeon, so nothing was found.';
  }
  const bonus = hasCast(player, 'treasure') ? 2 : 0;
  gainGold(player, bonus);
  delete player.beatenBy;
  player.dungeonHits = 0;
  player.dungeonDrawnThisExpedition = [];
  ask(state, { kind: 'dungeon' });
  return bonus > 0 ? `Entered the dungeon and gained ${bonus} gold.` : 'Entered the dungeon.';
};
export const divineDungeon = enterDungeon;

// Cards are drawn from the end of the array, so the old offer goes to the bottom of the deck.
const drawNewSpellOffer = (state: GameState) => {
  const deck = [...state.spellsOnOffer, ...state.spellDeck];
  state.spellsOnOffer = deck.splice(-4).reverse();
  state.spellDeck = deck;
};

export const familiarPowerIsOpen = (state: GameState, power: FamiliarPowerId) => {
  if (power === 'newResearch') return state.spellDeck.length + state.spellsOnOffer.length > 0;
  if (power === 'enterDungeon') return dungeonIsOpen(state);
  return true;
};

export const FAMILIAR_POWERS: FamiliarPowerId[] = ['scoreSchool', 'gatherResourcesAndCastSpells', 'newResearch', 'enterDungeon'];

// Page 12. The familiar is already one of the player's cards.
export const applyFamiliarPower = (state: GameState, player: Player, familiar: Familiar, power: FamiliarPowerId): string => {
  switch (power) {
    case 'scoreSchool': {
      const gold = familiarGold(player, familiar.power.name);
      gainGold(player, gold);
      return `${familiar.name} scored ${gold} gold from your ${familiar.power.name} cards.`;
    }
    case 'gatherResourcesAndCastSpells': {
      REAGENTS.forEach(reagent => { player.resources[reagent] += familiar.gather[reagent]; });
      ask(state, { kind: 'storage' });
      ask(state, { kind: 'cast', many: true });
      const gathered = REAGENTS.filter(reagent => familiar.gather[reagent] > 0)
        .map(reagent => `${familiar.gather[reagent]} ${REAGENT_LABELS[reagent]}`).join(', ');
      return `${familiar.name} gathered ${gathered}.`;
    }
    case 'newResearch':
      drawNewSpellOffer(state);
      state.pendingResearch = { familiarName: familiar.name };
      return `${familiar.name} revealed new spells. Choose one to keep.`;
    default:
      return `${familiar.name}: ${enterDungeon(state, player)}`;
  }
};

interface CastEffect {
  // Happens straight away.
  onCast?: (state: GameState, player: Player) => string;
  // Needs a choice first.
  hint?: string;
  choices?: (state: GameState, player: Player) => Choice[];
  pick?: (state: GameState, player: Player) => PromptView['pick'];
}

type DeckKey = 'wizardDeck' | 'towerDeck' | 'familiarDeck' | 'spellDeck' | 'dungeonDeck' | 'resourceDeck';
const DECK_LABELS: Record<DeckKey, string> = {
  wizardDeck: 'Wizard', towerDeck: 'Tower', familiarDeck: 'Familiar', spellDeck: 'Spell', dungeonDeck: 'Dungeon', resourceDeck: 'Gather card',
};

const LOOK_AHEAD = 5;
export const START_REAGENTS = 2;

// Scry Wizard, Scry Tower and Scry Familiar. The cards that are not taken stay where they were.
const scry = (kind: 'wizard' | 'tower' | 'familiar', deckKey: 'wizardDeck' | 'towerDeck' | 'familiarDeck'): CastEffect => ({
  hint: `These are the top cards of the ${kind} deck. Take one for free.`,
  choices: (state, player) => (state[deckKey].slice(-LOOK_AHEAD).reverse() as (Wizard | Tower | Familiar)[]).map(card => ({
    id: card.id,
    label: card.name,
    card: { kind, card } as ChoiceCard,
    run: () => {
      state[deckKey] = (state[deckKey] as { id: string }[]).filter(other => other.id !== card.id) as never;
      addCard(player, { kind, card } as ChoiceCard);
      return `Took ${card.name} for free.`;
    },
  })),
});

const DESTROY_CARD: CastEffect = {
  hint: 'Choose the card to destroy.',
  choices: (state, player) => [
    ...rivalCardChoices(state, player, ['wizard', 'tower', 'familiar', 'spell'], destroy),
    ...rivalsOf(state, player).flatMap(rival => rival.dungeonTreasures.filter(card => card.type === 'item').map(item => ({
      id: `${rival.id}:${item.id}`,
      label: item.description,
      detail: `${callName(rival)}'s dungeon item`,
      ...shieldWarning(rival),
      run: () => attack(rival, () => {
        rival.dungeonTreasures = without(rival.dungeonTreasures, item);
        return `Destroyed ${callName(rival)}'s ${item.description}.`;
      }),
    }))),
  ],
};

const CAST_EFFECTS: Record<string, CastEffect> = {
  charm: {
    hint: 'Choose the wizard to take.',
    choices: (state, player) => rivalCardChoices(state, player, ['wizard'], (rival, item) => {
      const wizard = wizardHit(rival, item.card as Wizard);
      rival.wizards = without(rival.wizards, wizard);
      player.wizards.push(wizard);
      return `Took ${wizard.name} from ${callName(rival)}.`;
    }),
  },
  creation: {
    hint: 'Take any one of these cards for free.',
    choices: (state, player) => {
      const take = (item: ChoiceCard, refill: () => void): Choice => ({
        id: item.card.id,
        label: item.card.name,
        card: item,
        run: () => {
          refill();
          addCard(player, item);
          return `Took ${item.card.name} for free.`;
        },
      });
      return [
        ...state.wizardsOnOffer.map(card => take({ kind: 'wizard', card }, () => {
          const { nextOffer, nextDeck } = removeCardFromOffer(state.wizardsOnOffer, state.wizardDeck, card.id);
          Object.assign(state, { wizardsOnOffer: nextOffer, wizardDeck: nextDeck });
        })),
        ...state.towersOnOffer.map(card => take({ kind: 'tower', card }, () => {
          const { nextOffer, nextDeck } = removeCardFromOffer(state.towersOnOffer, state.towerDeck, card.id);
          Object.assign(state, { towersOnOffer: nextOffer, towerDeck: nextDeck });
        })),
        ...state.familiarsOnOffer.map(card => take({ kind: 'familiar', card }, () => {
          const { nextOffer, nextDeck } = removeCardFromOffer(state.familiarsOnOffer, state.familiarDeck, card.id);
          Object.assign(state, { familiarsOnOffer: nextOffer, familiarDeck: nextDeck });
        })),
        ...state.spellsOnOffer.map(card => take({ kind: 'spell', card }, () => {
          const { nextOffer, nextDeck } = removeCardFromOffer(state.spellsOnOffer, state.spellDeck, card.id);
          Object.assign(state, { spellsOnOffer: nextOffer, spellDeck: nextDeck });
        })),
      ];
    },
  },
  crystalBall: {
    onCast: (state, player) => {
      drawHand(state, player);
      return `You now hold ${player.resourceCards.length} gather cards.`;
    },
  },
  demonicPossession: {
    hint: 'Choose the familiar to take. You use it at once.',
    choices: (state, player) => rivalCardChoices(state, player, ['familiar'], (rival, { card }) => {
      rival.familiars = without(rival.familiars, card as Familiar);
      player.familiars.push(card as Familiar);
      ask(state, { kind: 'familiar', familiarId: card.id });
      return `Took ${card.name} from ${callName(rival)}.`;
    }),
  },
  destroyCard: DESTROY_CARD,
  earthquake: {
    hint: 'Choose the tower to destroy.',
    choices: (state, player) => rivalCardChoices(state, player, ['tower'], destroy),
  },
  energyPulse: {
    onCast: state => {
      let destroyed = 0;
      state.players.forEach(owner => {
        const kept = owner.spells.filter(spell => spell.effect !== 'spellShield');
        destroyed += owner.spells.length - kept.length;
        owner.spells = kept;
      });
      return `Destroyed ${plural(destroyed, 'Spell Shield')}.`;
    },
  },
  evolve: {
    hint: 'Choose the familiar that becomes a wizard.',
    choices: (_, player) => player.familiars.map(familiar => ({
      id: familiar.id,
      label: familiar.name,
      card: { kind: 'familiar', card: familiar },
      run: () => {
        const { id, name, description, power, image } = familiar;
        player.familiars = without(player.familiars, familiar);
        player.wizards.push({ id, name, description, power, image });
        return `${name} is now a ${power.name} wizard.`;
      },
    })),
  },
  haste: {
    onCast: state => {
      state.bonusActions = (state.bonusActions ?? 0) + 1;
      return 'You get another action this turn.';
    },
  },
  invisibilityPotion: {
    hint: 'Choose who to steal from, and how many Eye of Newt to pay.',
    choices: (state, player) => rivalsOf(state, player).flatMap(rival => {
      const most = player.resources.eyeOfNewt === 0 ? 0 : Math.max(1, Math.min(player.resources.eyeOfNewt, rival.resources.gold));
      return Array.from({ length: most }, (_, index) => most - index).map(paid => ({
        id: `${rival.id}:${paid}`,
        label: `Steal ${Math.min(paid, rival.resources.gold)} gold from ${callName(rival)}`,
        detail: `Pay ${paid} Eye of Newt`,
        ...shieldWarning(rival),
        run: () => {
          player.resources.eyeOfNewt -= paid;
          return attack(rival, () => {
            const stolen = Math.min(paid, rival.resources.gold);
            rival.resources.gold -= stolen;
            gainGold(player, stolen);
            return `Stole ${stolen} gold from ${callName(rival)}.`;
          });
        },
      }));
    }),
  },
  manaDrain: {
    hint: 'Choose who to steal 15 mana from.',
    choices: (state, player) => rivalsOf(state, player).map(rival => ({
      id: rival.id,
      label: callName(rival),
      detail: 'Steal up to 15 mana',
      ...shieldWarning(rival),
      run: () => attack(rival, () => {
        const stolen = Math.min(15, rival.resources.mana);
        rival.resources.mana -= stolen;
        player.resources.mana += stolen;
        return `Stole ${stolen} mana from ${callName(rival)}.`;
      }),
    })),
  },
  obscure: {
    hint: 'Choose who can\'t get into the dungeon the next time they try.',
    choices: (state, player) => rivalsOf(state, player).map(rival => ({
      id: rival.id,
      label: callName(rival),
      ...shieldWarning(rival),
      run: () => attack(rival, () => {
        rival.obscured = true;
        return `${callName(rival)}'s next trip into the dungeon will fail.`;
      }),
    })),
  },
  rise: {
    hint: 'Choose the familiar to use again.',
    choices: (state, player) => player.familiars.map(familiar => ({
      id: familiar.id,
      label: familiar.name,
      card: { kind: 'familiar', card: familiar },
      run: () => {
        ask(state, { kind: 'familiar', familiarId: familiar.id });
        return `${familiar.name} rose again.`;
      },
    })),
  },
  scribe: {
    hint: 'These are the top spells of the deck. Take one and cast it for free.',
    choices: (state, player) => state.spellDeck.slice(-LOOK_AHEAD).reverse().map(spell => ({
      id: spell.id,
      label: spell.name,
      card: { kind: 'spell', card: spell },
      run: () => {
        state.spellDeck = without(state.spellDeck, spell);
        const taken = { ...spell, isCast: true };
        player.spells.push(taken);
        return `Took ${spell.name} and cast it. ${takeEffect(state, player, taken)}`;
      },
    })),
  },
  scryDungeon: {
    onCast: (state, player) => {
      const seen = state.dungeonDeck.slice(-10);
      const treasures = seen.filter(card => card.type === 'treasure' || card.type === 'item');
      const rest = seen.filter(card => !treasures.includes(card));
      state.dungeonDeck = shuffleArray([...state.dungeonDeck.slice(0, -10), ...rest]);
      return `Looked at ${plural(seen.length, 'dungeon card')} and kept ${keepTreasures(player, treasures)}.`;
    },
  },
  scryFamiliar: scry('familiar', 'familiarDeck'),
  scryTower: scry('tower', 'towerDeck'),
  scryWizard: scry('wizard', 'wizardDeck'),
  swapo: {
    hint: 'Choose the card you want. Next you choose the card to give for it.',
    choices: (state, player) => {
      const kinds: ChoiceCard['kind'][] = [
        ...(player.wizards.length > 0 ? ['wizard' as const] : []), ...(player.towers.length > 0 ? ['tower' as const] : []),
      ];
      return rivalCardChoices(state, player, kinds, (rival, item) => {
        const wanted = item.kind === 'wizard' ? wizardHit(rival, item.card) : item.card;
        ask(state, { kind: 'swap', name: 'Swapo', rivalId: rival.id, cardId: wanted.id });
        return '';
      });
    },
  },
  timeShift: {
    hint: 'Choose the deck that loses its top 5 cards.',
    choices: state => (Object.keys(DECK_LABELS) as DeckKey[]).filter(key => state[key].length > 0).map(key => ({
      id: key,
      label: `${DECK_LABELS[key]} deck`,
      detail: `${plural(state[key].length, 'card')} left`,
      run: () => {
        const removed = Math.min(5, state[key].length);
        state[key] = state[key].slice(0, -5) as never;
        return `Removed ${plural(removed, 'card')} from the ${DECK_LABELS[key].toLowerCase()} deck.`;
      },
    })),
  },
  transmute: {
    hint: 'Pick the reagents to turn into gold. Every 2 give 1 gold.',
    pick: (_, player) => (reagentTotal(player.resources) < 2 ? undefined : {
      from: heldReagents(player),
      inPairs: true,
      run: picked => {
        payReagents(player.resources, picked);
        const gold = reagentTotal(picked) / 2;
        gainGold(player, gold);
        return `Turned ${reagentTotal(picked)} reagents into ${gold} gold.`;
      },
    }),
  },
  trap: {
    onCast: state => {
      const inPlay = [...state.dungeonDeck, ...state.players.flatMap(player => player.dungeonDrawnThisExpedition)];
      const trap = trapCards.find(card => !inPlay.some(other => other.id === card.id));
      if (!trap) return 'Both traps are already in the dungeon.';
      state.dungeonDeck = shuffleArray([...state.dungeonDeck, trap]);
      return 'There is a new trap in the dungeon.';
    },
  },
  // Gold is the only effect, so the school with the most cards is always the best choice and is picked for the player.
  wandTax: {
    onCast: (_, player) => {
      const gold = 2 * largestSchoolCount(ownedCards(player));
      gainGold(player, gold);
      return `Gained ${gold} gold for your largest school.`;
    },
  },
};

// Takes the gold and items, and says what they were.
export const keepTreasures = (player: Player, treasures: DungeonCard[]) => {
  const gold = treasures.reduce((sum, card) => sum + (card.value ?? 0), 0);
  gainGold(player, gold);
  player.dungeonTreasures.push(...treasures);
  const items = treasures.filter(card => card.type === 'item').map(card => card.description);
  return [`${gold} gold`, ...items].join(', ');
};

// Keeps the gold that a spell brings in on its card, for the recap at the end of the game.
const notingGold = (player: Player, spell: Spell | undefined, run: () => string) => {
  const before = player.resources.gold;
  const message = run();
  const gained = player.resources.gold - before;
  if (spell && gained > 0) spell.goldGained = (spell.goldGained ?? 0) + gained;
  return message;
};

// Why casting a spell now would do nothing, or an empty string when it would do something.
// It can still be cast, because a cast spell counts for points and achievements.
export const whyWasted = (state: GameState, player: Player, spell: Pick<Spell, 'effect' | 'cost' | 'isCast'>): string => {
  const rivals = rivalsOf(state, player);
  const noRival = (has: (rival: Player) => boolean, what: string) => (rivals.some(has) ? '' : `No rival has ${what}`);
  switch (spell.effect) {
    case 'charm': return noRival(({ wizards }) => wizards.length > 0, 'a wizard');
    case 'demonicPossession': return noRival(({ familiars }) => familiars.length > 0, 'a familiar');
    case 'earthquake': return noRival(({ towers }) => towers.length > 0, 'a tower');
    case 'destroyCard':
      return noRival(rival => cardsOf(rival).length > 0 || rival.dungeonTreasures.some(({ type }) => type === 'item'), 'a card');
    case 'invisibilityPotion': return noRival(({ resources }) => resources.gold > 0, 'any gold');
    case 'manaDrain': return noRival(({ resources }) => resources.mana > 0, 'any mana');
    case 'swapo':
      if (player.wizards.length + player.towers.length === 0) return 'You have no wizard or tower to swap';
      return noRival(
        ({ wizards, towers }) => (player.wizards.length > 0 && wizards.length > 0) || (player.towers.length > 0 && towers.length > 0),
        'a card of the same kind to swap',
      );
    case 'energyPulse':
      return state.players.some(({ spells }) => spells.some(({ effect }) => effect === 'spellShield')) ? '' : 'Nobody has a Spell Shield';
    case 'evolve':
    case 'rise': return player.familiars.length > 0 ? '' : 'You have no familiar';
    // What it costs is gone by then. A cast one has been paid for.
    case 'transmute':
      return reagentTotal(player.resources) - (spell.isCast ? 0 : reagentTotal(spell.cost)) >= 2 ? '' : 'You need 2 more reagents to turn into gold';
    case 'scryWizard': return state.wizardDeck.length > 0 ? '' : 'The wizard deck is empty';
    case 'scryTower': return state.towerDeck.length > 0 ? '' : 'The tower deck is empty';
    case 'scryFamiliar': return state.familiarDeck.length > 0 ? '' : 'The familiar deck is empty';
    case 'scribe': return state.spellDeck.length > 0 ? '' : 'The spell deck is empty';
    case 'scryDungeon':
    case 'obscure': return dungeonIsOpen(state) ? '' : 'The dungeon has no treasure left';
    default: return '';
  }
};

const takeEffect = (state: GameState, player: Player, spell: Spell): string => {
  const effect = CAST_EFFECTS[spell.effect];
  if (!effect) return '';
  if (effect.onCast) return notingGold(player, spell, () => effect.onCast!(state, player));
  const canChoose = effect.choices ? effect.choices(state, player).length > 0 : Boolean(effect.pick?.(state, player));
  if (!canChoose) {
    const reason = whyWasted(state, player, spell);
    return reason ? `${reason}, so it had no effect.` : 'It had no effect.';
  }
  ask(state, { kind: 'spell', effect: spell.effect, name: spell.name });
  return '';
};

// Trap! brings its own punctuation.
const castText = (names: string[]) =>
  `Cast ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]}.`.replace(/!\.$/, '!');

// Casts several spells at once. All are paid for first, so that the effect of one can't use up what another one costs.
const castSpells = (state: GameState, player: Player, spellIds: string[]): string | null => {
  const spells = spellIds.flatMap(id => player.spells.filter(spell => spell.id === id));
  if (spells.length === 0 || spells.length !== spellIds.length || new Set(spellIds).size !== spellIds.length) return null;
  if (!canCastTogether(player, spells)) return null;
  dropPrompt(state);
  spells.forEach(spell => {
    payReagents(player.resources, spell.cost);
    spell.isCast = true;
  });
  // Asks again only if an effect makes it possible to cast something new.
  ask(state, { kind: 'cast', many: true, passedOver: player.spells.filter(spell => canCastSpell(player, spell)).map(({ id }) => id) });
  [...spells].reverse().forEach(({ id }) => ask(state, { kind: 'effect', spellId: id }));
  return castText(spells.map(({ name }) => name));
};

export const castSpell = (state: GameState, player: Player, spellId: string): string | null => {
  const spell = player.spells.find(candidate => candidate.id === spellId);
  if (!spell || !canCastSpell(player, spell)) return null;
  payReagents(player.resources, spell.cost);
  spell.isCast = true;
  return `${castText([spell.name])} ${takeEffect(state, player, spell)}`.trim();
};

// People pick first, so that nobody waits for the AI players.
const startOrder = (state: GameState) => {
  const seats = state.players.map((_, seat) => seat);
  return [...seats.filter(seat => !state.players[seat].aiDifficulty), ...seats.filter(seat => state.players[seat].aiDifficulty)];
};

export const isPickingStart = (state: GameState) => currentPrompt(state)?.kind === 'start';

// The last step of the setup. Whoever is picking counts as the active player, and then the first player begins.
export const askForStart = (state: GameState): GameState =>
  ({ ...state, currentPlayerIndex: startOrder(state)[0], prompts: [{ kind: 'start' }] });

const takeStart = (state: GameState, player: Player, picked: ResourceOptions) => {
  REAGENTS.forEach(reagent => { player.resources[reagent] += picked[reagent]; });
  const order = startOrder(state);
  const next = order[order.indexOf(state.currentPlayerIndex) + 1];
  state.currentPlayerIndex = next ?? 0;
  if (next !== undefined) ask(state, { kind: 'start' });
  return '';
};

const viewPrompt = (state: GameState, player: Player, prompt: Prompt): PromptView | null => {
  switch (prompt.kind) {
    case 'start':
      return {
        prompt,
        title: 'Pick 2 starting reagents',
        hint: '',
        choices: [],
        pick: { from: reagentBundle(() => 1), exactly: START_REAGENTS, run: picked => takeStart(state, player, picked) },
      };
    case 'cast': {
      const castable = player.spells.filter(spell => canCastSpell(player, spell));
      if (castable.every(({ id }) => prompt.passedOver?.includes(id))) return null;
      return {
        prompt,
        title: 'Cast a spell',
        hint: prompt.many ? 'You can cast as many of your spells as you can pay for.' : 'You can cast one of your spells now.',
        choices: [
          ...castable.map(card => ({
            id: card.id,
            label: card.name,
            warning: whyWasted(state, player, card) || undefined,
            card: { kind: 'spell' as const, card },
            run: () => {
              if (prompt.many) ask(state, prompt);
              return castSpell(state, player, card.id) ?? '';
            },
          })),
          { id: 'skip', label: prompt.many ? 'I\'m done casting' : 'Don\'t cast a spell', run: () => '' },
        ],
      };
    }
    case 'storage': {
      const over = reagentTotal(player.resources) - storageLimit(player);
      if (over <= 0) return null;
      return {
        prompt,
        title: 'Too many reagents',
        hint: `You can store ${storageLimit(player)}. Pick ${over} to put back.`,
        choices: [],
        pick: {
          from: heldReagents(player),
          exactly: over,
          run: picked => {
            payReagents(player.resources, picked);
            return `Put back ${plural(over, 'reagent')}.`;
          },
        },
      };
    }
    case 'effect':
      return null;
    case 'dungeon':
      return { prompt, title: 'Into the dungeon', hint: '', choices: [] };
    case 'familiar': {
      const familiar = player.familiars.find(card => card.id === prompt.familiarId);
      if (!familiar) return null;
      const gathers = reagentTotal(familiar.gather);
      const text: Record<FamiliarPowerId, [string, string]> = {
        scoreSchool: [`Score ${familiar.power.name}`, `Gain ${familiarGold(player, familiar.power.name)} gold for your ${familiar.power.name} cards.`],
        gatherResourcesAndCastSpells: ['Gather and cast', `Take ${gathers} reagents, then cast as many spells as you can pay for.`],
        newResearch: ['New research', 'Replace the 4 spells on offer, then take one for free.'],
        enterDungeon: ['Enter the dungeon', player.obscured ? 'Obscure is on you, so this trip will fail.' : 'Draw cards for treasure and stop when you like.'],
      };
      return {
        prompt,
        title: `Use ${familiar.name}`,
        hint: 'Choose one of its powers.',
        choices: FAMILIAR_POWERS.filter(power => familiarPowerIsOpen(state, power)).map(power => ({
          id: power, label: text[power][0], detail: text[power][1], run: () => applyFamiliarPower(state, player, familiar, power),
        })),
      };
    }
    case 'swap': {
      const rival = state.players.find(other => other.id === prompt.rivalId);
      const wanted = rival && cardsOf(rival).find(({ card }) => card.id === prompt.cardId);
      if (!rival || !wanted) return null;
      return {
        prompt,
        title: 'Swapo',
        hint: `You get ${wanted.card.name} from ${callName(rival)}. Choose what to give for it.`,
        choices: cardsOf(player).filter(({ kind }) => kind === wanted.kind).map(given => ({
          id: given.card.id,
          label: given.card.name,
          card: given,
          run: () => {
            removeCard(rival, wanted);
            removeCard(player, given);
            addCard(player, wanted);
            addCard(rival, given);
            return `Swapped ${given.card.name} for ${callName(rival)}'s ${wanted.card.name}.`;
          },
        })),
      };
    }
    default: {
      const effect = CAST_EFFECTS[prompt.effect];
      const choices = effect?.choices?.(state, player) ?? [];
      const pick = effect?.pick?.(state, player);
      return choices.length > 0 || pick ? { prompt, title: prompt.name, hint: effect.hint ?? '', choices, pick } : null;
    }
  }
};

// What the active player has to decide next, or null when they are free to go on.
export const promptFor = (state: GameState): PromptView | null => {
  const prompt = currentPrompt(state);
  return prompt ? viewPrompt(state, state.players[state.currentPlayerIndex], prompt) : null;
};

const dropPrompt = (state: GameState) => { state.prompts = (state.prompts ?? []).slice(0, -1); };

// Carries out the effects that are next in line and drops the questions that have nothing left to choose.
// Returns what the effects did.
export const settlePrompts = (state: GameState): string[] => {
  const messages: string[] = [];
  for (let prompt = currentPrompt(state); prompt; prompt = currentPrompt(state)) {
    if (prompt.kind === 'effect') {
      // The player still has to choose a researched spell, and the next effect could change the offer.
      if (state.pendingResearch) break;
      dropPrompt(state);
      const { spellId } = prompt;
      const player = state.players[state.currentPlayerIndex];
      const spell = player.spells.find(({ id }) => id === spellId);
      if (spell) messages.push(takeEffect(state, player, spell));
    } else if (promptFor(state)) break;
    else dropPrompt(state);
  }
  return messages.filter(Boolean);
};

export const isInDungeon = (state: GameState) => currentPrompt(state)?.kind === 'dungeon';

export const leaveDungeon = (state: GameState) => {
  dropPrompt(state);
  settlePrompts(state);
};

// Returns what happened, or null when the answer doesn't fit the question.
export const answerPrompt = (state: GameState, answer: { choiceId?: string; spellIds?: string[]; reagents?: ResourceOptions }): string | null => {
  const view = promptFor(state);
  if (!view) return null;
  const player = state.players[state.currentPlayerIndex];
  const { prompt } = view;
  if (answer.spellIds) return prompt.kind === 'cast' && prompt.many ? castSpells(state, player, answer.spellIds) : null;
  const spell = prompt.kind === 'spell'
    ? player.spells.filter(({ isCast, effect, name }) => isCast && effect === prompt.effect && name === prompt.name).pop()
    : undefined;
  if (view.pick) {
    const { from, exactly, inPairs, run } = view.pick;
    const picked = answer.reagents;
    if (!picked || REAGENTS.some(reagent => !Number.isInteger(picked[reagent]) || picked[reagent] < 0 || picked[reagent] > from[reagent])) return null;
    const total = reagentTotal(picked);
    if ((exactly !== undefined && total !== exactly) || (inPairs && total % 2 !== 0)) return null;
    dropPrompt(state);
    return notingGold(player, spell, () => run(picked));
  }
  const choice = view.choices.find(({ id }) => id === answer.choiceId);
  if (!choice) return null;
  dropPrompt(state);
  // The spell that Scribe casts notes its own gold.
  return spell?.effect === 'scribe' ? choice.run() : notingGold(player, spell, choice.run);
};
