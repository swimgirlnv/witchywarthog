import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURIOS } from '../../merchant';
import { POTIONS } from '../../potions';
import { COLLECTIONS, isComplete } from '../../profile/collections';
import { useSpellbook } from '../../profile/hooks';
import { KEEPSAKES, starsOf, wonKeepsakes } from '../../profile/keepsakes';
import { BADGES, earnedBadges } from '../../profile/rewards';
import { SECRETS } from '../../profile/secrets';
import { BOOK_SIZE, collectedIn, collectedTotal, QUEST_CHAPTER } from '../../profile/spellbook';
import type { PlayerStats } from '../../profile/stats';
import type { Profile } from '../../services/profiles';
import { playSound } from '../../sound/sound';
import CurioDrawing from '../Merchant/CurioDrawing';
import Tooltip from '../ui/Tooltip';
import { painted } from '../ui/painted';
import Relic, { CoveredRelic } from './Relic';
import './WizardRoom.css';

const SAYING_MS = 5000;

interface ThingProps {
  name: string;
  about: string;
  // How far along it is, for one that is still to be earned.
  status?: string;
  children: React.ReactNode;
}

const Thing: React.FC<ThingProps> = ({ name, about, status, children }) => (
  <li>
    <Tooltip content={<><strong>{name}</strong><p>{about}</p>{status && <p>{status}</p>}</>}>
      <div className="shelf-thing" tabIndex={0} role="group" aria-label={[name, about, status].filter(Boolean).join('. ')}>{children}</div>
    </Tooltip>
  </li>
);

interface Saying {
  id: string;
  count: number;
  // Where the curiosity stands, from the left in percent, and from the top.
  left: number;
  top: number;
  isOver?: boolean;
}

interface ShelfProps {
  uid: string;
  isOwn: boolean;
  profile: Profile | null;
  stats: PlayerStats;
}

// Everything a player has collected, on one shelf. What is still to be earned stands in the shadows at the end.
const Shelf: React.FC<ShelfProps> = ({ uid, isOwn, profile, stats }) => {
  const { potions = [], curios = {}, secrets = [] } = profile ?? {};
  const { book } = useSpellbook(uid, isOwn);
  const [saying, setSaying] = useState<Saying | null>(null);
  useEffect(() => {
    if (!saying || saying.isOver) return;
    const timer = window.setTimeout(() => setSaying({ ...saying, isOver: true }), SAYING_MS);
    return () => window.clearTimeout(timer);
  }, [saying]);

  const belongings = { stats, potions, curios, book };
  const earned = earnedBadges(stats);
  // Both kinds look the same on the shelf. Only badges give Renown.
  const trophies = [
    ...BADGES.map(badge => ({ ...badge, count: badge.progress(stats), isEarned: earned.includes(badge) })),
    ...COLLECTIONS.map(collection => ({ ...collection, count: collection.progress(belongings), isEarned: isComplete(collection, belongings) })),
  ];
  const won = trophies.filter(({ isEarned }) => isEarned);
  const found = SECRETS.filter(({ id }) => secrets.includes(id));
  const owned = [...wonKeepsakes(stats), ...CURIOS.filter(({ id }) => id in curios)];
  const brewed = POTIONS.filter(({ id }) => potions.includes(id));
  const cards = collectedTotal(book ?? {});
  const quests = collectedIn(book ?? {}, QUEST_CHAPTER.entries);

  const touch = (id: string, { offsetLeft, offsetTop, offsetWidth, offsetParent }: HTMLElement) => {
    playSound('sparkle');
    setSaying({
      id,
      count: saying?.id === id ? saying.count + 1 : 0,
      left: (100 * (offsetLeft + offsetWidth / 2)) / (offsetParent?.clientWidth || 1),
      top: offsetTop,
    });
  };
  const speaker = owned.find(({ id }) => id === saying?.id);

  const counts: [string, number, number][] = [
    ['Trophies', won.length + found.length, trophies.length + SECRETS.length],
    ['Curiosities', owned.length, KEEPSAKES.length + CURIOS.length],
    ['Potions', brewed.length, POTIONS.length],
  ];
  return (
    <section className="hall-panel shelf" aria-label="Shelf">
      <dl className="shelf-counts">
        {counts.map(([label, count, total]) => <div key={label}><dt>{label}</dt><dd>{count} of {total}</dd></div>)}
      </dl>
      <ul>
        <li className="shelf-book">
          <Tooltip content={<><strong>Spellbook</strong><p>{cards} of {BOOK_SIZE} cards</p>{quests > 0 && <p>{quests} of {QUEST_CHAPTER.entries.length} secret quests</p>}</>}>
            <Link to={isOwn ? '/spellbook' : `/spellbook/${uid}`} aria-label={`Spellbook. ${cards} of ${BOOK_SIZE} cards`}>
              <img src={painted('spellbook-closed')} width="468" height="600" alt="" />
              <span aria-hidden="true">{book ? `${cards} / ${BOOK_SIZE}` : '\u00a0'}</span>
            </Link>
          </Tooltip>
        </li>
        {won.map(({ id, name, description }) => <Thing key={id} name={name} about={description}><Relic badgeId={id} isEarned /></Thing>)}
        {found.map(({ id, name, description }) => <Thing key={id} name={name} about={description}><Relic badgeId={id} isEarned /></Thing>)}
        {owned.map(({ id, name, description }) => (
          <li key={id}>
            <Tooltip content={<><strong>{name}</strong><p>{description}</p></>}>
              <button type="button" className="shelf-thing" onClick={event => touch(id, event.currentTarget)} aria-label={`${name}. ${description}`}>
                <span key={saying?.id === id ? saying.count : 'still'} className={saying?.id === id ? 'curio-touched' : undefined}>
                  <CurioDrawing id={id} stars={starsOf(stats)} />
                </span>
              </button>
            </Tooltip>
          </li>
        ))}
        {brewed.map(({ id, name, effect }) => <Thing key={id} name={name} about={effect}><img src={painted(`potion-${id}`)} alt="" /></Thing>)}
        {trophies.filter(({ isEarned }) => !isEarned).map(({ id, name, description, goal, count }) => (
          <Thing key={id} name={name} about={description} status={`${Math.min(count, goal)} / ${goal}`}><Relic badgeId={id} isEarned={false} /></Thing>
        ))}
        {SECRETS.filter(secret => !found.includes(secret)).map(({ id, riddle }) => <Thing key={id} name="Hidden trophy" about={riddle}><CoveredRelic /></Thing>)}
      </ul>
      <p className="curio-saying" role="status" style={saying ? { left: `${saying.left}%`, top: saying.top, translate: `-${saying.left}% -100%` } : undefined}>
        {speaker && saying && !saying.isOver && <span key={`${saying.id} ${saying.count}`}>{speaker.sayings[saying.count % speaker.sayings.length]}</span>}
      </p>
    </section>
  );
};

export default Shelf;
