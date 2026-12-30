import React from 'react';
import type { BookEntry } from '../../profile/spellbook';
import { questById, shortQuestOf } from '../../secretQuests';
import { schools } from '../../cardLists/schools';
import { CardDetails } from '../ui/GameCard';
import { art, icon } from '../ui/art';
import { painted } from '../ui/painted';
import { GOLD_ICON, MANA_ICON, REAGENT_INFO, schoolColor } from '../ui/gameInfo';
import Tooltip from '../ui/Tooltip';

const KIND_COLORS = { wizard: '#7a4fb0', tower: '#4d6a9c', treasure: '#a06f14', quest: '#6a3a86' };

const QUEST_PICTURES: Record<string, string> = {
  ...Object.fromEntries(schools.map(({ id, image }) => [`court-${id}`, art(image)])),
  'grand-council': icon('recruit'), 'motley-skyline': icon('build'), menagerie: icon('summon'), 'spell-weaver': icon('research'),
  'relic-hunter': icon('delve'), 'full-house': painted('relic-wizards-50-still')!, 'dragon-hoard': GOLD_ICON, 'deep-well': MANA_ICON,
  'full-pantry': REAGENT_INFO.mandrake.icon,
};
const questIdOf = ({ id }: BookEntry) => id.replace(/^quest-/, '');

// Wizards and towers get another school each game, so the book leaves it out.
const colorOf = (entry: BookEntry) =>
  entry.kind === 'spell' || entry.kind === 'familiar' ? schoolColor(entry.card.power.name) : KIND_COLORS[entry.kind];

const dateOf = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const Details: React.FC<{ entry: BookEntry }> = ({ entry }) => {
  if (entry.kind === 'spell' || entry.kind === 'familiar') return <CardDetails {...entry} printed />;
  if (entry.kind === 'quest') {
    const full = questById(questIdOf(entry))?.description;
    const short = shortQuestOf(questIdOf(entry))?.description;
    return (
      <div className="ww-details">
        <strong className="ww-details-name">{entry.card.name}</strong>
        <p>{full}</p>
        {short !== full && <p>In a short game: {short}</p>}
      </div>
    );
  }
  return (
    <div className="ww-details">
      <strong className="ww-details-name">{entry.card.name}</strong>
      {entry.kind !== 'treasure' && <p>{entry.card.description}</p>}
    </div>
  );
};

interface BookCardProps {
  entry: BookEntry;
  // When it was first played. Undefined leaves its place empty.
  playedAt?: number;
  // Added since the book was last open.
  isNew: boolean;
}

const BookCard: React.FC<BookCardProps> = ({ entry, playedAt, isNew }) => {
  if (playedAt === undefined) {
    return (
      <li className="book-slot">
        <span className="book-frame"><span className="ww-visually-hidden">Empty</span></span>
      </li>
    );
  }
  const { card, kind } = entry;
  return (
    <li className={`book-slot filled ${isNew ? 'new' : ''}`}>
      <Tooltip content={<Details entry={entry} />}>
        <div className={`book-card book-card-${kind}`} style={{ '--school': colorOf(entry) } as React.CSSProperties} tabIndex={0}>
          {kind === 'quest' && <span className="book-card-seal"><img src={QUEST_PICTURES[questIdOf(entry)]} alt="" /><img src={painted('story-star')} alt="" /></span>}
          {kind === 'spell' && <span className="book-card-effect"><img src={art(card.power.image)} alt="" /><span>{card.description}</span></span>}
          {kind !== 'spell' && kind !== 'quest' && <img className="book-card-art" src={art(card.image)} alt="" />}
          <strong>{card.name}</strong>
        </div>
      </Tooltip>
      <span className="book-date">{dateOf(playedAt)}</span>
    </li>
  );
};

export default BookCard;
