import React from 'react';
import type { BookEntry } from '../../profile/spellbook';
import { CardDetails } from '../ui/GameCard';
import { art } from '../ui/art';
import { schoolColor } from '../ui/gameInfo';
import Tooltip from '../ui/Tooltip';

const KIND_COLORS = { wizard: '#7a4fb0', tower: '#4d6a9c', treasure: '#a06f14' };

// Wizards and towers get another school each game, so the book leaves it out.
const colorOf = (entry: BookEntry) =>
  entry.kind === 'spell' || entry.kind === 'familiar' ? schoolColor(entry.card.power.name) : KIND_COLORS[entry.kind];

const dateOf = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const Details: React.FC<{ entry: BookEntry }> = ({ entry }) => {
  if (entry.kind === 'spell' || entry.kind === 'familiar') return <CardDetails {...entry} printed />;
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
          {kind === 'spell'
            ? <span className="book-card-effect"><img src={art(card.power.image)} alt="" /><span>{card.description}</span></span>
            : <img className="book-card-art" src={art(card.image)} alt="" />}
          <strong>{card.name}</strong>
        </div>
      </Tooltip>
      <span className="book-date">{dateOf(playedAt)}</span>
    </li>
  );
};

export default BookCard;
