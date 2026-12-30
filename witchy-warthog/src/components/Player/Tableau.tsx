import React from 'react';
import { DungeonCard, Player } from '../../contexts/GameStateContext';
import { useFlair } from '../Flair/FlairContext';
import { art, CARD_BACKS } from '../ui/art';
import GameCard, { AnyCard } from '../ui/GameCard';
import Tooltip from '../ui/Tooltip';
import Home from '../TowerLife/Home';
import { wizardFace } from '../TowerLife/face';
import { useTowerLife } from '../TowerLife/useTowerLife';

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

interface Props {
  player: Player;
  // The wizards mutter, nap and bicker.
  isLively?: boolean;
}

const Tableau: React.FC<Props> = ({ player, isLively = false }) => {
  const { home, residents, speaking, sleeperId, poke } = useTowerLife(player, isLively);
  const { cardBack } = useFlair(player.id);
  const treasures = [...player.dungeonTreasures, ...(player.undead ?? [])];
  const groups: { title: string; back: string; items: AnyCard[] }[] = [
    { title: 'Wizards', back: CARD_BACKS.wizard, items: player.wizards.map(card => ({ kind: 'wizard', card })) },
    { title: 'Towers', back: CARD_BACKS.tower, items: player.towers.map(card => ({ kind: 'tower', card })) },
    { title: 'Familiars', back: CARD_BACKS.familiar, items: player.familiars.map(card => ({ kind: 'familiar', card })) },
    { title: 'Spells to cast', back: CARD_BACKS.spell, items: player.spells.filter(spell => !spell.isCast).map(card => ({ kind: 'spell', card })) },
    { title: 'Cast spells', back: CARD_BACKS.spell, items: player.spells.filter(spell => spell.isCast).map(card => ({ kind: 'spell', card })) },
  ];

  const cardOf = (item: AnyCard) => {
    const card = <GameCard key={item.card.id} {...item} size="mini" owned />;
    if (item.kind !== 'wizard' && item.kind !== 'tower') return card;
    // A wizard with a tower is at home there. The others are out on their own card.
    const isAtHome = (wizardId: string) => residents.some(({ wizard, tower }) => tower && wizard.id === wizardId && wizardFace(wizard));
    const tenant = item.kind === 'tower' ? residents.find(({ wizard, tower }) => tower?.id === item.card.id && wizardFace(wizard))?.wizard : undefined;
    const wizardId = item.kind === 'tower' ? tenant?.id : isAtHome(item.card.id) ? undefined : item.card.id;
    return (
      <Home
        key={item.card.id}
        tenant={tenant}
        line={wizardId && speaking?.wizardId === wizardId ? speaking.line : undefined}
        isAsleep={wizardId !== undefined && sleeperId === wizardId}
        onPoke={isLively && tenant ? () => poke(tenant.id) : undefined}
      >
        {card}
      </Home>
    );
  };

  return (
    <div ref={home} className="ww-tableau">
      {groups.map(({ title, back, items }) => (
        <section key={title} className={`ww-group ${items.length === 0 ? 'empty' : ''}`}>
          <h3>{title} <span>{items.length}</span></h3>
          <div className="ww-group-cards">
            {items.map(cardOf)}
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
