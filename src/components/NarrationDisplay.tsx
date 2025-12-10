import React from 'react';
import { useTypewriter } from '../hooks/useTypewriter';
import './NarrationDisplay.css';

interface NarrationDisplayProps {
  text: string;
  isLatest: boolean;
}

export const NarrationDisplay: React.FC<NarrationDisplayProps> = ({ text, isLatest }) => {
  const { displayedText, isTyping, skip } = useTypewriter({
    text: isLatest ? text : text,
    speed: isLatest ? 30 : 0,
  });

  const paragraphs = displayedText.split('\n\n').filter(p => p.trim());

  return (
    <div className="narration-display">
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
