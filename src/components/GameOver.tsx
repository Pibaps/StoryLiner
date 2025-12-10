import React from 'react';
import type { GameState } from '../types/gameState';
import './GameOver.css';

interface GameOverProps {
  gameState: GameState;
  onNewGame: () => void;
  onExport: () => void;
}

export const GameOver: React.FC<GameOverProps> = ({ gameState, onNewGame, onExport }) => {
  const getEndingIcon = (): string => {
    const ending = gameState.story.ending;
    if (!ending) return '🏁';
    if (ending.includes('victoire') || ending.includes('victory')) return '🏆';
    if (ending.includes('échec') || ending.includes('failure')) return '💔';
    if (ending.includes('sacrifice')) return '⚔️';
    return '📖';
  };

  return (
    <div className="game-over">
      <div className="game-over-content">
        <div className="ending-icon">{getEndingIcon()}</div>
        <h1 className="ending-title">Fin de l'histoire</h1>
        
        {gameState.story.ending && (
          <div className="ending-description">
            <p>{gameState.story.ending}</p>
          </div>
        )}

        <div className="stats">
          <div className="stat-item">
            <span className="stat-label">Tours joués</span>
            <span className="stat-value">{gameState.core.turn_index}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Fils résolus</span>
            <span className="stat-value">{gameState.story.resolved_threads.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Objets trouvés</span>
            <span className="stat-value">{gameState.player.inventory.length}</span>
          </div>
        </div>

        <div className="resolved-threads">
          <h3>Fils d'histoire résolus :</h3>
          <ul>
            {gameState.story.resolved_threads.map((thread, index) => (
              <li key={index}>✓ {thread}</li>
            ))}
          </ul>
        </div>

        <div className="actions">
          <button className="action-button primary" onClick={onNewGame}>
            🎮 Nouvelle partie
          </button>
          <button className="action-button secondary" onClick={onExport}>
            💾 Exporter la partie
          </button>
        </div>
      </div>
    </div>
  );
};
