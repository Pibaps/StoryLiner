import React, { useState } from 'react';
import { useGame } from '../hooks/useGame';
import { NarrationDisplay } from './NarrationDisplay';
import { PlayerInput } from './PlayerInput';
import { Timeline } from './Timeline';
import { TurnModal } from './TurnModal';
import { GameOver } from './GameOver';
import { exportSaveFile } from '../utils/saveManager';
import type { PowerupType, Turn } from '../types/gameState';
import './Game.css';

export const Game: React.FC = () => {
  const { saveFile, loading, error, outOfGameMessage, startNewGame, submitTurn } = useGame();
  const [selectedTurn, setSelectedTurn] = useState<Turn | null>(null);

  if (!saveFile) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p>Chargement du jeu...</p>
      </div>
    );
  }

  const currentTurn = saveFile.timeline[saveFile.timeline.length - 1];
  const isGameOver = saveFile.game_state_current.core.status === 'finished';

  const handleSubmit = (input: string, powerup: PowerupType | null) => {
    submitTurn(input, powerup);
  };

  const handleExport = () => {
    exportSaveFile(saveFile);
  };

  if (isGameOver) {
    return (
      <div className="game-container">
        <GameOver
          gameState={saveFile.game_state_current}
          onNewGame={startNewGame}
          onExport={handleExport}
        />
      </div>
    );
  }

  return (
    <div className="game-container">
      <header className="game-header">
        <h1 className="game-title">StoryLiner</h1>
        <div className="game-info">
          <span className="turn-counter">Tour {saveFile.game_state_current.core.turn_index}</span>
          <button className="menu-button" onClick={startNewGame} title="Nouvelle partie">
            🔄
          </button>
          <button className="menu-button" onClick={handleExport} title="Exporter">
            💾
          </button>
        </div>
      </header>

      <main className="game-main">
        <div className="narration-section">
          {error && (
            <div className="error-message">
              ⚠️ {error}
            </div>
          )}
          
          {outOfGameMessage && (
            <div className="out-of-game-message">
              ℹ️ {outOfGameMessage}
            </div>
          )}

          {loading && (
            <div className="loading-indicator">
              <div className="loading-spinner small"></div>
              <span>L'IA réfléchit...</span>
            </div>
          )}

          <NarrationDisplay
            text={currentTurn.ai_output.narration}
            isLatest={true}
            playerInput={currentTurn.player_input}
            turnIndex={currentTurn.index}
          />
        </div>

        <div className="input-section">
          <PlayerInput
            onSubmit={handleSubmit}
            disabled={loading || isGameOver}
            powerupsAvailable={saveFile.game_state_current.meta.powerups_available}
          />
        </div>
      </main>

      <footer className="game-footer">
        <Timeline
          turns={saveFile.timeline}
          currentTurnIndex={saveFile.game_state_current.core.turn_index}
          onSelectTurn={setSelectedTurn}
        />
      </footer>

      <TurnModal
        turn={selectedTurn}
        onClose={() => setSelectedTurn(null)}
      />
    </div>
  );
};
