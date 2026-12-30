import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useGameState, type ResourceOptions } from '../../contexts/GameStateContext';
import ErrorModal from '../ErrorModal/ErrorModal';
import FamiliarPower from '../Familiar/FamiliarPower';
import Dialog, { type DialogTone } from '../ui/Dialog';
import GameCard from '../ui/GameCard';
import Reagents from '../ui/Reagents';
import {
  REAGENTS, REAGENT_INFO, Reagent, TRACK_MAX, addReagents, missingReagents, reagentTotal, storageLimit,
} from '../ui/gameInfo';
import { noReagents } from '../../cardLists/reagents';
import { variableCost } from '../../cardLists/spells';
import { whyWasted } from '../../spellEffects';
import { castCount, gatherLimit, hasCast, researchCost, shownReagents, towerPrice, wizardReagents } from '../../rules';
import { ACTIONS, type ActionType, type ChosenAction } from './actions';
import { ActionWindow, useLook } from './ActionWindow';
import CastPreview, { castOutlook, missingToCast } from './CastPreview';
import { ConfirmButton, PaymentChoice, ReagentPicker, Stepper } from './controls';

interface ActionDialogProps {
  action: ChosenAction;
  onClose: () => void;
  onDone: (message: string) => void;
  // Set while the player waits for their turn. Confirming then lines the move up instead of playing it.
  onPlan?: (action: ActionType, payload: Record<string, unknown>, note: string) => void;
  // Told which card on offer is picked.
  onLook: (cardId: string) => void;
}

// After the turn begins with the window open, a press that was meant for the plan must not play the move.
const SETTLE_MS = 900;

const Summary: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <aside className="ww-summary">
    <h3>{title}</h3>
    {children}
  </aside>
);

// The note is added to the result of the action.
type Resolve = (action: ActionType, payload: Record<string, unknown>, note?: string) => Promise<void>;

const useTurn = () => {
  const { gameState, viewerPlayerId, isMyTurn } = useGameState();
  const active = gameState.players[gameState.currentPlayerIndex];
  return { gameState, player: isMyTurn ? active : gameState.players.find(({ id }) => id === viewerPlayerId) ?? active };
};

// The others can take a card while you are still planning.
const GONE = 'The card you had picked was just taken.';

// With only one card on offer there is nothing to choose between.
const firstChoice = (offer: { id: string }[], cardId?: string) => cardId ?? (offer.length === 1 ? offer[0].id : null);

