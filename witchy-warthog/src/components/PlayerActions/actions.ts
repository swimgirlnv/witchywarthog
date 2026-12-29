export type ActionType =
  | 'gatherResources'
  | 'convertResourcesToMana'
  | 'recruitWizard'
  | 'researchSpell'
  | 'createTower'
  | 'summonFamiliar';

// The six actions of the rulebook. The spell Divination adds one more, see ActionBar.

export interface ChosenAction {
  type: ActionType;
  // Set when the player started from a card on the board.
  cardId?: string;
}

export const ACTIONS: { type: ActionType; icon: string; label: string; cost: string; help: string }[] = [
  { type: 'gatherResources', icon: '🌿', label: 'Gather', cost: 'Free', help: 'Play one of your gather cards. Take 3 of the reagents it shows and raise the values it lists. Then you can cast one spell.' },
  { type: 'convertResourcesToMana', icon: '✨', label: 'Convert', cost: 'Reagents to mana', help: 'Turn in any number of one reagent for its current value in mana each. Its value then drops by 1 for each one you turned in.' },
  { type: 'recruitWizard', icon: '🧙', label: 'Recruit', cost: 'Bid mana', help: 'Start a duel for one of the wizards on offer. Everyone can bid mana, and the highest bid wins. Wizards score best next to a tower of the same school.' },
  { type: 'researchSpell', icon: '📜', label: 'Research', cost: '5 mana', help: 'Take one of the spells on offer. You can cast it straight away if you have the reagents.' },
  { type: 'createTower', icon: '🏰', label: 'Build', cost: 'Gold or reagents', help: 'Buy the tower on offer. Each tower also lets you store 1 more reagent.' },
  { type: 'summonFamiliar', icon: '🦎', label: 'Summon', cost: 'Mana', help: 'Buy a familiar and use it at once: score a school, gather and cast, research new spells, or enter the dungeon.' },
];
