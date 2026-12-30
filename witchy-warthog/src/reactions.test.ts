import { describe, expect, it } from 'vitest';
import { describeReaction, REACTIONS, readReaction, TABLE_REACTIONS, writeReaction, writeTableReaction } from './reactions';

const names = { ann: 'The Ivory Spire', bob: 'The Azure Arcanum' };

describe('reactions', () => {
  it('reads back every reaction it writes', () => {
    REACTIONS.forEach(reaction => {
      expect(readReaction({ uid: 'ann', text: writeReaction(reaction.kind, 'bob') }, names)).toEqual({ reaction, toId: 'bob' });
    });
  });

  it('reads back reactions for everyone', () => {
    TABLE_REACTIONS.forEach(reaction => {
      const found = readReaction({ uid: 'ann', text: writeTableReaction(reaction.kind) }, names);
      expect(found).toEqual({ reaction, toId: null });
    });
    const cheer = { reaction: TABLE_REACTIONS[0], toId: null };
    expect(describeReaction(cheer, 'ann', 'ann', names)).toBe('You cheered');
    expect(describeReaction(cheer, 'ann', 'bob', names)).toBe('The Ivory Spire cheered');
  });

  it('leaves ordinary messages alone', () => {
    ['hello', 'cheer', '/cheer up', '/hex', '/dance bob', '/hex nobody', '/hex toString', '/hex ann', 'I will /hex bob', '/hex bob now'].forEach(text => {
      expect(readReaction({ uid: 'ann', text }, names)).toBeNull();
    });
  });

  it('says who did what from where the reader sits', () => {
    const hex = { reaction: REACTIONS[1], toId: 'bob' };
    expect(describeReaction(hex, 'ann', 'ann', names)).toBe('You cast a hex on The Azure Arcanum');
    expect(describeReaction(hex, 'ann', 'bob', names)).toBe('The Ivory Spire cast a hex on you');
    expect(describeReaction(hex, 'ann', 'cat', names)).toBe('The Ivory Spire cast a hex on The Azure Arcanum');
  });
});
