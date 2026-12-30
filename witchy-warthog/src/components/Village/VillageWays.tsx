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
import Cauldron from './Cauldron';
import NoticeBoard from './NoticeBoard';
import { Way } from './Way';
import './VillageWays.css';

const DailyWay: React.FC<{ uid: string }> = ({ uid }) => {
  const today = useToday();
  const { entry } = useDailyEntry(today, uid);
  const saved = loadDailyGame();
  const isPlaying = saved?.daily?.day === today && saved.daily.uid === uid && !saved.gameEnded;
  const note = typeof entry?.score === 'number' ? `${entry.score} VP` : isPlaying && 'Your game is waiting';
  return <Way place="daily" picture={<Relic badgeId="daily-win" isEarned />} name="Daily challenge" note={note} to="/daily" />;
};

const HolidayWay: React.FC<{ uid: string }> = ({ uid }) => {
  const holiday = useHoliday();
  const { won } = useWonHolidays(uid);
  if (!holiday) return null;
  const note = won?.includes(holiday.id) ? 'Won' : `Until ${dateName(holiday.to)}`;
  return <Way place="holiday" picture={<Relic badgeId={`holiday-${holiday.id}`} isEarned />} name={holiday.name} note={note} to="/holiday" />;
};

const PotionWay: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => {
  const [isOpen, setIsOpen] = useState(false);
  const active = useActivePotion();
  return (
    <>
      <Way
        place="potions"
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
      <Way place="solo" picture={<Relic badgeId="wizards-50" isEarned />} name="Play solo" onOpen={() => setIsOpen(true)} />
      {isOpen && (
        <Dialog title="Play solo" size="small" tone="study" behind="village" onClose={() => setIsOpen(false)}>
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

interface VillageWaysProps {
  uid: string | null;
  busy: boolean;
  error: string;
  isStill: boolean;
  onCreate: () => void;
  onJoin: (code: string) => void;
}

// Every way out of the village. The first two are the main ones.
const VillageWays: React.FC<VillageWaysProps> = ({ uid, busy, error, isStill, onCreate, onJoin }) => (
  <ul className={`village-ways ${isStill ? 'still' : ''}`}>
    <li className="way-cauldron"><Cauldron disabled={busy || !uid} isStill={isStill} onPress={onCreate} /></li>
    {uid && <NoticeBoard uid={uid} busy={busy} error={error} onJoin={onJoin} />}
    <SoloWay />
    {uid && <DailyWay uid={uid} />}
    {uid && <HolidayWay uid={uid} />}
    {uid && <PotionWay uid={uid} isStill={isStill} />}
  </ul>
);

export default VillageWays;
