import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../hooks/useGame';
import { ParticleBackground } from './ParticleBackground';
import { NarrationHistory } from './NarrationHistory';
import { PlayerInput, PlayerInputRef } from './PlayerInput';
import { Timeline } from './Timeline';
import { GameOver } from './GameOver';
import { exportSaveFile } from '../utils/saveManager';
import { SituationPanel } from './SituationPanel';
import { GenieFiltersDefs } from './GenieFiltersDefs';
import { getStoryById } from '../config/stories/index';
import type { PowerupType } from '../types/gameState';
import './Game.css';

export const Game: React.FC<{ onReturnToMenu?: () => void }> = ({ onReturnToMenu }) => {
  const { saveFile, loading, error, outOfGameMessage, startNewGame, submitTurn } = useGame();
  const [scrollToTurnId, setScrollToTurnId] = useState<string | null>(null);
  const playerInputRef = useRef<PlayerInputRef>(null);
  const situationButtonRef = useRef<HTMLButtonElement>(null);
  const [wasLoading, setWasLoading] = useState(false);
  const [showSituation, setShowSituation] = useState(false);
  const [hasShownInitialBriefing, setHasShownInitialBriefing] = useState(false);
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

  // Show initial briefing at turn 0
  useEffect(() => {
    if (saveFile && saveFile.game_state_current.core.turn_index === 0 && !hasShownInitialBriefing) {
      const timer = setTimeout(() => {
        setShowSituation(true);
        setHasShownInitialBriefing(true);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [saveFile, hasShownInitialBriefing]);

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
  const storyConfig = getStoryById(saveFile.game_state_current.core.theme);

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
      <GenieFiltersDefs />

      {/* Floating action buttons - Desktop */}
      <div className="floating-buttons desktop-only">
        <button className="floating-button" onClick={toggleTheme} title={isDarkMode ? 'Mode clair' : 'Mode sombre'}>
          {isDarkMode ? '☀️' : '🌙'}
        </button>
        <button className="floating-button" onClick={startNewGame} title="Nouvelle partie">
          🔄
        </button>
        <button className="floating-button" onClick={handleExport} title="Exporter">
          💾
        </button>
        <button 
          ref={situationButtonRef}
          className="floating-button" 
          onClick={() => setShowSituation(true)} 
          title="Fiche personnage"
        >
          📋
        </button>
        <button className="floating-button" onClick={onReturnToMenu} title="Retour menu">
          🏠
        </button>
      </div>

      {/* Bottom navigation - Mobile */}
      <nav className="bottom-nav mobile-only">
        <button className="nav-button" onClick={toggleTheme} title={isDarkMode ? 'Mode clair' : 'Mode sombre'}>
          <span className="nav-icon">{isDarkMode ? '☀️' : '🌙'}</span>
          <span className="nav-label">Thème</span>
        </button>
        <button className="nav-button" onClick={startNewGame} title="Nouvelle partie">
          <span className="nav-icon">🔄</span>
          <span className="nav-label">Nouveau</span>
        </button>
        <button className="nav-button" onClick={handleExport} title="Exporter">
          <span className="nav-icon">💾</span>
          <span className="nav-label">Exporter</span>
        </button>
        <button 
          ref={situationButtonRef}
          className="nav-button" 
          onClick={() => setShowSituation(true)} 
          title="Fiche personnage"
        >
          <span className="nav-icon">📋</span>
          <span className="nav-label">Fiche</span>
        </button>
        <button className="nav-button" onClick={onReturnToMenu} title="Retour menu">
          <span className="nav-icon">🏠</span>
          <span className="nav-label">Menu</span>
        </button>
      </nav>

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
          
          {/* Timeline moved here on mobile to fill empty space */}
          <div className="timeline-mobile-container">
            <Timeline
              turns={saveFile.timeline}
              currentTurnIndex={saveFile.game_state_current.core.turn_index}
              onSelectTurn={handleTimelineClick}
            />
          </div>
        </div>

        {/* Timeline at bottom - Desktop only */}
        <div className="timeline-desktop-container">
          <Timeline
            turns={saveFile.timeline}
            currentTurnIndex={saveFile.game_state_current.core.turn_index}
            onSelectTurn={handleTimelineClick}
          />
        </div>
      </main>

      {showSituation && (
        <SituationPanel
          gameState={saveFile.game_state_current}
          storyConfig={storyConfig}
          buttonRef={situationButtonRef}
          onClose={() => setShowSituation(false)}
        />
      )}
    </div>
  );
};
