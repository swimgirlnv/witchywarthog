import { holidayOn } from '../../holidays';
import { usePlayerCard } from '../../profile/hooks';
import { useToday } from '../Daily/hooks';

// The holiday that is on today, if any. Begins and ends at midnight, also on a page that stays open.
export const useHoliday = () => {
  useToday();
  return holidayOn(new Date());
};

// The ids of the holidays whose challenge this player has won, in any year. Null until they have loaded.
export const useWonHolidays = (uid: string) => {
  const { card, failed } = usePlayerCard(uid);
  return { won: card && Object.keys(card.stats.holidays ?? {}), failed };
};
