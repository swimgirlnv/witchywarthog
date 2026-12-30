import React from 'react';
import { Link } from 'react-router-dom';
import { collectionOf, isComplete, type Collection } from '../../profile/collections';
import { useSpellbook } from '../../profile/hooks';
import { addedSince, QUEST_CHAPTER } from '../../profile/spellbook';
import { emptyStats } from '../../profile/stats';
import { painted } from '../ui/painted';
import TrophyWon from '../WizardRoom/TrophyWon';
import './Spellbook.css';

// On the game over screen: what this game added to the player's spellbook.
const NewPages: React.FC<{ uid: string; since?: number }> = ({ uid, since }) => {
  const { book } = useSpellbook(uid, true);
  if (!book || !since) return null;
  const cards = addedSince(book, since);
  const quests = addedSince(book, since, [QUEST_CHAPTER]);
  if (cards + quests === 0) return null;
  const added = [
    ...(cards > 0 ? [cards === 1 ? '1 new card' : `${cards} new cards`] : []),
    ...(quests > 0 ? ['a secret quest'] : []),
  ].join(' and ');
  const isFinished = (id: Collection['id']) => isComplete(collectionOf(id), { stats: emptyStats(), book });
  return (
    <>
      <Link to="/spellbook" className="spellbook-added">
        <img src={painted('spellbook-closed')} alt="" />
        {`${added.charAt(0).toUpperCase()}${added.slice(1)} in your spellbook`}
      </Link>
      {cards > 0 && isFinished('all-cards') && <TrophyWon id="all-cards" />}
      {quests > 0 && isFinished('all-quests') && <TrophyWon id="all-quests" />}
    </>
  );
};

export default NewPages;
