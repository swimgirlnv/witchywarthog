import React from 'react';
import { Link } from 'react-router-dom';
import { useSpellbook } from '../../profile/hooks';
import { addedSince } from '../../profile/spellbook';
import { painted } from '../ui/painted';
import './Spellbook.css';

// On the game over screen: how many cards this game added to the player's spellbook.
const NewPages: React.FC<{ uid: string; since?: number }> = ({ uid, since }) => {
  const { book } = useSpellbook(uid, true);
  const added = book && since ? addedSince(book, since) : 0;
  if (added === 0) return null;
  return (
    <Link to="/spellbook" className="spellbook-added">
      <img src={painted('spellbook-closed')} alt="" />
      {added === 1 ? '1 new card in your spellbook' : `${added} new cards in your spellbook`}
    </Link>
  );
};

export default NewPages;
