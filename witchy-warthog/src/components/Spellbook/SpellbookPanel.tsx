import React from 'react';
import { Link } from 'react-router-dom';
import { useSpellbook } from '../../profile/hooks';
import { BOOK_SIZE, collectedTotal } from '../../profile/spellbook';
import { painted } from '../ui/painted';
import './Spellbook.css';

// The closed book on the profile page.
const SpellbookPanel: React.FC<{ uid: string; isOwn: boolean }> = ({ uid, isOwn }) => {
  const { book } = useSpellbook(uid, isOwn);
  return (
    <Link to={isOwn ? '/spellbook' : `/spellbook/${uid}`} className="hall-panel spellbook-panel">
      <img src={painted('spellbook-closed')} width="468" height="600" alt="" />
      <span>
        <strong>Spellbook</strong>
        <span>{book ? `${collectedTotal(book)} of ${BOOK_SIZE} cards` : '\u00a0'}</span>
      </span>
    </Link>
  );
};

export default SpellbookPanel;
