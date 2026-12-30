import React from 'react';
import { callName } from '../../names';
import { REAGENT_LABELS } from '../../cardLists/reagents';
import { SCHOOL_REAGENTS } from '../../cardLists/schools';
import { variableCost } from '../../cardLists/spells';
import { Familiar, Player, ResourceOptions, Spell, Tower, Wizard, useGameState } from '../../contexts/GameStateContext';
import { familiarPrice, researchCost, towerPrice } from '../../rules';
import { GOLD_ICON, MANA_ICON, REAGENT_INFO, SCHOOLS, reagentTotal, schoolColor } from './gameInfo';
import { kingdomTint } from '../Kingdom/kingdom';
import { playerPicture } from '../Kingdom/portrait';
import { art } from './art';
import Reagents from './Reagents';
import Icon from './Icon';
import Tooltip from './Tooltip';

export type AnyCard =
  | { kind: 'wizard'; card: Wizard }
  | { kind: 'tower'; card: Tower }
  | { kind: 'familiar'; card: Familiar }
  | { kind: 'spell'; card: Spell };

const KIND_LABEL = { wizard: 'wizard', tower: 'tower', familiar: 'familiar', spell: 'spell' };

const PAIR_VP = 'worth 10 VP if the schools match, 5 VP if they don\'t. With no partner it is worth 1 VP.';

const Mana: React.FC<{ amount: React.ReactNode }> = ({ amount }) => (
  <span className="ww-cost"><img src={MANA_ICON} alt="mana" />{amount}</span>
);

// What the person looking pays, with their spells and the rules of this game taken into account.
const useBuyer = () => {
  const { gameState, viewerPlayerId } = useGameState();
  return gameState.players.find(({ id }) => id === viewerPlayerId) ?? gameState.players[gameState.currentPlayerIndex];
};

const FamiliarCost: React.FC<{ familiar: Familiar }> = ({ familiar }) => <>{familiarPrice(useGameState().gameState, useBuyer(), familiar)}</>;

const TowerReagents: React.FC<{ reagents: ResourceOptions; named?: boolean }> = ({ reagents, named }) =>
  (reagentTotal(reagents) > 0 ? <Reagents bundle={reagents} named={named} /> : <>0 reagents</>);

const Gold: React.FC<{ amount: React.ReactNode }> = ({ amount }) => (
  <span className="ww-cost"><img src={GOLD_ICON} alt="gold" />{amount}</span>
);

const Price: React.FC<AnyCard> = item => {
  const buyer = useBuyer();
  const researchPrice = researchCost(useGameState().gameState);
  switch (item.kind) {
    case 'wizard':
      return <Mana amount="Bid" />;
    case 'spell':
      return <Mana amount={researchPrice} />;
    case 'familiar':
      return <Mana amount={<FamiliarCost familiar={item.card} />} />;
    default: {
      const { gold, reagents } = towerPrice(buyer, item.card);
      return (
        <>
          <Gold amount={gold} />
          <span className="ww-or">or</span>
          <TowerReagents reagents={reagents} />
        </>
      );
    }
  }
};

// The reagents to cast a spell, without their names.
export const ShortCastCost: React.FC<{ spell: Spell }> = ({ spell }) => {
  const anyNumberOf = variableCost(spell);
  if (!anyNumberOf) return <Reagents bundle={spell.cost} />;
  const { icon, label } = REAGENT_INFO[anyNumberOf];
  return <span className="ww-reagents"><span className="ww-reagent"><span>Any</span><img src={icon} alt={label} /></span></span>;
};

const CastCost: React.FC<{ spell: Spell }> = ({ spell }) => {
  const anyNumberOf = variableCost(spell);
  return anyNumberOf ? <>any number of {REAGENT_LABELS[anyNumberOf]}</> : <Reagents bundle={spell.cost} named />;
};

