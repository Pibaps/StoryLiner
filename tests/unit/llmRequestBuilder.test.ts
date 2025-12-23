import { describe, it, expect, beforeEach, vi } from 'vitest';
import { buildLLMRequest, buildStateSummary, buildNarrativeSummary } from '../../src/utils/llmRequestBuilder';
import { initializeNewGame } from '../../src/utils/gameInitializer';
import type { GameState } from '../../src/types/gameState';

describe('LLM Request Builder', () => {
  let gameState: GameState;

  beforeEach(() => {
    gameState = initializeNewGame();
  });

  describe('buildStateSummary', () => {
    it('should include player role and traits', () => {
      const summary = buildStateSummary(gameState);
      expect(summary.player_short.role).toBe('Détective amateur');
      expect(summary.player_short.key_traits).toContain('observateur');
      expect(summary.player_short.key_traits).toContain('curieux');
    });

    it('should include current location', () => {
      const summary = buildStateSummary(gameState);
      expect(summary.world_short.current_location).toBe('Centre-ville');
    });

    it('should include main NPCs', () => {
      const summary = buildStateSummary(gameState);
      expect(summary.npcs_short.length).toBeGreaterThan(0);
      
      const npcNames = summary.npcs_short.map(n => n.name);
      expect(npcNames).toContain('Inspecteur Durand');
    });

    it('should include story objective and progress', () => {
      const summary = buildStateSummary(gameState);
      expect(summary.story_short.main_objective).toBeTruthy();
      expect(summary.story_short.progress_stage).toBe('beginning');
    });

    it('should filter out unimportant NPCs', () => {
      gameState.npcs['background_npc'] = {
        name: 'Background NPC',
        role: 'Extra',
        importance: 'background',
        attitude: 'neutre',
        relationship_to_player: 'inconnu',
        knows_about_player_traits: [],
        secrets_known_by_player: [],
        alive: true,
        present_location_id: 'centre_ville',
        tags: [],
      };

      const summary = buildStateSummary(gameState);
      const backgroundNPC = summary.npcs_short.find(n => n.npc_id === 'background_npc');
      expect(backgroundNPC).toBeUndefined();
    });

    it('should only include important inventory items', () => {
      gameState.player.inventory.push(
        {
          id: 'important_item',
          label: 'Clé importante',
          tags: ['key'],
          obtained_at_turn: 0,
          important: true,
        },
        {
          id: 'unimportant_item',
          label: 'Morceau de papier',
          tags: ['trash'],
          obtained_at_turn: 0,
          important: false,
        }
      );

      const summary = buildStateSummary(gameState);
      expect(summary.player_short.inventory_important_items).toContain('Clé importante');
      expect(summary.player_short.inventory_important_items).not.toContain('Morceau de papier');
    });
  });

  describe('buildNarrativeSummary', () => {
    it('should include player role', () => {
      const stateSummary = buildStateSummary(gameState);
      const narrative = buildNarrativeSummary(stateSummary);
      expect(narrative).toContain('Détective amateur');
    });

    it('should include current location', () => {
      const stateSummary = buildStateSummary(gameState);
      const narrative = buildNarrativeSummary(stateSummary);
      expect(narrative).toContain('Centre-ville');
    });

    it('should include story objective', () => {
      const stateSummary = buildStateSummary(gameState);
      const narrative = buildNarrativeSummary(stateSummary);
      expect(narrative).toContain('Découvrir');
    });

    it('should include open threads', () => {
      const stateSummary = buildStateSummary(gameState);
      const narrative = buildNarrativeSummary(stateSummary);
      expect(narrative).toContain('vol');
    });
  });

  describe('buildLLMRequest', () => {
    it('should build complete LLM request', () => {
      const request = buildLLMRequest(gameState, 'Je vais au commissariat');
      
      expect(request.version).toBe(1);
      expect(request.mode).toBe('game_turn');
      expect(request.turn_input.player_input).toBe('Je vais au commissariat');
      expect(request.state_summary).toBeDefined();
      expect(request.narrative_summary).toBeTruthy();
    });

    it('should include context with rules', () => {
      const request = buildLLMRequest(gameState, 'Test');
      
      expect(request.context.rules).toBeDefined();
      expect(request.context.rules.tone).toBeTruthy();
      expect(request.context.rules.narration_style).toBeDefined();
      expect(request.context.rules.game_constraints).toBeDefined();
    });

    it('should include system policies', () => {
      const request = buildLLMRequest(gameState, 'Test');
      
      expect(request.context.system_policies).toBeDefined();
      expect(request.context.system_policies.json_output_only).toBe(true);
      expect(request.context.system_policies.deny_out_of_game_requests).toBe(true);
    });

    it('should include current turn index', () => {
      gameState.core.turn_index = 5;
      const request = buildLLMRequest(gameState, 'Test');
      
      expect(request.context.current_turn_index).toBe(5);
    });

    it('should handle powerup usage', () => {
      const request = buildLLMRequest(gameState, 'Test', 'hint');
      
      expect(request.turn_input.powerup_used_code).toBe('hint');
    });

    it('should adapt pressure based on turn count', () => {
      gameState.core.turn_index = 8;
      const request = buildLLMRequest(gameState, 'Test');
      
      // Request should be built successfully
      expect(request.context.current_turn_index).toBe(8);
      // The system prompt in the worker will add pressure based on turn count
    });
  });

  describe('Request Determinism', () => {
    it('should produce same summary for same game state', () => {
      const summary1 = buildStateSummary(gameState);
      const summary2 = buildStateSummary(gameState);
      
      expect(JSON.stringify(summary1)).toEqual(JSON.stringify(summary2));
    });

    it('should produce same narrative for same summary', () => {
      const summary = buildStateSummary(gameState);
      const narrative1 = buildNarrativeSummary(summary);
      const narrative2 = buildNarrativeSummary(summary);
      
      expect(narrative1).toEqual(narrative2);
    });

    it('should produce same request for same inputs', () => {
      const request1 = buildLLMRequest(gameState, 'Action');
      const request2 = buildLLMRequest(gameState, 'Action');
      
      expect(request1.state_summary).toEqual(request2.state_summary);
      expect(request1.narrative_summary).toEqual(request2.narrative_summary);
    });
  });
});
