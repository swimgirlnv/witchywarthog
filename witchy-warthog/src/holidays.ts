import type { GameOptions, GameState } from './contexts/GameStateContext';
import { dayOf } from './daily';
import { hasWon, questOptions, type Quest } from './quest';

// A few days a year, a holiday brings a short challenge. Winning it gives a badge, with a trophy, a title and more
// (see profile/flair.ts), that can't be earned at any other time.

export interface Holiday extends Quest {
  name: string;
  // The first and last day on the player's own clock, as month and day. It may run past the end of the year.
  from: string;
  to: string;
  // The name of the badge.
  badge: string;
}

export const HOLIDAYS: Holiday[] = [
  {
    id: 'new-year',
    name: 'New Year',
    title: 'Ten Rounds to Midnight',
    from: '12-29',
    to: '01-03',
    badge: 'Midnight Hog',
    rivals: [{ id: 'grimm', difficulty: 'medium' }],
    before: 'Mr. Grimm has come to collect the old year, and he is early. He is always early. Keep him busy until midnight. I’m in charge of the fireworks.',
    after: 'Happy New Year! He let me keep the watch. My eyebrows will grow back.',
    rules: ['fireworks'],
    rounds: 10,
  },
  {
    id: 'valentine',
    name: 'Valentine’s Day',
    title: 'The Count’s Secret Admirer',
    from: '02-10',
    to: '02-15',
    badge: 'Hopeless Hogmantic',
    rivals: [{ id: 'nocturne', difficulty: 'medium' }],
    before: 'Someone sent Count Nocturne a love letter, and it wasn’t signed. Now he duels everyone who looks at him. Please win. And please don’t tell him about my handwriting.',
    after: 'He wrote back! It’s nine pages long, and it rhymes.',
    rules: ['duelPrize'],
    rounds: 12,
  },
  {
    id: 'midsummer',
    name: 'Midsummer',
    title: 'The Longest Day',
    from: '06-19',
    to: '06-25',
    badge: 'Sun-Kissed Snout',
    rivals: [{ id: 'grumbleroot', difficulty: 'medium' }],
    before: 'Old Grumbleroot says his sunflowers are the tallest in the valley. Mine are taller. I measured at night, so he can’t prove a thing.',
    after: 'He gave me a sunflower! It’s growling at me. I love it.',
    rules: ['richHarvest'],
    rounds: 12,
  },
  {
    id: 'halloween',
    name: 'Halloween',
    title: 'Granny’s Haunted Cellar',
    from: '10-25',
    to: '11-01',
    badge: 'Things That Go Oink',
    rivals: [{ id: 'hexwick', difficulty: 'medium' }],
    before: 'Granny Hexwick hides her sweets in the dungeon, and tonight she left the door open. She never leaves the door open. I’ll wait up here.',
    after: 'You got the sweets! Why is this one looking at me?',
    rules: ['openDungeon', 'cursedDungeon'],
    rounds: 12,
  },
  {
    id: 'yule',
    name: 'Yuletide',
    title: 'Presents for Everyone',
    from: '12-18',
    to: '12-26',
    badge: 'Jingle Hog',
    rivals: [{ id: 'pip', difficulty: 'medium' }],
    before: 'Pip has been so good all year that it’s getting on my nerves. Every familiar brings a present tonight. Let’s have the bigger pile, just this once.',
    after: 'We won! I gave Pip half of ours. Don’t tell anyone, I have a reputation.',
    rules: ['familiarGifts'],
    rounds: 12,
  },
];

export const isOn = ({ from, to }: Holiday, date: Date) => {
  const today = dayOf(date).slice(5);
  return from <= to ? from <= today && today <= to : from <= today || today <= to;
};

export const holidayOn = (date: Date) => HOLIDAYS.find(holiday => isOn(holiday, date));

// The next one to begin after a day without any.
export const nextHoliday = (date: Date) => {
  const inOrder = [...HOLIDAYS].sort((a, b) => a.from.localeCompare(b.from));
  return inOrder.find(({ from }) => from > dayOf(date).slice(5)) ?? inOrder[0];
};

export const dateName = (day: string) => {
  const [month, date] = day.split('-').map(Number);
  return new Date(2024, month - 1, date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
};

export const holidayDates = ({ from, to }: Holiday) => `${dateName(from)} to ${dateName(to)}`;

export const holidayOf = ({ holiday }: Pick<GameState, 'holiday'>) => HOLIDAYS.find(({ id }) => id === holiday);

export const holidayOptions = (holiday: Holiday): GameOptions => ({ ...questOptions(holiday), holiday: holiday.id });

// The holiday whose challenge a finished game won for this player. It must have begun in time, but can end later.
export const wonHoliday = (state: GameState, playerId: string | null): Holiday | undefined => {
  const holiday = holidayOf(state);
  return holiday && state.startedAt && isOn(holiday, new Date(state.startedAt)) && hasWon(state, playerId) ? holiday : undefined;
};
