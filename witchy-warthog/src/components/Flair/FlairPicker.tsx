import React from 'react';
import { CARD_BACK_STYLES, CIRCLE_STYLES } from '../../profile/flair';
import { howToUnlock, isUnlocked, type Unlockable } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import { CARD_BACKS } from '../ui/art';
import MagicStar from './MagicStar';
import './Flair.css';

interface OptionsProps<T> {
  legend: string;
  note: string;
  styles: T[];
  selectedId: string;
  stats: PlayerStats;
  onSelect: (id: string) => void;
  children: (style: T) => React.ReactNode;
}

const Options = <T extends Unlockable & { name: string }>({
  legend, note, styles, selectedId, stats, onSelect, children,
}: OptionsProps<T>) => {
  const selected = styles.find(style => style.id === selectedId) ?? styles[0];
  return (
    <fieldset>
      <legend>{legend}</legend>
      <p className="profile-note">{note}</p>
      <div className="flair-options">
        {styles.map(style => {
          const unlocked = isUnlocked(style, stats);
          return (
            <button
              key={style.id}
              type="button"
              className={`flair-option ${style === selected ? 'selected' : ''}`}
              aria-pressed={style === selected}
              disabled={!unlocked}
              onClick={() => onSelect(style.id)}
            >
              {children(style)}
              <strong>{style.name}</strong>
              {!unlocked && <span>🔒 {howToUnlock(style.unlockedBy!)}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
};

interface Props {
  cardBack: string;
  circle: string;
  stats: PlayerStats;
  onChange: (edits: { cardBack?: string; circle?: string }) => void;
}

const FlairPicker: React.FC<Props> = ({ cardBack, circle, stats, onChange }) => (
  <>
    <Options
      legend="Card back"
      note="Colors the decks on your board, and the cards you take on everyone's."
      styles={CARD_BACK_STYLES}
      selectedId={cardBack}
      stats={stats}
      onSelect={id => onChange({ cardBack: id })}
    >
      {({ filter }) => (
        <span className="flair-cards" style={{ filter }}>
          <img src={CARD_BACKS.wizard} alt="" /><img src={CARD_BACKS.tower} alt="" />
        </span>
      )}
    </Options>
    <Options
      legend="Magic circle"
      note="Colors the star when you cast a spell and in your windows. The rest keeps the color of the school or your kingdom."
      styles={CIRCLE_STYLES}
      selectedId={circle}
      stats={stats}
      onSelect={id => onChange({ circle: id })}
    >
      {({ colors }) => <MagicStar colors={colors} />}
    </Options>
  </>
);

export default FlairPicker;