const GatherBody: React.FC<{ resolve: Resolve }> = ({ resolve }) => {
  const { gameState, player } = useTurn();
  const [cardId, setCardId] = useState<string | null>(null);
  const [picked, setPicked] = useState<ResourceOptions>(noReagents);
  const [swapHalves, setSwapHalves] = useState(false);
  const [bonus, setBonus] = useState<Reagent>(REAGENTS[0]);
  const card = player.resourceCards.find(candidate => candidate.id === cardId);
  const canSwap = hasCast(player, 'miracle');
  const bonusCount = castCount(player, 'bloom');

  const [half, raised] = card && swapHalves ? [card.increase, card.gather] : [card?.gather ?? noReagents(), card?.increase ?? noReagents()];
  const shown = shownReagents(gameState, half);
  const limit = gatherLimit(gameState, player, shown);
  const mustPick = limit < reagentTotal(shown);
  const take = mustPick ? picked : shown;
  const isReady = reagentTotal(take) === limit;
  const fromWizards = wizardReagents(player);
  const space = storageLimit(player) - reagentTotal(player.resources);
  const over = reagentTotal(take) + reagentTotal(fromWizards) + bonusCount - space;
  const gathered = addReagents({ ...take }, { ...fromWizards });
  gathered[bonus] += bonusCount;

  const choose = (id: string) => { setCardId(id); setPicked(noReagents()); };

  return (
    <div className="ww-split">
      <div className="ww-offer">
        {player.resourceCards.map(candidate => {
          const [gives, raises] = swapHalves && candidate.id === cardId ? [candidate.increase, candidate.gather] : [candidate.gather, candidate.increase];
          const all = shownReagents(gameState, gives);
          const most = gatherLimit(gameState, player, all);
          return (
          <button
            key={candidate.id}
            type="button"
            data-guide={`card-${candidate.id}`}
            className={`ww-gather-card ${candidate.id === cardId ? 'selected' : ''}`}
            aria-pressed={candidate.id === cardId}
            onClick={() => choose(candidate.id)}
          >
            <span className="ww-gather-label">You gather{most < reagentTotal(all) ? ` ${most} of` : ''}</span>
            <Reagents bundle={all} named />
            <span className="ww-gather-label up">Value goes up</span>
            <Reagents bundle={raises} named />
          </button>
          );
        })}
      </div>
      <Summary title="Your harvest">
        {card ? (
          <>
            {canSwap && (
              <label className="ww-check">
                <input type="checkbox" checked={swapHalves} onChange={event => { setSwapHalves(event.target.checked); setPicked(noReagents()); }} />
                <span>Swap the two halves of the card (Miracle)</span>
              </label>
            )}
            {mustPick ? (
              <>
                <p>Pick {limit} of these:</p>
                <ReagentPicker from={shown} value={picked} limit={limit} onChange={setPicked} />
              </>
            ) : <p>You take <Reagents bundle={shown} named /></p>}
            {reagentTotal(fromWizards) > 0 && <p>Your wizards bring <Reagents bundle={fromWizards} named /></p>}
            {bonusCount > 0 && (
              <label className="ww-field">
                <span>Extra reagent (Bloom)</span>
                <select value={bonus} onChange={event => setBonus(event.target.value as Reagent)}>
                  {REAGENTS.map(reagent => <option key={reagent} value={reagent}>{REAGENT_INFO[reagent].label}</option>)}
                </select>
              </label>
            )}
            <ul>
              {REAGENTS.filter(reagent => raised[reagent] > 0).map(reagent => (
                <li key={reagent}>
                  {REAGENT_INFO[reagent].label} value: {gameState.resources[reagent]} → {Math.min(TRACK_MAX, gameState.resources[reagent] + raised[reagent])} mana
                </li>
              ))}
            </ul>
            <p className={over > 0 ? 'ww-warning' : ''}>
              {over > 0
                ? `You have room for ${Math.max(0, space)} more. After you have had the chance to cast a spell, you put the rest back.`
                : `You have room for ${space} more reagents.`}
            </p>
            <CastPreview player={player} gathered={gathered} />
            <ConfirmButton
              disabled={!isReady}
              onClick={() => resolve('gatherResources', { cardId, take, bonus, swapHalves }, castOutlook(player, gathered).note)}
            >
              {isReady ? 'Gather' : `Pick ${limit - reagentTotal(take)} more`}
            </ConfirmButton>
          </>
        ) : <p>Choose one of your cards.</p>}
      </Summary>
    </div>
  );
};