// Printed shows the price on the card itself, for when it isn't part of a game.
export const CardDetails: React.FC<AnyCard & { owned?: boolean; printed?: boolean }> = ({ owned = false, printed = false, ...item }) => {
  const school = item.card.power.name;
  const researchPrice = researchCost(useGameState().gameState);
  const buyer = useBuyer();
  const price = item.kind === 'tower' ? towerPrice(buyer, item.card) : null;
  return (
    <div className="ww-details">
      <strong className="ww-details-name">{item.card.name}</strong>
      <span className="ww-details-kind" style={{ '--school': schoolColor(school) } as React.CSSProperties}>
        {school} {KIND_LABEL[item.kind]}
      </span>
      {item.kind === 'spell' && <p className="ww-details-effect">{item.card.description}</p>}
      <dl>
        {!owned && item.kind === 'wizard' && <><dt>Recruit</dt><dd>Bid mana</dd></>}
        {!owned && price && (
          <><dt>Build</dt><dd>{price.gold} gold, or <TowerReagents reagents={price.reagents} named /></dd></>
        )}
        {!owned && item.kind === 'familiar' && (
          <><dt>Summon</dt><dd>{printed ? item.card.cost : <FamiliarCost familiar={item.card} />} mana</dd></>
        )}
        {!owned && item.kind === 'spell' && <><dt>Research</dt><dd>{researchPrice} mana</dd></>}
        {item.kind === 'spell' && !item.card.isCast && (
          <><dt>Cast</dt><dd><CastCost spell={item.card} /></dd></>
        )}
        {!owned && item.kind === 'familiar' && (
          <><dt>Gathers</dt><dd><Reagents bundle={item.card.gather} named /></dd></>
        )}
      </dl>
      {item.kind === 'wizard' && SCHOOL_REAGENTS[school] && (
        <p>Brings you 1 extra {REAGENT_LABELS[SCHOOL_REAGENTS[school]]} each time you gather.</p>
      )}
      {item.kind === 'wizard' && <p>Pair it with a tower: {PAIR_VP}</p>}
      {item.kind === 'tower' && (
        <p>Lets you store 1 more reagent. Pair it with a wizard: {PAIR_VP}</p>
      )}
      {item.kind === 'familiar' && (
        <p>
          {owned ? 'Its power has been used. ' : 'Use one of its four powers as soon as you summon it. '}
          It still counts as one of your {school} cards.
        </p>
      )}
      {item.kind === 'spell' && (
        <p>
          {item.card.isCast ? '' : 'It has no effect until you cast it. '}
          {item.card.duration === 'once' ? 'It works once. ' : 'It works for the rest of the game. '}
          Once cast, it is worth 5 VP more if you have {school === 'Wild' ? 'a wizard and a tower of the same school' : `a ${school} wizard and a ${school} tower`}.
        </p>
      )}
      {SCHOOLS[school] && <p className="ww-details-school">{school}: {SCHOOLS[school].focus}.</p>}
    </div>
  );
};

type GameCardProps = AnyCard & {
  size?: 'market' | 'large' | 'mini';
  owned?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  // The player whose turn it is, while they are thinking about this card.
  watchedBy?: Player;
  // An expert would go for this one.
  advised?: boolean;
};

const GameCard: React.FC<GameCardProps> = ({
  size = 'market', owned = false, selected, disabled = false, onClick, watchedBy, advised = false, ...item
}) => {
  const { card, kind } = item;
  const school = card.power.name;
  const className = `ww-card ww-card-${kind} ww-card-${size} ${selected ? 'selected' : ''} ${watchedBy ? 'watched' : ''} ${advised ? 'advised' : ''}`;
  const watcher = watchedBy && playerPicture(watchedBy);
  const style = { '--school': schoolColor(school) } as React.CSSProperties;
  const face = (
    <>
      {watchedBy && (
        <span className="ww-card-watcher" {...kingdomTint(watchedBy.name)}>
          {watcher ? <img src={watcher.src} alt="" /> : <Icon name="eye" />}
          <span className="ww-visually-hidden">{callName(watchedBy)} is looking at this card</span>
        </span>
      )}
      {advised && <span className="ww-card-advised"><Icon name="hat" /><span className="ww-visually-hidden">An expert would go for this card</span></span>}
      <span className="ww-card-school">
        <img src={art(card.power.image)} alt="" />
        <span>{school}</span>
      </span>
      {kind === 'spell' ? (
        <span className="ww-card-effect">
          <img src={art(card.power.image)} alt="" />
          {size !== 'mini' && <span>{card.description}</span>}
        </span>
      ) : (
        <img className="ww-card-art" src={art(card.image)} alt="" />
      )}
      <span className="ww-card-name">{card.name}</span>
      {!owned && <span className="ww-card-price"><Price {...item} /></span>}
      {owned && size !== 'market' && kind === 'spell' && !item.card.isCast && (
        <span className="ww-card-price"><ShortCastCost spell={item.card} /></span>
      )}
    </>
  );

  return (
    <Tooltip content={<CardDetails {...item} owned={owned} />}>
      {onClick ? (
        <button
          type="button"
          data-guide={`card-${card.id}`}
          className={className}
          style={style}
          onClick={disabled ? undefined : onClick}
          aria-disabled={disabled || undefined}
          aria-pressed={selected}
        >
          {face}
        </button>
      ) : (
        <div className={className} style={style} tabIndex={0}>{face}</div>
      )}
    </Tooltip>
  );
};

export default GameCard;
