import React, { useState } from 'react';
import forestArt from '../../assets/art/6kHA8Dd.webp';
import gardenArt from '../../assets/art/yySClFa.webp';
import laboratoryArt from '../../assets/art/GFkYFO8.webp';
import studyArt from '../../assets/art/sEbyX4w.webp';
import autumnArt from '../../assets/art/village-autumn.webp';
import summerArt from '../../assets/art/zkfbdv8.webp';
import winterArt from '../../assets/art/village-winter.webp';
import { CHAPTERS, nextChapter } from '../../campaign';
import { loadDailyGame } from '../../contexts/GameStateContext';
import { standingsOf } from '../../daily';
import { dateName } from '../../holidays';
import { POTIONS, potionOf } from '../../potions';
import { usePlayerCard } from '../../profile/hooks';
import { useWonChapters } from '../Campaign/useStory';
import { useDailyEntries, useToday } from '../Daily/hooks';
import { useHoliday, useWonHolidays } from '../Holiday/hooks';
import { useActivePotion } from '../Potions/activePotion';
import BrewDialog from '../Potions/BrewDialog';
import SceneCard from './SceneCard';

const HOLIDAY_ART: Record<string, string> = { midsummer: summerArt, halloween: autumnArt };

const Leader: React.FC<{ uid: string; score: number }> = ({ uid, score }) => {
  const { card } = usePlayerCard(uid);
  return card && <span>{card.profile?.displayName ?? 'A friend'} leads with {score}</span>;
};

const DailyCard: React.FC<{ uid: string }> = ({ uid }) => {
  const today = useToday();
  const { entries } = useDailyEntries(today, uid);
  const saved = loadDailyGame();
  const isPlaying = saved?.daily?.day === today && saved.daily.uid === uid && !saved.gameEnded;
  const mine = entries?.[uid];
  const best = entries && standingsOf(entries)[0];
  const isLeading = best?.uid === uid;
  return (
    <SceneCard picture={gardenArt} name="Daily challenge" to="/daily">
      {entries && (
        <span>
          {typeof mine?.score === 'number' ? `You scored ${mine.score}${isLeading ? ' and lead' : ''}` : isPlaying ? 'Your game is waiting' : mine?.finishedAt ? 'Ended early' : 'Not played yet'}
        </span>
      )}
      {best && !isLeading && typeof best.entry.score === 'number' && <Leader uid={best.uid} score={best.entry.score} />}
    </SceneCard>
  );
};

const StoryCard: React.FC = () => {
  const { won } = useWonChapters();
  const isDone = won !== null && CHAPTERS.every(({ id }) => won.includes(id));
  return (
    <SceneCard picture={forestArt} name="The Stolen Hat" to="/story">
      {won && <span>{isDone ? 'The hat is home' : `Chapter ${CHAPTERS.indexOf(nextChapter(won)) + 1} of ${CHAPTERS.length}`}</span>}
    </SceneCard>
  );
};

const HolidayCard: React.FC<{ uid: string }> = ({ uid }) => {
  const holiday = useHoliday();
  const { won } = useWonHolidays(uid);
  if (!holiday) return null;
  return (
    <SceneCard picture={HOLIDAY_ART[holiday.id] ?? winterArt} name={holiday.name} to="/holiday">
      <span>{won?.includes(holiday.id) ? 'Won' : `Until ${dateName(holiday.to)}`}</span>
    </SceneCard>
  );
};

const PotionCard: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => {
  const [isOpen, setIsOpen] = useState(false);
  const active = useActivePotion();
  return (
    <>
      <SceneCard picture={laboratoryArt} name="Potions" onOpen={() => setIsOpen(true)}>
        <span>{(active && potionOf(active.id)?.name) ?? `${POTIONS.length} to brew`}</span>
      </SceneCard>
      {isOpen && <BrewDialog uid={uid} isStill={isStill} onClose={() => setIsOpen(false)} />}
    </>
  );
};

// Everything to do besides playing online.
const ActivityCards: React.FC<{ uid: string; isStill: boolean }> = ({ uid, isStill }) => (
  <>
    <DailyCard uid={uid} />
    <StoryCard />
    <SceneCard picture={studyArt} name="Solo game" to="/solo"><span>1 to 5 AI rivals</span></SceneCard>
    <div className="scene-pair">
      <HolidayCard uid={uid} />
      <PotionCard uid={uid} isStill={isStill} />
    </div>
  </>
);

export default ActivityCards;
