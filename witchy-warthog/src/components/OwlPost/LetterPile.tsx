import React from 'react';
import { playSound } from '../../sound/sound';
import { useProfiles } from '../JoinGame/usePlayerNames';
import Envelope from './Envelope';
import { openLetter, useLetters, usePost } from './post';

// The letters that were put aside, on the join page.
const LetterPile: React.FC<{ uid: string }> = ({ uid }) => {
  const { aside, open } = usePost();
  const letters = useLetters(uid).filter(({ key }) => aside.includes(key) && key !== open);
  const profiles = useProfiles(letters.map(letter => letter.from));

  if (letters.length === 0) return null;

  return (
    <section className="owl-pile" aria-label="Your letters">
      <ul>
        {letters.map(({ key, from, kind }) => {
          const name = profiles[from]?.displayName ?? 'A wizard';
          return (
            <li key={key}>
              <button
                type="button"
                aria-label={`Open the ${kind === 'game' ? 'game invite' : 'friend request'} from ${name}`}
                onClick={() => {
                  playSound('letter');
                  openLetter(key);
                }}
              >
                <Envelope kingdomId={profiles[from]?.favoriteKingdom} />
                <span>{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default LetterPile;
