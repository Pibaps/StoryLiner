import React from 'react';
import type { Turn } from '../types/gameState';
import './Timeline.css';

interface TimelineProps {
  turns: Turn[];
  currentTurnIndex: number;
  onSelectTurn: (turnId: string) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ turns, currentTurnIndex, onSelectTurn }) => {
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

  return (
    <div className="timeline">
      <div className="timeline-scroll">
        {turns.map((turn) => (
          <button
            key={turn.id}
            className={getTurnClass(turn)}
            onClick={() => onSelectTurn(turn.id)}
            title={`Voir le tour ${turn.index}`}
          >
            <span className="turn-icon">{getTurnIcon(turn)}</span>
            <span className="turn-summary">
              {turn.index === 0 ? 'Début' : turn.ai_output.turn_summary}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
