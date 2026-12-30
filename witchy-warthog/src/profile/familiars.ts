// The familiar that keeps a player company on their profile. All but the cat are from the familiar cards.
export const COMPANIONS = [
  { id: 'cat', name: 'Hearth Cat' },
  { id: 'fox', name: 'Summoner Fox' },
  { id: 'owl', name: 'Enchanted Owl' },
  { id: 'serpent', name: 'Transmuted Serpent' },
  { id: 'deer', name: 'Magical Deer' },
  { id: 'wolf', name: 'Spirit Wolf' },
  { id: 'phoenix', name: 'Miracle Phoenix' },
  { id: 'raven', name: 'Undead Raven' },
] as const;

export type Companion = (typeof COMPANIONS)[number];
export type CompanionId = Companion['id'];

// Nothing for players who have not picked one yet.
export const companionOf = (id: string | undefined): Companion | undefined =>
  COMPANIONS.find(companion => companion.id === id);
