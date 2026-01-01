import { useState, useEffect, useCallback } from 'react';
import type { SaveFile, Turn, PowerupType } from '../types/gameState';
import type { LLMResponse } from '../types/llm';
import { createNewSaveFile } from '../utils/gameInitializer';
import { getStoryById } from '../config/stories/index';
import { applyGameStateUpdates, applyGameStateUpdatesWithMemory } from '../utils/gameStateUpdater';
import { buildLLMRequest } from '../utils/llmRequestBuilder';
import { saveToLocalStorage, loadFromLocalStorage } from '../utils/saveManager';
import { callLLMAPIWithRetry } from '../services/apiService';
import { ActionValidator } from '../utils/actionValidator';
import { detectContradictions, validateStateConsistency, logContradictionResults } from '../utils/llmValidation';  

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
      // No auto-start; wait for story selection in UI
      setSaveFile(null);
    }
  }, []);

  // Start a new game (keeps same story if one is loaded)
  const startNewGame = useCallback(() => {
    let storyConfig = undefined;
    
    // If a game is loaded, reuse its story config
    if (saveFile) {
      const currentStoryId = saveFile.game_state_current.core.theme;
      storyConfig = getStoryById(currentStoryId);
    }
    
    const newSave = createNewSaveFile(storyConfig);
    setSaveFile(newSave);
    saveToLocalStorage(newSave);
    setError(null);
    setOutOfGameMessage(null);
  }, [saveFile]);

  // Submit player input
  const submitTurn = useCallback(
    async (playerInput: string, powerupUsed: PowerupType | null = null) => {
      if (!saveFile || loading) return;

      setLoading(true);
      setError(null);
      setOutOfGameMessage(null);

      try {
        // Validate player action before LLM call
        const validationResult = ActionValidator.validate(
          playerInput,
          saveFile.game_state_current
        );

        if (!validationResult.valid) {
          setError(validationResult.reason || 'Action invalide');
          setLoading(false);
          return;
        }

        // Check for out-of-game requests
        if (ActionValidator.isOutOfGame(playerInput)) {
          setOutOfGameMessage(
            "Ce jeu est centré sur l'histoire. Merci de continuer dans le cadre de la fiction."
          );
          setLoading(false);
          return;
        }

        const storyConfig = getStoryById(saveFile.game_state_current.core.theme);
        // Build LLM request (now includes memory context and world info)
        const llmRequest = buildLLMRequest(
          saveFile.game_state_current,
          playerInput,
          powerupUsed,
          saveFile.timeline,
          storyConfig || undefined
        );

        // Call API with retry logic (max 3 attempts with exponential backoff)
        // This helps handle transient Mistral API timeouts on longer requests
        const { raw: llmRawResponse, response: llmResponse }: { raw: unknown; response: LLMResponse } =
          await callLLMAPIWithRetry(llmRequest, 3);

        // Check for out-of-game violation
        if (llmResponse.flags.out_of_game_violation) {
          setOutOfGameMessage(
            "Ce jeu est centré sur l'histoire. Merci de continuer dans le cadre de la fiction."
          );
          
          // Log out-of-game violation for debugging
          const timestamp = new Date().toISOString();
          const errorLog = `[${timestamp}] out_of_game_violation on turn ${saveFile.game_state_current.core.turn_index}: player_input='${playerInput}'`;
          
          const newSaveFile: SaveFile = {
            ...saveFile,
            debug: {
              ...saveFile.debug,
              error_logs: [...saveFile.debug.error_logs, errorLog],
            },
          };
          
          setSaveFile(newSaveFile);
          saveToLocalStorage(newSaveFile);
          
          setLoading(false);
          return;
        }

        // Detect contradictions in LLM response
        const contradictionResult = detectContradictions(
          saveFile.game_state_current,
          llmResponse.game_state_updates
        );

        if (contradictionResult.hasContradictions) {
          logContradictionResults(contradictionResult);
          
          // Log contradictions to debug
          const timestamp = new Date().toISOString();
          const errorLog = `[${timestamp}] Contradictions on turn ${saveFile.game_state_current.core.turn_index}: ${contradictionResult.contradictions.join('; ')}`;
          
          const newSaveFile: SaveFile = {
            ...saveFile,
            debug: {
              ...saveFile.debug,
              error_logs: [...saveFile.debug.error_logs, errorLog],
            },
          };
          
          setSaveFile(newSaveFile);
          saveToLocalStorage(newSaveFile);
        }

        // Create preliminary turn (needed for memory update)
        const preliminaryTurn: Turn = {
          id: `turn_${saveFile.game_state_current.core.turn_index + 1}_${Date.now()}`,
          index: saveFile.game_state_current.core.turn_index + 1,
          timestamp: new Date().toISOString(),
          turn_type: llmResponse.flags.is_game_over ? 'ending' : 'player',
          player_input: playerInput,
          powerup_used: powerupUsed,
          ai_output: {
            narration: llmResponse.narration,
            turn_summary: llmResponse.turn_summary,
            flags: {
              is_climax: llmResponse.flags.is_climax,
              is_ending: llmResponse.flags.is_game_over,
              ending_type: llmResponse.flags.ending_type as any,
            },
          },
          game_state_after: saveFile.game_state_current, // Temporary
        };

        // Apply updates WITH memory compression
        const newGameState = applyGameStateUpdatesWithMemory(
          saveFile.game_state_current,
          llmResponse.game_state_updates,
          preliminaryTurn,
          saveFile.timeline
        );

        // Check if game is over
        if (llmResponse.flags.is_game_over || llmResponse.game_state_updates.story.ending) {
          newGameState.core.status = 'finished';
        }

        // Validate state consistency
        const inconsistencies = validateStateConsistency(newGameState);
        if (inconsistencies.length > 0) {
          console.warn('⚠️ [State Inconsistencies]', inconsistencies);
          
          const timestamp = new Date().toISOString();
          const errorLog = `[${timestamp}] State inconsistencies: ${inconsistencies.join('; ')}`;
          
          saveFile.debug.error_logs.push(errorLog);
        }

        // NOTE v0.4.1: Extension logic moved entirely to worker.js for single LLM call per turn
        // Dead-end detection and extension are now handled server-side only

        // Create final turn with updated state
        const newTurn: Turn = {
          ...preliminaryTurn,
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
            last_llm_raw_response: llmRawResponse,
            last_llm_clean_response: llmResponse,
          },
        };

        setSaveFile(newSaveFile);
        saveToLocalStorage(newSaveFile);
      } catch (err) {
        console.error('Turn submission error:', err);
        const errorMessage = err instanceof Error ? err.message : 'Une erreur inconnue est survenue.';
        
        // Provide user-friendly error messages
        let userFriendlyMessage = 'Problème de connexion à l\'IA. Réessayez dans quelques instants.';
        
        if (errorMessage.includes('fetch') || errorMessage.includes('network')) {
          userFriendlyMessage = 'Problème de connexion réseau. Vérifiez votre connexion internet.';
        } else if (errorMessage.includes('timeout')) {
          userFriendlyMessage = 'L\'IA met trop de temps à répondre. Réessayez plus tard.';
        } else if (errorMessage.includes('rate limit') || errorMessage.includes('quota')) {
          userFriendlyMessage = 'Limite d\'utilisation atteinte. Réessayez dans quelques minutes.';
        } else if (errorMessage.includes('validation') || errorMessage.includes('schema')) {
          userFriendlyMessage = 'Réponse de l\'IA invalide. L\'équipe technique a été notifiée.';
        }
        
        setError(userFriendlyMessage);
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
    startNewGameWithStoryId: (storyId: string) => {
      const cfg = getStoryById(storyId);
      if (!cfg) {
        console.error(`Story not found: ${storyId}`);
        return;
      }
      const newSave = createNewSaveFile(cfg);
      setSaveFile(newSave);
      saveToLocalStorage(newSave);
      setError(null);
      setOutOfGameMessage(null);
    },
    clearToMenu: () => {
      setSaveFile(null);
    },
    submitTurn,
    usePowerup,
  };
}
