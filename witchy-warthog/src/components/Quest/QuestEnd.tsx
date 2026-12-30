import React from 'react';
import { useGameState, type GameOptions } from '../../contexts/GameStateContext';
import type { Quest } from '../../quest';
import { avatarPicture } from '../Profile/Avatar';
import { art } from '../ui/art';
import { startQuest } from './startQuest';
import './Quest.css';

const OH_NO = art('https://i.imgur.com/1sk4dDI.png');

interface Props {
  quest: Quest;
  isWon: boolean;
  // Once it is won: what to call that, and a picture of what it brought.
  wonTitle: string;
  prize: React.ReactNode;
  // Missing when it can't be played again.
  retryOptions?: GameOptions;
  waitMs: number;
  // The way on from here.
  children: React.ReactNode;
}

// How a chapter of the story or a holiday's challenge went, on the game over screen.
const QuestEnd: React.FC<Props> = ({ quest, isWon, wonTitle, prize, retryOptions, waitMs, children }) => {
  const { gameState, viewerPlayerId, startSoloGame } = useGameState();
  const tryAgain = () => {
    const me = gameState.players.find(({ id }) => id === viewerPlayerId);
    if (me && retryOptions) startQuest(startSoloGame, quest, retryOptions, me.name, me.displayName);
  };
  return (
    <section className="ww-quest-end ww-revealed" style={{ '--wait': `${waitMs}ms` } as React.CSSProperties} aria-labelledby="quest-end-title">
      {isWon ? <div className="ww-quest-prize">{prize}</div> : <img src={OH_NO} alt="" />}
      <div>
        <h2 id="quest-end-title">{isWon ? wonTitle : quest.title}</h2>
        <blockquote>
          <img src={avatarPicture('wise-warthog')} alt="The Witchy Warthog" />
          <p>{isWon ? quest.after : 'Oh no! Never mind. Dust off your robe, we’ll get them next time.'}</p>
        </blockquote>
        <div className="ww-quest-buttons">
          {!isWon && retryOptions && <button type="button" className="ww-confirm" onClick={tryAgain}>Try again</button>}
          {children}
        </div>
      </div>
    </section>
  );
};

export default QuestEnd;
