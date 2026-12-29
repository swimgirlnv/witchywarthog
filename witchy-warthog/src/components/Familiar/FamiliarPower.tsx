import React, { useState } from 'react';
import { Familiar, useGameState } from '../../contexts/GameStateContext';
import { countBySchool, ownedCards } from '../../scoring';
import { ConfirmButton, PaymentChoice } from '../PlayerActions/controls';
import Reagents from '../ui/Reagents';
import { addReagents, missingReagents } from '../ui/gameInfo';

type Power = 'scoreSchool' | 'gatherResourcesAndCastSpells' | 'newResearch' | 'enterDungeon';

interface FamiliarPowerProps {
  familiar: Familiar;
  onDone: (message: string) => void;
  onEnterDungeon: () => void;
  onNewResearch: () => void;
  onError: (message: string) => void;
}

const FamiliarPower: React.FC<FamiliarPowerProps> = ({ familiar, onDone, onEnterDungeon, onNewResearch, onError }) => {
  const { gameState, takeTurn } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  const [choice, setChoice] = useState<'mana' | 'reagents'>('mana');
  const [power, setPower] = useState<Power | null>(null);
  const [pickedSpellIds, setPickedSpellIds] = useState<string[]>([]);

  const school = familiar.power.name;
  const missingMana = player.resources.mana < familiar.cost ? `${familiar.cost - player.resources.mana} mana` : '';
  const missing = missingReagents({ ...player.resources }, familiar.reagentCost);
  const payment = choice === 'mana' && missingMana && !missing ? 'reagents'
    : choice === 'reagents' && missing && !missingMana ? 'mana' : choice;
  const canPay = payment === 'mana' ? !missingMana : !missing;

  // The new familiar counts toward its own school (rulebook page 12).
  const schoolGold = (countBySchool(ownedCards(player))[school] ?? 0) + 1;

  const uncast = player.spells.filter(spell => !spell.isCast);
  const paid = payment === 'reagents'
    ? addReagents({ ...player.resources }, familiar.reagentCost, -1)
    : { ...player.resources };
  const afterGather = addReagents(paid, familiar.gather);
  // Paying another way can put a picked spell out of reach, so only count the ones that still fit.
  const { left, spellIds } = pickedSpellIds.reduce((budget, id) => {
    const spell = uncast.find(card => card.id === id);
    if (!spell || missingReagents(budget.left, spell.cost)) return budget;
    return { left: addReagents(budget.left, spell.cost, -1), spellIds: [...budget.spellIds, id] };
  }, { left: afterGather, spellIds: [] as string[] });

  const powers: { id: Power; title: string; text: React.ReactNode; unavailable?: string }[] = [
    {
      id: 'scoreSchool',
      title: `Score ${school}: +${schoolGold} gold`,
      text: `1 gold for each ${school} card you own, counting this one.`,
    },
    {
      id: 'gatherResourcesAndCastSpells',
      title: 'Gather and cast',
      text: <>Take <Reagents bundle={familiar.gather} named />, then cast as many of your spells as you can pay for.</>,
    },
    {
      id: 'newResearch',
      title: 'New research',
      text: 'Replace the 4 spells on offer, then take one for free.',
      unavailable: gameState.spellDeck.length + gameState.spellsOnOffer.length === 0 ? 'No spells are left.' : undefined,
    },
    {
      id: 'enterDungeon',
      title: 'Enter the dungeon',
      text: 'Draw cards for treasure and stop when you like. A second monster means you leave with nothing.',
      unavailable: gameState.dungeonDeck.length === 0 ? 'The dungeon is empty.' : undefined,
    },
  ];

  const confirm = async () => {
    const result = await takeTurn(player.id, 'summonFamiliar', {
      familiarId: familiar.id, action: power, paymentMethod: payment, spellIds,
    });
    if (!result.ok) onError(result.message);
    else if (power === 'enterDungeon') onEnterDungeon();
    else if (power === 'newResearch') onNewResearch();
    else onDone(result.message);
  };

  return (
    <>
      <PaymentChoice
        value={payment}
        onChange={setChoice}
        options={[
          { id: 'mana', label: `${familiar.cost} mana`, missing: missingMana },
          { id: 'reagents', label: <Reagents bundle={familiar.reagentCost} named />, missing },
        ]}
      />
      <h4>Choose its power</h4>
      <div className="ww-powers" role="group" aria-label="Familiar power">
        {powers.map(({ id, title, text, unavailable }) => (
          <button
            key={id}
            type="button"
            className={`ww-choice ${power === id ? 'selected' : ''}`}
            aria-pressed={power === id}
            disabled={Boolean(unavailable)}
            onClick={() => setPower(id)}
          >
            <strong>{title}</strong>
            <span>{unavailable ?? text}</span>
          </button>
        ))}
      </div>
      {power === 'gatherResourcesAndCastSpells' && (
        <div className="ww-spell-picks">
          <h4>Spells to cast</h4>
          {uncast.length === 0 && <p>You have no spells waiting to be cast.</p>}
          {uncast.map(spell => {
            const picked = spellIds.includes(spell.id);
            const lacking = picked ? '' : missingReagents(left, spell.cost);
            return (
              <label key={spell.id} className={`ww-check ${lacking ? 'disabled' : ''}`}>
                <input
                  type="checkbox"
                  checked={picked}
                  disabled={Boolean(lacking)}
                  onChange={() => setPickedSpellIds(picked ? spellIds.filter(id => id !== spell.id) : [...spellIds, spell.id])}
                />
                <span>
                  <strong>{spell.name}</strong> <Reagents bundle={spell.cost} />
                  <small>{lacking ? `You need ${lacking} more.` : spell.description}</small>
                </span>
              </label>
            );
          })}
        </div>
      )}
      <ConfirmButton disabled={!canPay || !power} onClick={confirm}>
        {!canPay ? 'You can\'t pay for this yet' : power ? `Summon ${familiar.name}` : 'Choose a power first'}
      </ConfirmButton>
    </>
  );
};

export default FamiliarPower;
