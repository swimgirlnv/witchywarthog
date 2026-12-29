import React from 'react';
import { DungeonCard, Player } from '../../contexts/GameStateContext';
import { art } from '../ui/art';
import GameCard, { AnyCard } from '../ui/GameCard';
import Tooltip from '../ui/Tooltip';

const Treasure: React.FC<{ treasure: DungeonCard }> = ({ treasure }) => (
  <Tooltip
    content={(
      <div className="ww-details">
        <strong className="ww-details-name">{treasure.value ?? 0} gold</strong>
        <p>{treasure.description} from the dungeon. The gold is already in the total, worth 1 VP each.</p>
      </div>
    )}
  >
    <div className="ww-card ww-card-mini ww-card-treasure" tabIndex={0}>
      <img className="ww-card-art" src={art(treasure.image)} alt="" />
      <span className="ww-card-name">{treasure.value ?? 0} gold</span>
    </div>
  </Tooltip>
);

const Tableau: React.FC<{ player: Player }> = ({ player }) => {
  const groups: { title: string; items: AnyCard[] }[] = [
    { title: 'Wizards', items: player.wizards.map(card => ({ kind: 'wizard', card })) },
    { title: 'Towers', items: player.towers.map(card => ({ kind: 'tower', card })) },
    { title: 'Familiars', items: player.familiars.map(card => ({ kind: 'familiar', card })) },
    { title: 'Spells to cast', items: player.spells.filter(spell => !spell.isCast).map(card => ({ kind: 'spell', card })) },
    { title: 'Cast spells', items: player.spells.filter(spell => spell.isCast).map(card => ({ kind: 'spell', card })) },
  ];

  return (
    <div className="ww-tableau">
      {groups.map(({ title, items }) => (
        <section key={title} className={`ww-group ${items.length === 0 ? 'empty' : ''}`}>
          <h3>{title} <span>{items.length}</span></h3>
          <div className="ww-group-cards">
            {items.map(item => <GameCard key={item.card.id} {...item} size="mini" owned />)}
            {items.length === 0 && <span className="ww-slot">None yet</span>}
          </div>
        </section>
      ))}
      {player.dungeonTreasures.length > 0 && (
        <section className="ww-group">
          <h3>Treasure <span>{player.dungeonTreasures.length}</span></h3>
          <div className="ww-group-cards">
            {player.dungeonTreasures.map(treasure => <Treasure key={treasure.id} treasure={treasure} />)}
          </div>
        </section>
      )}
    </div>
  );
};

export default Tableau;
