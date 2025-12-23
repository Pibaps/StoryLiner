import { describe, it, expect, beforeEach } from 'vitest';
import { parseLLMResponse, formatLLMValidationError } from '../../src/utils/llmValidation';
import type { LLMResponse } from '../../src/types/llm';

describe('LLM Response Validation', () => {
  describe('parseLLMResponse - Valid Responses', () => {
    it('should parse a complete valid LLM response', () => {
      const validResponse = {
        narration: 'Vous entrez dans la pièce sombre.',
        game_state_updates: {
          player: {
            inventory_add: [],
            inventory_remove_ids: [],
            traits_add: [],
            traits_remove: [],
            flags_set_true: [],
            flags_set_false: [],
            reputation_profile_updates: {
              style: null,
              perceived_by_npcs: {},
            },
          },
          world: {
            location_change_to: null,
            locations_visited_set_true: [],
            global_flags_set_true: [],
            global_flags_set_false: [],
          },
          npcs: {
            updates: [],
            new_npcs: [],
          },
          story: {
            main_objective: null,
            progress_stage: null,
            open_threads_add: [],
            open_threads_resolve: [],
            ending: null,
          },
          meta: {
            powerups_used_this_turn: [],
          },
        },
        updated_narrative_summary: 'Vous êtes dans une pièce sombre.',
        flags: {
          is_game_over: false,
          is_climax: false,
          ending_type: null,
          out_of_game_violation: false,
        },
      };

      const result = parseLLMResponse(validResponse);
      expect(result.narration).toBe('Vous entrez dans la pièce sombre.');
      expect(result.flags.is_game_over).toBe(false);
    });

    it('should handle missing optional fields with defaults', () => {
      const minimalResponse = {
        narration: 'Vous continuez votre quête.',
        game_state_updates: {},
        flags: {
          is_game_over: false,
        },
      };

      const result = parseLLMResponse(minimalResponse);
      expect(result.narration).toBe('Vous continuez votre quête.');
      expect(result.game_state_updates.player).toBeDefined();
      expect(result.game_state_updates.player.inventory_add).toEqual([]);
      expect(result.flags.is_climax).toBe(false);
      expect(result.updated_narrative_summary).toBe('');
    });

    it('should handle inventory additions', () => {
      const response = {
        narration: 'Vous trouvez une clé.',
        game_state_updates: {
          player: {
            inventory_add: [
              {
                id: 'key_001',
                label: 'Clé rouillée',
                tags: ['metal', 'key'],
                important: true,
              },
            ],
            inventory_remove_ids: [],
            traits_add: [],
            traits_remove: [],
            flags_set_true: [],
            flags_set_false: [],
            reputation_profile_updates: {},
          },
          world: {},
          npcs: { updates: [], new_npcs: [] },
          story: {},
          meta: { powerups_used_this_turn: [] },
        },
        flags: {
          is_game_over: false,
        },
      };

      const result = parseLLMResponse(response);
      expect(result.game_state_updates.player.inventory_add).toHaveLength(1);
      expect(result.game_state_updates.player.inventory_add[0].id).toBe('key_001');
    });

    it('should handle NPC updates', () => {
      const response = {
        narration: 'Le détective devient coopératif.',
        game_state_updates: {
          npcs: {
            updates: [
              {
                npc_id: 'detective_001',
                attitude: 'coopératif',
                relationship_to_player: 'allié',
                alive: true,
                present_location_id: 'bureau',
                tags_add: ['helpful'],
                tags_remove: [],
              },
            ],
            new_npcs: [],
          },
          player: {},
          world: {},
          story: {},
          meta: {},
        },
        flags: {
          is_game_over: false,
        },
      };

      const result = parseLLMResponse(response);
      expect(result.game_state_updates.npcs.updates).toHaveLength(1);
      expect(result.game_state_updates.npcs.updates[0].attitude).toBe('coopératif');
    });

    it('should handle story progress', () => {
      const response = {
        narration: 'Vous découvrez l\'indice crucial.',
        game_state_updates: {
          story: {
            main_objective: 'Trouver le coupable',
            progress_stage: 'climax',
            open_threads_add: ['Qui a commis le crime?'],
            open_threads_resolve: [],
            ending: null,
          },
          player: {},
          world: {},
          npcs: { updates: [], new_npcs: [] },
          meta: {},
        },
        flags: {
          is_climax: true,
          is_game_over: false,
        },
      };

      const result = parseLLMResponse(response);
      expect(result.game_state_updates.story.progress_stage).toBe('climax');
      expect(result.flags.is_climax).toBe(true);
    });
  });

  describe('parseLLMResponse - Invalid Responses', () => {
    it('should reject response without narration', () => {
      const invalidResponse = {
        game_state_updates: {},
        flags: { is_game_over: false },
      };

      expect(() => parseLLMResponse(invalidResponse)).toThrow();
    });

    it('should reject response with empty narration', () => {
      const invalidResponse = {
        narration: '',
        game_state_updates: {},
        flags: { is_game_over: false },
      };

      expect(() => parseLLMResponse(invalidResponse)).toThrow();
    });

    it('should reject response with invalid progress_stage', () => {
      const invalidResponse = {
        narration: 'Test',
        game_state_updates: {
          story: {
            progress_stage: 'invalid_stage',
          },
          player: {},
          world: {},
          npcs: { updates: [], new_npcs: [] },
          meta: {},
        },
        flags: { is_game_over: false },
      };

      expect(() => parseLLMResponse(invalidResponse)).toThrow();
    });

    it('should reject response with invalid ending_type', () => {
      const invalidResponse = {
        narration: 'Test',
        game_state_updates: {
          player: {},
          world: {},
          npcs: { updates: [], new_npcs: [] },
          story: { ending: 'fin' },
          meta: {},
        },
        flags: {
          is_game_over: true,
          ending_type: 'invalid_ending',
        },
      };

      expect(() => parseLLMResponse(invalidResponse)).toThrow();
    });
  });

  describe('formatLLMValidationError', () => {
    it('should format Zod validation errors', () => {
      const error = new Error('Test');
      const formatted = formatLLMValidationError(error);
      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    it('should handle non-ZodError types', () => {
      const error = 'String error';
      const formatted = formatLLMValidationError(error);
      expect(formatted).toBe('String error');
    });
  });
});
