import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../hooks/useGame';
import { ParticleBackground } from './ParticleBackground';
import { NarrationHistory } from './NarrationHistory';
import { PlayerInput, PlayerInputRef } from './PlayerInput';
import { Timeline } from './Timeline';
import { GameOver } from './GameOver';
import { exportSaveFile } from '../utils/saveManager';
import type { PowerupType } from '../types/gameState';
import './Game.css';

export const Game: React.FC = () => {
  const { saveFile, loading, error, outOfGameMessage, startNewGame, submitTurn } = useGame();
  const [scrollToTurnId, setScrollToTurnId] = useState<string | null>(null);
  const playerInputRef = useRef<PlayerInputRef>(null);
  const [wasLoading, setWasLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // Load theme from localStorage or default to dark
    const saved = localStorage.getItem('storyliner-theme');
    return saved ? saved === 'dark' : true;
  });

  // Apply theme to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDarkMode ? 'dark' : 'light');
    localStorage.setItem('storyliner-theme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
  };

  // Track when loading starts
  useEffect(() => {
    setWasLoading(loading);
  }, [loading]);

  // Clear input only on successful submission
  useEffect(() => {
    if (wasLoading && !loading && !error && playerInputRef.current) {
      playerInputRef.current.clearInput();
    }
  }, [wasLoading, loading, error]);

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

  const handleTimelineClick = (turnId: string) => {
    setScrollToTurnId(turnId);
    // Reset after scrolling
    setTimeout(() => setScrollToTurnId(null), 1000);
  };

  if (isGameOver) {
    return (
      <div className="game-container">
        <ParticleBackground isDarkMode={isDarkMode} />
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
      <ParticleBackground isDarkMode={isDarkMode} />

      {/* Floating action buttons */}
      <div className="floating-buttons">
        <button className="floating-button" onClick={toggleTheme} title={isDarkMode ? 'Mode clair' : 'Mode sombre'}>
          {isDarkMode ? '☀️' : '🌙'}
        </button>
        <button className="floating-button" onClick={startNewGame} title="Nouvelle partie">
          🔄
        </button>
        <button className="floating-button" onClick={handleExport} title="Exporter">
          💾
        </button>
      </div>

      <main className="game-main">
        {/* Narration history with scrollable view */}
        <NarrationHistory
          turns={saveFile.timeline}
          currentTurnId={currentTurn.id}
          scrollToTurnId={scrollToTurnId}
        />

        {/* Error/Loading Messages */}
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

        {/* Player input */}
        <div className="input-section">
          <PlayerInput
            ref={playerInputRef}
            onSubmit={handleSubmit}
            disabled={loading || isGameOver}
            powerupsAvailable={saveFile.game_state_current.meta.powerups_available}
          />
        </div>

        {/* Timeline at bottom */}
        <Timeline
          turns={saveFile.timeline}
          currentTurnIndex={saveFile.game_state_current.core.turn_index}
          onSelectTurn={handleTimelineClick}
        />
      </main>
    </div>
  );
};
