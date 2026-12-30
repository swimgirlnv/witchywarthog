import React from 'react';
import { DungeonCard, Player } from '../../contexts/GameStateContext';
import { useFlair } from '../Flair/FlairContext';
import { art, CARD_BACKS } from '../ui/art';
import GameCard, { AnyCard } from '../ui/GameCard';
import Tooltip from '../ui/Tooltip';

const TREASURE_NOTES: Record<DungeonCard['type'], string> = {
  treasure: 'From the dungeon. The gold is already in the total, worth 1 VP each.',
  item: 'An item from the dungeon. At the end, whoever has the most items gets 10 VP, and the second most gets 5 VP.',
  monster: 'Kept with Control Undead. Worth 3 VP.',
  trap: '',
};

const treasureName = ({ type, value, description }: DungeonCard) => (type === 'treasure' ? `${value ?? 0} gold` : description);

const Treasure: React.FC<{ treasure: DungeonCard }> = ({ treasure }) => (
  <Tooltip
    content={(
      <div className="ww-details">
        <strong className="ww-details-name">{treasureName(treasure)}</strong>
        <p>{TREASURE_NOTES[treasure.type]}</p>
      </div>
    )}
  >
    <div className="ww-card ww-card-mini ww-card-treasure" tabIndex={0}>
      <img className="ww-card-art" src={art(treasure.image)} alt="" />
      <span className="ww-card-name">{treasureName(treasure)}</span>
    </div>
  </Tooltip>
);

const Tableau: React.FC<{ player: Player }> = ({ player }) => {
  const { cardBack } = useFlair(player.id);
  const treasures = [...player.dungeonTreasures, ...(player.undead ?? [])];
  const groups: { title: string; back: string; items: AnyCard[] }[] = [
    { title: 'Wizards', back: CARD_BACKS.wizard, items: player.wizards.map(card => ({ kind: 'wizard', card })) },
    { title: 'Towers', back: CARD_BACKS.tower, items: player.towers.map(card => ({ kind: 'tower', card })) },
    { title: 'Familiars', back: CARD_BACKS.familiar, items: player.familiars.map(card => ({ kind: 'familiar', card })) },
    { title: 'Spells to cast', back: CARD_BACKS.spell, items: player.spells.filter(spell => !spell.isCast).map(card => ({ kind: 'spell', card })) },
    { title: 'Cast spells', back: CARD_BACKS.spell, items: player.spells.filter(spell => spell.isCast).map(card => ({ kind: 'spell', card })) },
  ];

  return (
    <div className="ww-tableau">
      {groups.map(({ title, back, items }) => (
        <section key={title} className={`ww-group ${items.length === 0 ? 'empty' : ''}`}>
          <h3>{title} <span>{items.length}</span></h3>
          <div className="ww-group-cards">
            {items.map(item => <GameCard key={item.card.id} {...item} size="mini" owned />)}
            {items.length === 0 && <span className="ww-slot"><img src={back} style={{ filter: cardBack.filter }} alt="" />None yet</span>}
          </div>
        </section>
      ))}
      {treasures.length > 0 && (
        <section className="ww-group">
          <h3>Treasure <span>{treasures.length}</span></h3>
          <div className="ww-group-cards">
            {treasures.map(treasure => <Treasure key={treasure.id} treasure={treasure} />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default Tableau;
