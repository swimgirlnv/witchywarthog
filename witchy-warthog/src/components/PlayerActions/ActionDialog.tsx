import React, { useState } from 'react';
import { useGameState } from '../../contexts/GameStateContext';
import ErrorModal from '../ErrorModal/ErrorModal';
import FamiliarPower from '../Familiar/FamiliarPower';
import Dialog from '../ui/Dialog';
import GameCard from '../ui/GameCard';
import Reagents from '../ui/Reagents';
import {
  REAGENTS, REAGENT_INFO, RESEARCH_COST, Reagent, TRACK_MAX, missingReagents, reagentTotal, storageLimit,
} from '../ui/gameInfo';
import type { ChosenAction } from './actions';
import { ConfirmButton, PaymentChoice, Stepper } from './controls';

interface ActionDialogProps {
  action: ChosenAction;
  onClose: () => void;
  onDone: (message: string) => void;
  onEnterDungeon: () => void;
}

const Summary: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <aside className="ww-summary">
    <h3>{title}</h3>
    {children}
  </aside>
);

type Resolve = (action: string, payload: Record<string, unknown>) => Promise<void>;

const useTurn = () => {
  const { gameState } = useGameState();
  return { gameState, player: gameState.players[gameState.currentPlayerIndex] };
};

// With only one card on offer there is nothing to choose between.
const firstChoice = (offer: { id: string }[], cardId?: string) => cardId ?? (offer.length === 1 ? offer[0].id : null);

const GatherBody: React.FC<{ resolve: Resolve }> = ({ resolve }) => {
  const { gameState, player } = useTurn();
  const [cardId, setCardId] = useState<string | null>(null);
  const card = player.resourceCards.find(candidate => candidate.id === cardId);
  const space = Math.max(0, storageLimit(player) - reagentTotal({ ...player.resources }));
  const lost = card ? Math.max(0, reagentTotal(card.gather) - space) : 0;

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {player.resourceCards.map(candidate => (
          <button
            key={candidate.id}
            type="button"
            className={`ww-gather-card ${candidate.id === cardId ? 'selected' : ''}`}
            aria-pressed={candidate.id === cardId}
            onClick={() => setCardId(candidate.id)}
          >
            <span className="ww-gather-label">You gather</span>
            <Reagents bundle={candidate.gather} named />
            <span className="ww-gather-label up">Value goes up</span>
            <Reagents bundle={candidate.increase} named />
          </button>
        ))}
      </div>
      <Summary title="Your harvest">
        {card ? (
          <>
            <p>You take <Reagents bundle={card.gather} named /></p>
            <ul>
              {REAGENTS.filter(reagent => card.increase[reagent] > 0).map(reagent => (
                <li key={reagent}>
                  {REAGENT_INFO[reagent].label} value: {gameState.resources[reagent]} → {Math.min(TRACK_MAX, gameState.resources[reagent] + card.increase[reagent])} mana
                </li>
              ))}
            </ul>
            <p className={lost > 0 ? 'ww-warning' : ''}>
              {lost > 0
                ? `You only have room for ${space} more. ${lost} will be lost.`
                : `You have room for ${space} more reagents.`}
            </p>
            <ConfirmButton onClick={() => resolve('gatherResources', { cardId })}>Gather</ConfirmButton>
          </>
        ) : <p>Choose one of your cards.</p>}
      </Summary>
    </div>
  );
};

const ConvertBody: React.FC<{ resolve: Resolve }> = ({ resolve }) => {
  const { gameState, player } = useTurn();
  const [reagent, setReagent] = useState<Reagent | null>(null);
  const [quantity, setQuantity] = useState(1);
  const value = reagent ? gameState.resources[reagent] : 0;
  const nothingHeld = reagentTotal({ ...player.resources }) === 0;

  return (
    <div className="ww-split">
      <div className="ww-convert">
        {REAGENTS.map(candidate => {
          const held = player.resources[candidate];
          return (
            <button
              key={candidate}
              type="button"
              className={`ww-convert-row ${candidate === reagent ? 'selected' : ''}`}
              aria-pressed={candidate === reagent}
              disabled={held === 0}
              onClick={() => { setReagent(candidate); setQuantity(held); }}
            >
              <img src={REAGENT_INFO[candidate].icon} alt="" />
              <strong>{REAGENT_INFO[candidate].label}</strong>
              <span>You have {held}</span>
              <span>{gameState.resources[candidate]} mana each</span>
            </button>
          );
        })}
      </div>
      <Summary title="Your trade">
        {reagent ? (
          <>
            <Stepper label={REAGENT_INFO[reagent].label} value={quantity} max={player.resources[reagent]} onChange={setQuantity} />
            <p className="ww-big">+{quantity * value} mana</p>
            <p>{REAGENT_INFO[reagent].label} value: {value} → {Math.max(1, value - quantity)} mana</p>
            <ConfirmButton onClick={() => resolve('convertResourcesToMana', { resource: reagent, quantity })}>
              Convert {quantity} {REAGENT_INFO[reagent].label}
            </ConfirmButton>
          </>
        ) : <p>{nothingHeld ? 'You have no reagents yet. Gather some first.' : 'Choose a reagent to turn into mana.'}</p>}
      </Summary>
    </div>
  );
};

const RecruitBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [wizardId, setWizardId] = useState(firstChoice(gameState.wizardsOnOffer, startId));
  const [bid, setBid] = useState(1);
  const wizard = gameState.wizardsOnOffer.find(card => card.id === wizardId);
  const rivalCount = gameState.players.length - 1;
  const { mana } = player.resources;

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {gameState.wizardsOnOffer.map(card => (
          <GameCard key={card.id} kind="wizard" card={card} size="large" selected={card.id === wizardId} onClick={() => setWizardId(card.id)} />
        ))}
      </div>
      <Summary title={wizard?.name ?? 'Your bid'}>
        {!wizard && <p>Choose a wizard.</p>}
        {wizard && mana < 1 && <p className="ww-warning">You need at least 1 mana to bid.</p>}
        {wizard && mana >= 1 && (
          <>
            <Stepper label="Bid" value={bid} max={mana} onChange={setBid} />
            <p>You keep {mana - bid} of your {mana} mana.</p>
            {rivalCount === 1 && <p>With two players you only get this one bid. Your rival can then bid more or pass.</p>}
            {rivalCount > 1 && <p>Everyone else can then bid more or pass, and you can raise your bid.</p>}
            {rivalCount > 0 && <p>If you win, your turn is over. If you lose, you pay nothing and choose another action.</p>}
            <ConfirmButton onClick={() => resolve('recruitWizard', { wizardId, bidAmount: bid })}>
              {rivalCount > 0 ? 'Start the duel with' : 'Recruit for'} {bid} mana
            </ConfirmButton>
          </>
        )}
      </Summary>
    </div>
  );
};

const ResearchBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [spellId, setSpellId] = useState(firstChoice(gameState.spellsOnOffer, startId));
  const [wantsCast, setWantsCast] = useState(true);
  const spell = gameState.spellsOnOffer.find(card => card.id === spellId);
  const { mana } = player.resources;
  const missing = spell ? missingReagents({ ...player.resources }, spell.cost) : '';
  const castNow = wantsCast && !missing;

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {gameState.spellsOnOffer.map(card => (
          <GameCard key={card.id} kind="spell" card={card} size="large" selected={card.id === spellId} onClick={() => setSpellId(card.id)} />
        ))}
      </div>
      <Summary title={spell?.name ?? 'Your spell'}>
        {spell ? (
          <>
            <p className="ww-effect">{spell.description}</p>
            <p>To cast it: <Reagents bundle={spell.cost} named /></p>
            <label className={`ww-check ${missing ? 'disabled' : ''}`}>
              <input type="checkbox" checked={castNow} disabled={Boolean(missing)} onChange={event => setWantsCast(event.target.checked)} />
              <span>{missing ? `Can't cast now. You need ${missing} more.` : 'Cast it now'}</span>
            </label>
            {!castNow && <p>Until it is cast it has no effect. A familiar's Gather and Cast power can cast it later.</p>}
            {mana < RESEARCH_COST && <p className="ww-warning">You need {RESEARCH_COST - mana} more mana.</p>}
            <ConfirmButton disabled={mana < RESEARCH_COST} onClick={() => resolve('researchSpell', { spellId, castNow })}>
              {castNow ? 'Research and cast' : 'Research'} for {RESEARCH_COST} mana
            </ConfirmButton>
          </>
        ) : <p>Choose a spell.</p>}
      </Summary>
    </div>
  );
};

const BuildBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [towerId, setTowerId] = useState(firstChoice(gameState.towersOnOffer, startId));
  const [choice, setChoice] = useState<'gold' | 'reagents'>('gold');
  const tower = gameState.towersOnOffer.find(card => card.id === towerId);
  const missingGold = tower && player.resources.gold < tower.cost ? `${tower.cost - player.resources.gold} gold` : '';
  const missing = tower ? missingReagents({ ...player.resources }, tower.reagentCost) : '';
  const payment = choice === 'gold' && missingGold && !missing ? 'reagents'
    : choice === 'reagents' && missing && !missingGold ? 'gold' : choice;
  const canPay = payment === 'gold' ? !missingGold : !missing;

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {gameState.towersOnOffer.map(card => (
          <GameCard key={card.id} kind="tower" card={card} size="large" selected={card.id === towerId} onClick={() => setTowerId(card.id)} />
        ))}
      </div>
      <Summary title={tower?.name ?? 'Your tower'}>
        {tower ? (
          <>
            <PaymentChoice
              value={payment}
              onChange={setChoice}
              options={[
                { id: 'gold', label: `${tower.cost} gold`, missing: missingGold },
                { id: 'reagents', label: <Reagents bundle={tower.reagentCost} named />, missing },
              ]}
            />
            <p>Your storage goes up from {storageLimit(player)} to {storageLimit(player) + 1} reagents.</p>
            <ConfirmButton disabled={!canPay} onClick={() => resolve('createTower', { towerId, paymentMethod: payment })}>
              {canPay ? 'Build the tower' : 'You can\'t pay for this yet'}
            </ConfirmButton>
          </>
        ) : <p>Choose a tower.</p>}
      </Summary>
    </div>
  );
};

const SummonBody: React.FC<{ startId?: string } & Omit<React.ComponentProps<typeof FamiliarPower>, 'familiar'>> = ({
  startId, ...handlers
}) => {
  const { gameState } = useTurn();
  const [familiarId, setFamiliarId] = useState(firstChoice(gameState.familiarsOnOffer, startId));
  const familiar = gameState.familiarsOnOffer.find(card => card.id === familiarId);

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {gameState.familiarsOnOffer.map(card => (
          <GameCard key={card.id} kind="familiar" card={card} size="large" selected={card.id === familiarId} onClick={() => setFamiliarId(card.id)} />
        ))}
      </div>
      <Summary title={familiar?.name ?? 'Your familiar'}>
        {familiar
          ? <FamiliarPower key={familiar.id} familiar={familiar} {...handlers} />
          : <p>Choose a familiar.</p>}
      </Summary>
    </div>
  );
};

const HEADINGS = {
  gatherResources: ['🌿 Gather reagents', 'Play one of your cards. Take its reagents and raise the values it lists.'],
  convertResourcesToMana: ['✨ Convert to mana', 'Turn in one kind of reagent. Its value drops by 1 for each one you convert.'],
  recruitWizard: ['🧙 Recruit a wizard', 'Choose a wizard and start a duel for it. The highest bid wins.'],
  researchSpell: ['📜 Research a spell', `Take one spell for ${RESEARCH_COST} mana. Cast it now if you have the reagents.`],
  createTower: ['🏰 Build a tower', 'Pay with gold or with reagents.'],
  summonFamiliar: ['🦎 Summon a familiar', 'Pay for a familiar and use one of its four powers right away.'],
} as const;

const ActionDialog: React.FC<ActionDialogProps> = ({ action, onClose, onDone, onEnterDungeon }) => {
  const { takeTurn } = useGameState();
  const { player } = useTurn();
  const [error, setError] = useState<string | null>(null);
  const [title, hint] = HEADINGS[action.type];

  const resolve: Resolve = async (type, payload) => {
    const result = await takeTurn(player.id, type, payload);
    // The board follows the duel from here, because the turn isn't over until everyone has bid.
    if (result.ok && type === 'recruitWizard') onClose();
    else if (result.ok) onDone(result.message);
    else setError(result.message);
  };

  return (
    <Dialog title={title} hint={hint} onClose={onClose}>
      {action.type === 'gatherResources' && <GatherBody resolve={resolve} />}
      {action.type === 'convertResourcesToMana' && <ConvertBody resolve={resolve} />}
      {action.type === 'recruitWizard' && <RecruitBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'researchSpell' && <ResearchBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'createTower' && <BuildBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'summonFamiliar' && (
        <SummonBody
          startId={action.cardId}
          onDone={onDone}
          onEnterDungeon={onEnterDungeon}
          // The board opens the spell choice itself, because the game waits for it even after a reload.
          onNewResearch={onClose}
          onError={setError}
        />
      )}
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </Dialog>
  );
};

export default ActionDialog;
