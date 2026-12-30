import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import bramble from '../../assets/rivals/bramble.webp';
import pip from '../../assets/rivals/pip.webp';
import { loadDailyGame } from '../../contexts/GameStateContext';
import { dateName } from '../../holidays';
import { potionOf } from '../../potions';
import { useDailyEntry, useToday } from '../Daily/hooks';
import { useHoliday, useWonHolidays } from '../Holiday/hooks';
import { useActivePotion } from '../Potions/activePotion';
import BrewDialog from '../Potions/BrewDialog';
import Dialog from '../ui/Dialog';
import { painted } from '../ui/painted';
import Relic from '../WizardRoom/Relic';
import './VillageWays.css';

// A thing in the village with its name on a plank under it. Leads to a page, or opens a window.
interface WayProps {
  picture: React.ReactNode;
  name: string;
  // What is new about it, in a word or two.
  note?: string | false;
  to?: string;
  onOpen?: () => void;
}

const Way: React.FC<WayProps> = ({ picture, name, note, to, onOpen }) => {
  const inside = (
    <>
      <span className="way-picture" aria-hidden="true">{picture}</span>
      <span className="way-plank"><strong>{name}</strong>{note && <small>{note}</small>}</span>
    </>
  );
  return (
    <li>
      {to
        ? <Link className="way" to={to}>{inside}</Link>
        : <button type="button" className="way" aria-haspopup="dialog" onClick={onOpen}>{inside}</button>}
    </li>
  );
};

const DailyWay: React.FC<{ uid: string }> = ({ uid }) => {
  const today = useToday();
  const { entry } = useDailyEntry(today, uid);
  const saved = loadDailyGame();
  const isPlaying = saved?.daily?.day === today && saved.daily.uid === uid && !saved.gameEnded;
  const note = typeof entry?.score === 'number' ? `${entry.score} VP` : isPlaying && 'Your game is waiting';
  return <Way picture={<Relic badgeId="daily-win" isEarned />} name="Daily challenge" note={note} to="/daily" />;
};

const HolidayWay: React.FC<{ uid: string }> = ({ uid }) => {
  const holiday = useHoliday();
  const { won } = useWonHolidays(uid);
  if (!holiday) return null;
  const note = won?.includes(holiday.id) ? 'Won' : `Until ${dateName(holiday.to)}`;
  return <Way picture={<Relic badgeId={`holiday-${holiday.id}`} isEarned />} name={holiday.name} note={note} to="/holiday" />;
};

const PotionWay: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => {
  const [isOpen, setIsOpen] = useState(false);
  const active = useActivePotion();
  return (
    <>
      <Way
        picture={<img src={painted(`potion-${active?.id ?? 'frog'}`)} alt="" />}
        name="Potions"
        note={active && potionOf(active.id)?.name}
        onOpen={() => setIsOpen(true)}
      />
      {isOpen && <BrewDialog uid={uid} isStill={isStill} onClose={() => setIsOpen(false)} />}
    </>
  );
};

const SoloWay: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Way picture={<Relic badgeId="wizards-50" isEarned />} name="Play solo" onOpen={() => setIsOpen(true)} />
      {isOpen && (
        <Dialog title="Play solo" size="small" behind="village" onClose={() => setIsOpen(false)}>
          <nav className="solo-doors" aria-label="Solo games">
            <Link to="/story"><Relic badgeId="campaign" isEarned /><span><strong>The Stolen Hat</strong>A story in ten chapters</span></Link>
            <Link to="/solo"><img src={bramble} alt="" /><span><strong>Solo game</strong>1 to 5 AI rivals</span></Link>
            <Link to="/first-game"><img src={pip} alt="" /><span><strong>First game</strong>Learn with Pip</span></Link>
          </nav>
        </Dialog>
      )}
    </>
  );
};

// Everything on the join page besides joining and creating a game.
const VillageWays: React.FC<{ uid: string | null; isStill: boolean }> = ({ uid, isStill }) => (
  <ul className={`village-ways ${isStill ? 'still' : ''}`}>
    <SoloWay />
    {uid && <DailyWay uid={uid} />}
    {uid && <HolidayWay uid={uid} />}
    {uid && <PotionWay uid={uid} isStill={isStill} />}
  </ul>
);

export default VillageWays;
