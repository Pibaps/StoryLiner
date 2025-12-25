import React, { useRef, useEffect } from 'react';
import { Turn } from '../types/gameState';
import './NarrationHistory.css';

interface NarrationHistoryProps {
  turns: Turn[];
  currentTurnId?: string;
  scrollToTurnId?: string | null;
}

export const NarrationHistory: React.FC<NarrationHistoryProps> = ({
  turns,
  currentTurnId,
  scrollToTurnId,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const turnRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Auto-scroll to specific turn when requested
  useEffect(() => {
    if (scrollToTurnId && turnRefs.current.has(scrollToTurnId)) {
      const element = turnRefs.current.get(scrollToTurnId);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [scrollToTurnId]);

  // Auto-scroll to bottom on new turn
  useEffect(() => {
    if (containerRef.current && turns.length > 0) {
      const lastTurn = turns[turns.length - 1];
      if (lastTurn.id === currentTurnId) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }
    }
  }, [turns, currentTurnId]);

  return (
    <div className="narration-history" ref={containerRef}>
      <div className="narration-history-content">
        {turns.map((turn, index) => {
          const isLatest = index === turns.length - 1;
          const paragraphs = (turn.ai_output.narration || '').split('\n\n').filter(p => p.trim() !== '');

          return (
            <div
              key={turn.id}
              ref={(el) => {
                if (el) turnRefs.current.set(turn.id, el);
                else turnRefs.current.delete(turn.id);
              }}
              className={`history-turn ${isLatest ? 'latest-turn' : ''}`}
            >
              {/* Player input (right side) */}
              {turn.player_input && (
                <div className="player-message">
                  <div className="message-label">Tour {turn.index}</div>
                  <div className="message-content">{turn.player_input}</div>
                  {turn.powerup_used && (
                    <div className="powerup-badge">
                      {turn.powerup_used === 'hint' && '💡 Indice'}
                      {turn.powerup_used === 'rewind' && '⏮️ Retour'}
                      {turn.powerup_used === 'boost_scene' && '✨ Boost'}
                    </div>
                  )}
                </div>
              )}

              {/* AI response (left side) */}
              <div className="ai-message">
                <div className="message-label">
                  {turn.turn_type === 'system' ? '📖 Système' : '🎭 Narration'}
                  {turn.ai_output.flags.is_climax && ' 🔥'}
                  {turn.ai_output.flags.is_ending && ' 🏁'}
                </div>
                <div className="message-content">
                  {paragraphs.map((paragraph, pIndex) => (
                    <p key={pIndex} className="narration-paragraph">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
