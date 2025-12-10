import React, { useState } from 'react';
import type { Turn } from '../types/gameState';
import './Timeline.css';

interface TimelineProps {
  turns: Turn[];
  currentTurnIndex: number;
  onSelectTurn: (turn: Turn) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ turns, currentTurnIndex, onSelectTurn }) => {
  const [previewTurn, setPreviewTurn] = useState<Turn | null>(null);

  const getTurnIcon = (turn: Turn): string => {
    if (turn.turn_type === 'ending') return '🏁';
    if (turn.turn_type === 'system') return '📖';
    if (turn.powerup_used === 'hint') return '💡';
    if (turn.powerup_used === 'rewind') return '⏮️';
    if (turn.powerup_used === 'boost_scene') return '✨';
    return '👤';
  };

  const getTurnClass = (turn: Turn): string => {
    const classes = ['timeline-card'];
    classes.push(`turn-${turn.turn_type}`);
    if (turn.index === currentTurnIndex) classes.push('current');
    if (turn.ai_output.flags.is_climax) classes.push('climax');
    return classes.join(' ');
  };

  const truncateText = (text: string, maxLength: number = 60): string => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <div className="timeline">
      <div className="timeline-scroll">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={getTurnClass(turn)}
            onMouseEnter={() => setPreviewTurn(turn)}
            onMouseLeave={() => setPreviewTurn(null)}
            onClick={() => onSelectTurn(turn)}
            role="button"
            tabIndex={0}
          >
            <div className="turn-header">
              <span className="turn-icon">{getTurnIcon(turn)}</span>
              <span className="turn-number">Tour {turn.index}</span>
            </div>
            <div className="turn-preview">
              {truncateText(turn.ai_output.narration)}
            </div>
          </div>
        ))}
      </div>

      {previewTurn && (
        <div className="timeline-preview-popup">
          <div className="preview-header">
            <span className="preview-icon">{getTurnIcon(previewTurn)}</span>
            <span className="preview-title">Tour {previewTurn.index}</span>
          </div>
          {previewTurn.player_input && (
            <div className="preview-player-input">
              <strong>Votre action :</strong> {previewTurn.player_input}
            </div>
          )}
          <div className="preview-narration">
            {previewTurn.ai_output.narration}
          </div>
          <div className="preview-hint">
            (Cliquez pour voir la version complète)
          </div>
        </div>
      )}
    </div>
  );
};
