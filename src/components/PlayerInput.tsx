import React, { useState, forwardRef, useImperativeHandle } from 'react';
import type { PowerupType } from '../types/gameState';
import './PlayerInput.css';

interface PlayerInputProps {
  onSubmit: (input: string, powerup: PowerupType | null) => void;
  disabled: boolean;
  powerupsAvailable: {
    hint: number;
    rewind: number;
    boost_scene: number;
  };
}

export interface PlayerInputRef {
  clearInput: () => void;
}

export const PlayerInput = forwardRef<PlayerInputRef, PlayerInputProps>(({
  onSubmit,
  disabled,
  powerupsAvailable,
}, ref) => {
  const [input, setInput] = useState('');
  const [selectedPowerup, setSelectedPowerup] = useState<PowerupType | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !disabled) {
      onSubmit(input.trim(), selectedPowerup);
      // Don't clear input here - let parent handle success/failure
    }
  };

  const clearInput = () => {
    setInput('');
    setSelectedPowerup(null);
  };

  // Expose clearInput via ref
  useImperativeHandle(ref, () => ({
    clearInput,
  }));

  const togglePowerup = (powerup: PowerupType) => {
    if (powerup === 'other') return;
    const powerupKey = powerup as 'hint' | 'rewind' | 'boost_scene';
    if (powerupsAvailable[powerupKey] > 0) {
      setSelectedPowerup(selectedPowerup === powerup ? null : powerup);
    }
  };

  return (
    <div className="player-input">
      <div className="powerups-bar">
        <button
          type="button"
          className={`powerup-button ${selectedPowerup === 'hint' ? 'selected' : ''} ${powerupsAvailable.hint === 0 ? 'disabled' : ''}`}
          onClick={() => togglePowerup('hint' as PowerupType)}
          disabled={powerupsAvailable.hint === 0 || disabled}
          title="Obtenir un indice"
        >
          💡 Indice ({powerupsAvailable.hint})
        </button>
        <button
          type="button"
          className={`powerup-button ${selectedPowerup === 'rewind' ? 'selected' : ''} ${powerupsAvailable.rewind === 0 ? 'disabled' : ''}`}
          onClick={() => togglePowerup('rewind' as PowerupType)}
          disabled={powerupsAvailable.rewind === 0 || disabled}
          title="Revenir en arrière"
        >
          ⏮️ Retour ({powerupsAvailable.rewind})
        </button>
        <button
          type="button"
          className={`powerup-button ${selectedPowerup === 'boost_scene' ? 'selected' : ''} ${powerupsAvailable.boost_scene === 0 ? 'disabled' : ''}`}
          onClick={() => togglePowerup('boost_scene' as PowerupType)}
          disabled={powerupsAvailable.boost_scene === 0 || disabled}
          title="Booster la scène"
        >
          ✨ Boost ({powerupsAvailable.boost_scene})
        </button>
      </div>

      <form onSubmit={handleSubmit} className="input-form">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Que faites-vous ?"
          className="input-field"
          data-testid="player-input"
          disabled={disabled}
          maxLength={500}
        />
        <button
          type="submit"
          className="submit-button"
          data-testid="player-submit"
          aria-label={disabled ? 'En attente' : 'Envoyer'}
          disabled={!input.trim() || disabled}
        >
          {disabled ? '⏳' : '→'}
        </button>
      </form>

      {selectedPowerup && (
        <div className="powerup-indicator">
          Power-up sélectionné : {
            selectedPowerup === 'hint' ? '💡 Indice' :
            selectedPowerup === 'rewind' ? '⏮️ Retour' :
            '✨ Boost'
          }
        </div>
      )}
    </div>
  );
});

export default PlayerInput;
