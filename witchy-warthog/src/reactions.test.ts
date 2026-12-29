import { describe, expect, it } from 'vitest';
import { describeReaction, REACTIONS, readReaction, writeReaction } from './reactions';

const names = { ann: 'The Ivory Spire', bob: 'The Azure Arcanum' };

describe('reactions', () => {
  it('reads back every reaction it writes', () => {
    REACTIONS.forEach(reaction => {
      expect(readReaction({ uid: 'ann', text: writeReaction(reaction.kind, 'bob') }, names)).toEqual({ reaction, toId: 'bob' });
    });
  });

  it('leaves ordinary messages alone', () => {
    ['hello', '/hex', '/dance bob', '/hex nobody', '/hex toString', '/hex ann', 'I will /hex bob', '/hex bob now'].forEach(text => {
      expect(readReaction({ uid: 'ann', text }, names)).toBeNull();
    });
  });

  it('says who did what from where the reader sits', () => {
    const [, hex] = REACTIONS;
    expect(describeReaction(hex, 'ann', 'bob', 'ann', names)).toBe('You cast a hex on The Azure Arcanum');
    expect(describeReaction(hex, 'ann', 'bob', 'bob', names)).toBe('The Ivory Spire cast a hex on you');
    expect(describeReaction(hex, 'ann', 'bob', 'cat', names)).toBe('The Ivory Spire cast a hex on The Azure Arcanum');
  });
});
