import React, { useState } from 'react';
import { Familiar, useGameState } from '../../contexts/GameStateContext';
import { familiarPrice } from '../../rules';
import { familiarGold } from '../../scoring';
import { familiarPowerIsOpen, type FamiliarPowerId } from '../../spellEffects';
import CastPreview, { castOutlook } from '../PlayerActions/CastPreview';
import { ConfirmButton } from '../PlayerActions/controls';
import Reagents from '../ui/Reagents';

interface FamiliarPowerProps {
  familiar: Familiar;
  onDone: (message: string) => void;
  onError: (message: string) => void;
}

const FamiliarPower: React.FC<FamiliarPowerProps> = ({ familiar, onDone, onError }) => {
  const { gameState, takeTurn } = useGameState();
  const player = gameState.players[gameState.currentPlayerIndex];
  const [power, setPower] = useState<FamiliarPowerId | null>(null);

  const school = familiar.power.name;
  const price = familiarPrice(player, familiar);
  const missingMana = price - player.resources.mana;
  // The new familiar counts toward its own school (rulebook page 12).
  const schoolGold = familiarGold({ ...player, familiars: [...player.familiars, familiar] }, school);

  const powers: { id: FamiliarPowerId; title: string; text: React.ReactNode; closed?: string }[] = [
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
      closed: 'No spells are left.',
    },
    {
      id: 'enterDungeon',
      title: 'Enter the dungeon',
      text: player.obscured
        ? 'A rival cast Obscure on you, so this trip will fail. The one after it will work again.'
        : 'Draw cards for treasure and stop when you like. Too many hits means you leave with nothing.',
      closed: 'The dungeon has no treasure left.',
    },
  ];

  const confirm = async () => {
    const result = await takeTurn(player.id, 'summonFamiliar', { familiarId: familiar.id, action: power });
    const note = power === 'gatherResourcesAndCastSpells' ? castOutlook(player, familiar.gather).note : '';
    if (result.ok) onDone(result.message + note);
    else onError(result.message);
  };

  return (
    <>
      <p>It costs {price} mana. You have {player.resources.mana}.</p>
      {missingMana > 0 && <p className="ww-warning">You need {missingMana} more mana.</p>}
      <h4>Choose its power</h4>
      <div className="ww-powers" role="group" aria-label="Familiar power">
        {powers.map(({ id, title, text, closed }) => {
          const isOpen = familiarPowerIsOpen(gameState, id);
          return (
            <button
              key={id}
              type="button"
              className={`ww-choice ${power === id ? 'selected' : ''}`}
              aria-pressed={power === id}
              disabled={!isOpen}
              onClick={() => setPower(id)}
            >
              <strong>{title}</strong>
              <span>{isOpen ? text : closed}</span>
            </button>
          );
        })}
      </div>
      {power === 'gatherResourcesAndCastSpells' && <CastPreview player={player} gathered={familiar.gather} many />}
      <ConfirmButton disabled={missingMana > 0 || !power} onClick={confirm}>
        {missingMana > 0 ? 'You can\'t pay for this yet' : power ? `Summon ${familiar.name}` : 'Choose a power first'}
      </ConfirmButton>
    </>
  );
};

export default FamiliarPower;
