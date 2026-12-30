import { describe, expect, it, vi } from 'vitest';

vi.mock('../services/gameRooms', () => ({ subscribeToRoom: vi.fn(), updateRoomGameState: vi.fn() }));

import { buildInitialGameState } from '../contexts/GameStateContext';
import { dungeonCards } from '../cardLists/dungeon';
import { allFamiliars } from '../cardLists/familiars';
import { allSpells } from '../cardLists/spells';
import { allTowers } from '../cardLists/towers';
import { allWizards } from '../cardLists/wizards';
import { art } from '../components/ui/art';
import { BOOK_SIZE, CARDS_PER_PAGE, CHAPTERS, PAGES, addedSince, collectedTotal, firstPageOf, playedCards } from './spellbook';

const player = () => buildInitialGameState([{ uid: 'p0', name: 'Azure' }]).players[0];

describe('the spellbook', () => {
  it('has one place for every different card', () => {
    const sizes = Object.fromEntries(CHAPTERS.map(({ id, entries }) => [id, entries.length]));
    expect(sizes).toMatchObject({ wizards: 21, towers: 22, treasures: 10, wild: 1 });
    // 61 spells and 7 familiars, plus the ones above.
    expect(BOOK_SIZE).toBe(121);
    expect(CHAPTERS.flatMap(({ entries }) => entries)).toHaveLength(BOOK_SIZE);
  });

  it('starts every chapter on a left page', () => {
    expect(PAGES.length % 2).toBe(0);
    CHAPTERS.forEach(({ id }) => expect(firstPageOf(id) % 2).toBe(0));
    PAGES.forEach(page => { if (page.kind === 'cards') expect(page.entries.length).toBeLessThanOrEqual(CARDS_PER_PAGE); });
  });

  it('has a place for whatever a player can end up with', () => {
    const everything = {
      ...player(), spells: allSpells.map(spell => ({ ...spell, isCast: true })), wizards: allWizards, towers: allTowers,
      familiars: allFamiliars, dungeonTreasures: dungeonCards,
    };
    const ids = playedCards(everything);
    expect(ids).toHaveLength(BOOK_SIZE);
    expect(collectedTotal(Object.fromEntries(ids.map(id => [id, 1])))).toBe(BOOK_SIZE);
  });

  it('leaves out spells that were not cast, gold and unknown cards', () => {
    const { wizards, ...rest } = player();
    expect(playedCards({
      ...rest,
      wizards: [...wizards, { ...allWizards[0], name: 'Forgotten Wizard' }],
      spells: [{ ...allSpells[0], isCast: false }],
      dungeonTreasures: dungeonCards.filter(card => card.type === 'treasure'),
    })).toEqual([]);
  });

  it('counts what was added after a moment', () => {
    const [first, second] = CHAPTERS[0].entries;
    expect(addedSince({ [first.id]: 5, [second.id]: 9, unknown: 9 }, 5)).toBe(1);
  });

  it('has a small copy of every picture', () => {
    CHAPTERS.flatMap(({ entries }) => entries).filter(({ kind }) => kind !== 'spell')
      .forEach(({ card }) => expect(art((card as { image: string }).image)).not.toMatch(/^https/));
  });
});
