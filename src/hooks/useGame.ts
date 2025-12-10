import { useState, useEffect, useCallback } from 'react';
import type { SaveFile, Turn, PowerupType } from '../types/gameState';
import type { LLMResponse } from '../types/llm';
import { createNewSaveFile } from '../utils/gameInitializer';
import { applyGameStateUpdates } from '../utils/gameStateUpdater';
import { buildLLMRequest } from '../utils/llmRequestBuilder';
import { saveToLocalStorage, loadFromLocalStorage } from '../utils/saveManager';
import { callLLMAPI } from '../services/apiService';

export function useGame() {
  const [saveFile, setSaveFile] = useState<SaveFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outOfGameMessage, setOutOfGameMessage] = useState<string | null>(null);

  // Initialize or load game
  useEffect(() => {
    const existingSave = loadFromLocalStorage();
    if (existingSave) {
      setSaveFile(existingSave);
    } else {
      const newSave = createNewSaveFile();
      setSaveFile(newSave);
      saveToLocalStorage(newSave);
    }
  }, []);

  // Start a new game
  const startNewGame = useCallback(() => {
    const newSave = createNewSaveFile();
    setSaveFile(newSave);
    saveToLocalStorage(newSave);
    setError(null);
    setOutOfGameMessage(null);
  }, []);

  // Submit player input
  const submitTurn = useCallback(
    async (playerInput: string, powerupUsed: PowerupType | null = null) => {
      if (!saveFile || loading) return;

      setLoading(true);
      setError(null);
      setOutOfGameMessage(null);

      try {
        // Build LLM request
        const llmRequest = buildLLMRequest(
          saveFile.game_state_current,
          playerInput,
          powerupUsed
        );

        // Call API
        let llmResponse: LLMResponse = await callLLMAPI(llmRequest);

        // Heuristic to detect a "dead-end" narration (player action described but no reaction)
        const isDeadEnd = (narration: string, playerInputText: string) => {
          if (!narration || narration.trim().length === 0) return false;
          const normalize = (s: string) => s.toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
          const narrationNorm = normalize(narration);
          const playerNorm = normalize(playerInputText);

          // If the narration explicitly repeats the player's input at the end, it's a dead-end
          if (playerNorm && narrationNorm.endsWith(playerNorm)) return true;

          // Extract last sentence
          const sentences = narration.split(/[\.\?\!]+/).map(s => s.trim()).filter(Boolean);
          const lastSentence = sentences.length > 0 ? normalize(sentences[sentences.length - 1]) : narrationNorm;

          // If the last sentence refers explicitly to an NPC reaction or environmental event, it's OK
          const reactionKeywords = ['dit', 'répond', 'réplique', 'réagit', 'soupire', 'regarde', 'hausse', 'hoche', 'observe', 'semble', 'semble', 'lui montre', 'lui tend', 'arrive', 'apparaît', 'réplique', 'prend', 'déclare'];
          for (const k of reactionKeywords) {
            if (lastSentence.includes(k)) return false;
          }

          // If last sentence explicitly contains an NPC name, consider it OK
          const npcNames = Object.values(saveFile?.game_state_current?.npcs || {}).map(n => n.name?.toLowerCase()).filter(Boolean);
          for (const nm of npcNames) {
            if (lastSentence.includes(nm)) return false;
          }

          // If last sentence starts with a pronoun (tu/vous/je) or contains the player's normalized content, it's likely the player's action
          if (lastSentence.startsWith('tu ') || lastSentence.startsWith('vous ') || lastSentence.startsWith('je ') || lastSentence.includes(playerNorm)) {
            return true;
          }

          // Fallback: if last sentence is short (<20 chars) and doesn't include reaction keyword -> dead-end
          if (lastSentence.length < 30) return true;

          return false;
        };

        // NOTE: Dead-end handling moved below after applying base updates

        // Check for out-of-game violation
        if (llmResponse.flags.out_of_game_violation) {
          setOutOfGameMessage(
            "Ce jeu est centré sur l'histoire. Merci de continuer dans le cadre de la fiction."
          );
          setLoading(false);
          return;
        }

        // Apply updates
        const newGameState = applyGameStateUpdates(
          saveFile.game_state_current,
          llmResponse.game_state_updates
        );

        // Check if game is over
        if (llmResponse.flags.is_game_over || llmResponse.game_state_updates.story.ending) {
          newGameState.core.status = 'finished';
        }

        // If the LLM produced a dead-end narration, attempt a single extension request
        if (isDeadEnd(llmResponse.narration, playerInput) && newGameState.core.status !== 'finished') {
          try {
            const extensionInstruction = `${playerInput} — Extension: ajoute la réaction d'un PNJ ou un événement concret en conséquence, sans poser directement de question au joueur; termine par un élément qui incite le joueur à agir (ex: une information nouvelle, un choix implicite).`;
            const extensionRequest = buildLLMRequest(newGameState, extensionInstruction, powerupUsed as any);
            const extensionResponse: LLMResponse = await callLLMAPI(extensionRequest);

            if (extensionResponse && extensionResponse.narration) {
              llmResponse.narration = llmResponse.narration.trim() + '\n\n' + extensionResponse.narration.trim();

              if (extensionResponse.game_state_updates) {
                const mergedState = applyGameStateUpdates(newGameState, extensionResponse.game_state_updates);
                Object.assign(newGameState, mergedState);
              }

              // Merge flags from extension
              llmResponse.flags.is_game_over = llmResponse.flags.is_game_over || extensionResponse.flags.is_game_over;
              llmResponse.flags.is_climax = llmResponse.flags.is_climax || extensionResponse.flags.is_climax;
              if (extensionResponse.flags.ending_type) {
                llmResponse.flags.ending_type = extensionResponse.flags.ending_type;
              }

              if (extensionResponse.flags.is_game_over || extensionResponse.game_state_updates?.story?.ending) {
                newGameState.core.status = 'finished';
              }
            }
          } catch (extErr) {
            console.warn('Extension request failed:', extErr);
          }
        }

        // Create new turn
        const newTurn: Turn = {
          id: `turn_${newGameState.core.turn_index}_${Date.now()}`,
          index: newGameState.core.turn_index,
          timestamp: new Date().toISOString(),
          turn_type: llmResponse.flags.is_game_over ? 'ending' : 'player',
          player_input: playerInput,
          powerup_used: powerupUsed,
          ai_output: {
            narration: llmResponse.narration,
            flags: {
              is_climax: llmResponse.flags.is_climax,
              is_ending: llmResponse.flags.is_game_over,
              ending_type: llmResponse.flags.ending_type as any,
            },
          },
          game_state_after: newGameState,
        };

        // Update save file
        const newSaveFile: SaveFile = {
          ...saveFile,
          metadata: {
            ...saveFile.metadata,
            last_played_at: new Date().toISOString(),
          },
          game_state_current: newGameState,
          timeline: [...saveFile.timeline, newTurn],
          debug: {
            ...saveFile.debug,
            last_llm_request: llmRequest,
            last_llm_raw_response: llmResponse,
            last_llm_clean_response: llmResponse,
          },
        };

        setSaveFile(newSaveFile);
        saveToLocalStorage(newSaveFile);
      } catch (err) {
        console.error('Turn submission error:', err);
        setError(
          err instanceof Error ? err.message : 'Une erreur est survenue lors du traitement de votre action.'
        );
      } finally {
        setLoading(false);
      }
    },
    [saveFile, loading]
  );

  // Use powerup
  const usePowerup = useCallback(
    (powerupType: PowerupType) => {
      if (!saveFile) return false;

      const available = saveFile.game_state_current.meta.powerups_available;
      
      if (available[powerupType as keyof typeof available] > 0) {
        const newSaveFile = { ...saveFile };
        newSaveFile.game_state_current.meta.powerups_available[powerupType as keyof typeof available] -= 1;
        setSaveFile(newSaveFile);
        saveToLocalStorage(newSaveFile);
        return true;
      }
      
      return false;
    },
    [saveFile]
  );

  return {
    saveFile,
    loading,
    error,
    outOfGameMessage,
    startNewGame,
    submitTurn,
    usePowerup,
  };
}
