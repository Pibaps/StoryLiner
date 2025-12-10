import React from 'react';
import { useTypewriter } from '../hooks/useTypewriter';
import './NarrationDisplay.css';

interface NarrationDisplayProps {
  text: string;
  isLatest: boolean;
  playerInput?: string | null;
  turnIndex?: number;
}

export const NarrationDisplay: React.FC<NarrationDisplayProps> = ({ text, isLatest, playerInput, turnIndex }) => {
  const { displayedText, isTyping, skip } = useTypewriter({
    text: isLatest ? text : text,
    speed: isLatest ? 30 : 0,
  });

  const paragraphs = displayedText.split('\n\n').filter(p => p.trim());

  return (
    <div className="narration-display">
      {playerInput && (
        <div className="player-action-display">
          <strong>Tour {turnIndex} - Votre action :</strong>
          <p>{playerInput}</p>
        </div>
      )}
      <div className="narration-content">
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="narration-paragraph">
            {paragraph}
          </p>
        ))}
      </div>
      {isTyping && isLatest && (
        <button className="skip-button" onClick={skip}>
          Passer l'animation →
        </button>
      )}
    </div>
  );
};