const ConvertBody: React.FC<{ resolve: Resolve }> = ({ resolve }) => {
  const { gameState, player } = useTurn();
  const [picked, setPicked] = useState<Reagent[]>([]);
  const [quantities, setQuantities] = useState<Partial<Record<Reagent, number>>>({});
  const [from, setFrom] = useState<Reagent | ''>('');
  const [to, setTo] = useState<Reagent>(REAGENTS[0]);
  const [made, setMade] = useState(1);
  const [isMix, setIsMix] = useState(false);
  const [mix, setMix] = useState<ResourceOptions>(noReagents);

  const canTransform = hasCast(player, 'transform');
  const most = from ? Math.floor(player.resources[from] / 2) : 0;
  const transform = canTransform && from && from !== to && most > 0 ? { from, to, count: Math.min(made, most) } : undefined;
  const have: ResourceOptions = { ...player.resources };
  if (transform) {
    have[transform.from] -= 2 * transform.count;
    have[transform.to] += transform.count;
  }

  const maxKinds = hasCast(player, 'adeptConversion') ? 2 : 1;
  const energized = hasCast(player, 'energize');
  const sales = picked.filter(reagent => have[reagent] > 0).map((resource, index) => {
    const quantity = Math.min(quantities[resource] ?? have[resource], have[resource]);
    // Energize works on the first reagent.
    const value = Math.min(TRACK_MAX, gameState.resources[resource] + (energized && index === 0 ? 3 : 0));
    return { resource, quantity, value };
  });
  const toggle = (reagent: Reagent) =>
    setPicked(picked.includes(reagent) ? picked.filter(other => other !== reagent) : [...picked, reagent].slice(-maxKinds));

  const ways = (
    <div className="ww-convert-ways" role="group" aria-label="Way to convert">
      {[false, true].map(way => (
        <button key={String(way)} type="button" data-guide={`convert-way-${way ? 'mix' : 'value'}`} className={`ww-choice ${isMix === way ? 'selected' : ''}`} aria-pressed={isMix === way} onClick={() => setIsMix(way)}>
          <strong>{way ? 'Any mix' : maxKinds > 1 ? 'Up to 2 kinds' : 'One kind'}</strong>
          <span>{way ? '1 mana each' : 'At its value'}</span>
        </button>
      ))}
    </div>
  );

  if (isMix) {
    const held = REAGENTS.reduce((all, reagent) => ({ ...all, [reagent]: player.resources[reagent] }), noReagents());
    // Reagents can change while the player is still planning.
    const given = REAGENTS.reduce((all, reagent) => ({ ...all, [reagent]: Math.min(mix[reagent], held[reagent]) }), noReagents());
    const total = reagentTotal(given);
    return (
      <div className="ww-split">
        <div className="ww-convert">
          {ways}
          <div className="ww-convert-mix"><ReagentPicker from={held} value={given} limit={reagentTotal(held)} onChange={setMix} /></div>
        </div>
        <Summary title="Your trade">
          {reagentTotal(held) === 0 ? <p>You have no reagents yet.</p> : (
            <>
              <button type="button" className="ww-choice" disabled={total === reagentTotal(held)} onClick={() => setMix(held)}><strong>Pick all {reagentTotal(held)}</strong></button>
              <p className="ww-big">+{total} mana</p>
              <ConfirmButton disabled={total === 0} onClick={() => resolve('convertResourcesToMana', { mix: given })}>
                {total === 0 ? 'Choose reagents' : `Convert ${total} reagent${total === 1 ? '' : 's'}`}
              </ConfirmButton>
            </>
          )}
        </Summary>
      </div>
    );
  }

  return (
    <div className="ww-split">
      <div className="ww-convert">
        {ways}
        {canTransform && (
          <div className="ww-field ww-transform">
            <span>First trade 2 for 1 (Transform)</span>
            <select aria-label="Trade away" value={from} onChange={event => {
              const next = event.target.value as Reagent | '';
              setFrom(next);
              if (next === to) setTo(REAGENTS.find(reagent => reagent !== next)!);
            }}>
              <option value="">No trade</option>
              {REAGENTS.filter(reagent => player.resources[reagent] >= 2).map(reagent => (
                <option key={reagent} value={reagent}>{REAGENT_INFO[reagent].label} ({player.resources[reagent]})</option>
              ))}
            </select>
            {from && (
              <>
                <select aria-label="Get" value={to} onChange={event => setTo(event.target.value as Reagent)}>
                  {REAGENTS.map(reagent => <option key={reagent} value={reagent} disabled={reagent === from}>{REAGENT_INFO[reagent].label}</option>)}
                </select>
                <Stepper label="Get" value={Math.min(made, most)} max={most} onChange={setMade} />
              </>
            )}
          </div>
        )}
        {REAGENTS.map(candidate => (
          <button
            key={candidate}
            type="button"
            data-guide={`reagent-${candidate}`}
            className={`ww-convert-row ${picked.includes(candidate) ? 'selected' : ''}`}
            aria-pressed={picked.includes(candidate)}
            disabled={have[candidate] === 0}
            onClick={() => toggle(candidate)}
          >
            <img src={REAGENT_INFO[candidate].icon} alt="" />
            <strong>{REAGENT_INFO[candidate].label}</strong>
            <span>You have {have[candidate]}</span>
            <span>{gameState.resources[candidate]} mana each</span>
          </button>
        ))}
      </div>
      <Summary title="Your trade">
        {maxKinds > 1 && <p>Adept Conversion: you can convert 2 kinds.</p>}
        {energized && <p>Energize: the first one you choose is worth 3 mana more.</p>}
        {sales.map(({ resource, quantity, value }) => (
          <React.Fragment key={resource}>
            <Stepper label={REAGENT_INFO[resource].label} value={quantity} max={have[resource]} onChange={amount => setQuantities({ ...quantities, [resource]: amount })} />
            <p>{REAGENT_INFO[resource].label} value: {value} → {Math.max(1, value - quantity)} mana</p>
          </React.Fragment>
        ))}
        {sales.length > 0 ? (
          <>
            <p className="ww-big">+{sales.reduce((sum, { quantity, value }) => sum + quantity * value, 0)} mana</p>
            <ConfirmButton
              onClick={() => resolve('convertResourcesToMana', {
                resource: sales[0].resource,
                quantity: sales[0].quantity,
                ...(sales[1] ? { second: { resource: sales[1].resource, quantity: sales[1].quantity } } : {}),
                ...(transform ? { transform } : {}),
              })}
            >
              Convert {sales.map(({ resource, quantity }) => `${quantity} ${REAGENT_INFO[resource].label}`).join(' and ')}
            </ConfirmButton>
          </>
        ) : <p>{reagentTotal(have) === 0 ? 'You have no reagents yet.' : 'Choose a reagent.'}</p>}
      </Summary>
    </div>
  );
};

const RecruitBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [wizardId, setWizardId] = useState(firstChoice(gameState.wizardsOnOffer, startId));
  const [bid, setBid] = useState(1);
  useLook(wizardId);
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
        {!wizard && <p>{wizardId ? `${GONE} Choose another wizard.` : 'Choose a wizard.'}</p>}
        {wizard && mana < 1 && <p className="ww-warning">You need at least 1 mana to bid.</p>}
        {wizard && mana >= 1 && (
          <>
            <Stepper label="Bid" value={bid} max={mana} onChange={setBid} />
            <p>You keep {mana - bid} of your {mana} mana.</p>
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
  // Until the player decides, a spell is cast right away if that does something.
  const [wantsCast, setWantsCast] = useState<boolean | null>(null);
  useLook(spellId);
  const spell = gameState.spellsOnOffer.find(card => card.id === spellId);
  const { mana } = player.resources;
  const price = researchCost(gameState);
  const anyNumberOf = spell ? variableCost(spell) : null;
  const missing = spell ? missingToCast(player, spell) : '';
  const waste = spell ? whyWasted(gameState, player, spell) : '';
  const castNow = (wantsCast ?? !waste) && !missing;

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
            <p>To cast it: {anyNumberOf ? `any number of ${REAGENT_INFO[anyNumberOf].label}` : <Reagents bundle={spell.cost} named />}</p>
            <label className={`ww-check ${missing ? 'disabled' : ''}`}>
              <input type="checkbox" checked={castNow} disabled={Boolean(missing)} onChange={event => setWantsCast(event.target.checked)} />
              <span>{missing ? `Can't cast now. You need ${missing} more.` : 'Cast it now'}</span>
            </label>
            {waste && <p className="ww-warning">{waste}.</p>}
            {mana < price && <p className="ww-warning">You need {price - mana} more mana.</p>}
            <ConfirmButton disabled={mana < price} onClick={() => resolve('researchSpell', { spellId, castNow })}>
              {castNow ? 'Research and cast' : 'Research'} {price > 0 ? `for ${price} mana` : 'for free'}
            </ConfirmButton>
          </>
        ) : <p>{spellId ? `${GONE} Choose another spell.` : 'Choose a spell.'}</p>}
      </Summary>
    </div>
  );
};

const BuildBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [towerId, setTowerId] = useState(firstChoice(gameState.towersOnOffer, startId));
  const [choice, setChoice] = useState<'gold' | 'reagents'>('gold');
  useLook(towerId);
  const tower = gameState.towersOnOffer.find(card => card.id === towerId);
  const price = tower ? towerPrice(player, tower) : { gold: 0, reagents: noReagents() };
  const missingGold = player.resources.gold < price.gold ? `${price.gold - player.resources.gold} gold` : '';
  const missing = missingReagents({ ...player.resources }, price.reagents);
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
                { id: 'gold', label: `${price.gold} gold`, missing: missingGold },
                { id: 'reagents', label: reagentTotal(price.reagents) > 0 ? <Reagents bundle={price.reagents} named /> : '0 reagents', missing },
              ]}
            />
            <p>Your storage goes up from {storageLimit(player)} to {storageLimit(player) + 1} reagents.</p>
            <ConfirmButton disabled={!canPay} onClick={() => resolve('createTower', { towerId, paymentMethod: payment })}>
              {canPay ? 'Build the tower' : 'You can\'t pay for this yet'}
            </ConfirmButton>
          </>
        ) : <p>{towerId ? `${GONE} Choose another tower.` : 'Choose a tower.'}</p>}
      </Summary>
    </div>
  );
};

const SummonBody: React.FC<{ resolve: Resolve; startId?: string }> = ({ resolve, startId }) => {
  const { gameState, player } = useTurn();
  const [familiarId, setFamiliarId] = useState(firstChoice(gameState.familiarsOnOffer, startId));
  useLook(familiarId);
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
          ? <FamiliarPower key={familiar.id} familiar={familiar} player={player} onConfirm={(payload, note) => resolve('summonFamiliar', payload, note)} />
          : <p>{familiarId ? `${GONE} Choose another familiar.` : 'Choose a familiar.'}</p>}
      </Summary>
    </div>
  );
};

const HEADINGS = {
  gatherResources: 'Gather reagents',
  convertResourcesToMana: 'Convert to mana',
  recruitWizard: 'Recruit a wizard',
  researchSpell: 'Research a spell',
  createTower: 'Build a tower',
  summonFamiliar: 'Summon a familiar',
} as const;

const TONES: Record<ChosenAction['type'], DialogTone> = {
  gatherResources: 'garden',
  convertResourcesToMana: 'laboratory',
  recruitWizard: 'forest',
  researchSpell: 'library',
  createTower: 'valley',
  summonFamiliar: 'circle',
};

const ActionDialog: React.FC<ActionDialogProps> = ({ action, onClose, onDone, onPlan, onLook }) => {
  const { takeTurn } = useGameState();
  const { player } = useTurn();
  const [error, setError] = useState<string | null>(null);
  const isPlan = Boolean(onPlan);
  const wasPlan = useRef(isPlan);
  const [isSettling, setIsSettling] = useState(false);
  // Before painting, so that the button never shows as ready to play in between.
  useLayoutEffect(() => {
    if (wasPlan.current && !isPlan) setIsSettling(true);
    wasPlan.current = isPlan;
  }, [isPlan]);
  useLayoutEffect(() => {
    if (!isSettling) return;
    const timer = setTimeout(() => setIsSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [isSettling]);
  const [startedAsPlan] = useState(isPlan);
  const actionWindow = useMemo(() => ({ isPlan, isSettling, onLook }), [isPlan, isSettling, onLook]);

  const resolve: Resolve = async (type, payload, note = '') => {
    if (onPlan) {
      onPlan(type, payload, note);
      return;
    }
    const result = await takeTurn(player.id, type, payload);
    // The board follows the duel from here, because the turn isn't over until everyone has bid.
    if (result.ok && type === 'recruitWizard') onClose();
    else if (result.ok) onDone(result.message + note);
    else setError(result.message);
  };

  return (
    <Dialog title={HEADINGS[action.type]} icon={ACTIONS.find(({ type }) => type === action.type)?.icon} tone={TONES[action.type]} onClose={onClose} recall={!isPlan}>
      <ActionWindow.Provider value={actionWindow}>
      {startedAsPlan && !isPlan && <p className="ww-plan-note" role="status">It&rsquo;s your turn!</p>}
      {action.type === 'gatherResources' && <GatherBody resolve={resolve} />}
      {action.type === 'convertResourcesToMana' && <ConvertBody resolve={resolve} />}
      {action.type === 'recruitWizard' && <RecruitBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'researchSpell' && <ResearchBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'createTower' && <BuildBody resolve={resolve} startId={action.cardId} />}
      {action.type === 'summonFamiliar' && (
        <SummonBody resolve={resolve} startId={action.cardId} />
      )}
      </ActionWindow.Provider>
      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </Dialog>
  );
};

export default ActionDialog;
