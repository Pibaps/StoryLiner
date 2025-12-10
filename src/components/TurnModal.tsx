import React from 'react';
import type { Turn } from '../types/gameState';
import './TurnModal.css';

interface TurnModalProps {
  turn: Turn | null;
  onClose: () => void;
}

export const TurnModal: React.FC<TurnModalProps> = ({ turn, onClose }) => {
  if (!turn) return null;

  const getTurnIcon = (turn: Turn): string => {
    if (turn.turn_type === 'ending') return '🏁';
    if (turn.turn_type === 'system') return '📖';
    if (turn.powerup_used === 'hint') return '💡';
    if (turn.powerup_used === 'rewind') return '⏮️';
    if (turn.powerup_used === 'boost_scene') return '✨';
    return '👤';
  };

  return (
    <div className="turn-modal-overlay" onClick={onClose}>
      <div className="turn-modal-content" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>

        <div className="modal-header">
          <span className="modal-icon">{getTurnIcon(turn)}</span>
          <h2 className="modal-title">Tour {turn.index}</h2>
          <span className="modal-time">
            {new Date(turn.timestamp).toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </span>
        </div>

        {turn.player_input && (
          <div className="modal-section player-input-section">
            <h3>Votre action</h3>
            <p className="player-input-text">{turn.player_input}</p>
            {turn.powerup_used && (
              <div className="powerup-used">
                Power-up utilisé: {
                  turn.powerup_used === 'hint' ? '💡 Indice' :
                  turn.powerup_used === 'rewind' ? '⏮️ Retour' :
                  turn.powerup_used === 'boost_scene' ? '✨ Boost' :
                  turn.powerup_used
                }
              </div>
            )}
          </div>
        )}

        <div className="modal-section narration-section">
          <h3>Narration</h3>
          <div className="narration-full">
            {turn.ai_output.narration.split('\n\n').map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>
        </div>

        {turn.ai_output.flags.is_climax && (
          <div className="modal-flag climax-flag">
            🔥 Moment crucial!
          </div>
        )}

        {turn.ai_output.flags.is_ending && (
          <div className="modal-flag ending-flag">
            🏁 Fin de l'histoire - {turn.ai_output.flags.ending_type}
          </div>
        )}

        <button className="modal-close-button" onClick={onClose}>
          Fermer
        </button>
      </div>
    </div>
  );
};
