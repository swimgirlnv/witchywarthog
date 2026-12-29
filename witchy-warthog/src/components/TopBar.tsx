import React from 'react';
import { REAGENTS, REAGENT_LABELS } from '../cardLists/reagents';
import { useGameState } from '../contexts/GameStateContext';

const TopBar: React.FC = () => {
  const { gameState } = useGameState();

  const handleLogin = () => {
    // Handle login logic here
    console.log("Login clicked");
  };

  return (
    <div className="top-bar">
      <div className="game-title">Witchy Warthog</div>
      <div className="game-status">
        {gameState ? (
          <div className="resource-status">
            {REAGENTS.map(reagent => (
              <span key={reagent}>{REAGENT_LABELS[reagent]}: {gameState.resources[reagent]}</span>
            ))}
            <span>Gold: {gameState.resources.gold}</span>
            <span>Mana: {gameState.resources.mana}</span>
          </div>
        ) : null}
      </div>
      <button className="login-button" onClick={handleLogin}>Login</button>
    </div>
  );
};

export default TopBar;
