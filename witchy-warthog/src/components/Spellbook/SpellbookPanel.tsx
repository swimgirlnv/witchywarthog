import React from 'react';
import { Link } from 'react-router-dom';
import { useSpellbook } from '../../profile/hooks';
import { BOOK_SIZE, collectedIn, collectedTotal, QUEST_CHAPTER } from '../../profile/spellbook';
import { painted } from '../ui/painted';
import './Spellbook.css';

// The closed book on the profile page.
const SpellbookPanel: React.FC<{ uid: string; isOwn: boolean }> = ({ uid, isOwn }) => {
  const { book } = useSpellbook(uid, isOwn);
  const quests = collectedIn(book ?? {}, QUEST_CHAPTER.entries);
  return (
    <Link to={isOwn ? '/spellbook' : `/spellbook/${uid}`} className="hall-panel spellbook-panel">
      <img src={painted('spellbook-closed')} width="468" height="600" alt="" />
      <span>
        <strong>Spellbook</strong>
        <span>{book ? `${collectedTotal(book)} of ${BOOK_SIZE} cards` : '\u00a0'}</span>
        {quests > 0 && <span>{quests} of {QUEST_CHAPTER.entries.length} secret quests</span>}
      </span>
    </Link>
  );
};

export default SpellbookPanel;
