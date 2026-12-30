import React, { useState } from 'react';
import { noReagents } from '../../cardLists/reagents';
import { useGameState } from '../../contexts/GameStateContext';
import type { PromptView } from '../../spellEffects';
import { icon } from '../ui/art';
import Dialog from '../ui/Dialog';
import GameCard from '../ui/GameCard';
import { reagentTotal } from '../ui/gameInfo';
import CastDialog from './CastDialog';
import { ConfirmButton, ReagentPicker } from './controls';

// A choice the game waits for, such as a spell's target. The player has to answer before the turn goes on.
const PromptDialog: React.FC<{ view: PromptView; onAnswered: (message: string) => void }> = ({ view, onAnswered }) => {
  const { gameState, takeTurn } = useGameState();
  const [choiceId, setChoiceId] = useState<string | null>(null);
  const [picked, setPicked] = useState(noReagents);
  const [busy, setBusy] = useState(false);
  const { title, hint, choices, pick } = view;
  const titleIcon = icon(view.prompt.kind === 'storage' ? 'gather' : view.prompt.kind === 'familiar' ? 'summon' : 'research');

  const answer = async (payload: object) => {
    setBusy(true);
    const result = await takeTurn(gameState.players[gameState.currentPlayerIndex].id, 'choose', payload);
    setBusy(false);
    if (result.ok) onAnswered(result.message);
  };

  if (pick) {
    const total = reagentTotal(picked);
    const limit = pick.exactly ?? reagentTotal(pick.from);
    const isReady = pick.exactly !== undefined ? total === pick.exactly : total % 2 === 0;
    const label = pick.exactly === undefined
      ? isReady ? `Turn ${total} into ${total / 2} gold` : 'Pick one more, or one less'
      : isReady ? `Put back ${total}` : `Pick ${pick.exactly - total} more`;
    return (
      <Dialog
        title={title}
        icon={titleIcon}
        hint={hint}
        tone="library"
        size="medium"
        footer={<ConfirmButton disabled={busy || !isReady} onClick={() => answer({ reagents: picked })}>{label}</ConfirmButton>}
      >
        <ReagentPicker from={pick.from} value={picked} limit={limit} onChange={setPicked} />
      </Dialog>
    );
  }

  if (view.prompt.kind === 'cast' && view.prompt.many) return <CastDialog view={view} busy={busy} onAnswer={answer} />;

  const withCards = choices.filter(choice => choice.card);
  const plain = choices.filter(choice => !choice.card);
  const chosen = choices.find(({ id }) => id === choiceId);

  return (
    <Dialog
      title={title}
      icon={titleIcon}
      hint={hint}
      tone="library"
      footer={(
        <ConfirmButton disabled={busy || !chosen} onClick={() => answer({ choiceId })}>
          {!chosen ? 'Make your choice' : view.prompt.kind !== 'cast' ? `Choose: ${chosen.label}` : chosen.card ? `Cast ${chosen.label}` : chosen.label}
        </ConfirmButton>
      )}
    >
      {withCards.length > 0 && (
        <div className="ww-offer">
          {withCards.map(({ id, card, detail, warning }) => (
            <div key={id} className="ww-prompt-card">
              <GameCard {...card!} size="large" owned selected={id === choiceId} onClick={() => setChoiceId(id)} />
              {detail && <span>{detail}</span>}
              {warning && <span className="ww-target-warning">{warning}</span>}
            </div>
          ))}
        </div>
      )}
      {plain.length > 0 && (
        <div className="ww-choices" role="group" aria-label={title}>
          {plain.map(({ id, label, detail, warning }) => (
            <button
              key={id}
              type="button"
              data-guide={`choice-${id}`}
              className={`ww-choice ${id === choiceId ? 'selected' : ''}`}
              aria-pressed={id === choiceId}
              onClick={() => setChoiceId(id)}
            >
              <strong>{label}</strong>
              {detail && <span>{detail}</span>}
              {warning && <span className="ww-target-warning">{warning}</span>}
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
};

export default PromptDialog;
