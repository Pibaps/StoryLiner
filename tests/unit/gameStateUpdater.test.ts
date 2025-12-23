import { describe, it, expect } from 'vitest';
import { applyGameStateUpdates } from '../../src/utils/gameStateUpdater';
import { initializeNewGame } from '../../src/utils/gameInitializer';
import type { GameStateUpdates } from '../../src/types/llm';

describe('Game State Updater', () => {
  describe('applyGameStateUpdates - Inventory', () => {
    it('should add inventory items', () => {
      const state = initializeNewGame();
      const updates: GameStateUpdates = {
        player: {
          inventory_add: [
            {
              id: 'item_001',
              label: 'Clé',
              tags: ['key'],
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
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.player.inventory).toHaveLength(1);
      expect(newState.player.inventory[0].id).toBe('item_001');
    });

    it('should remove inventory items', () => {
      const state = initializeNewGame();
      state.player.inventory.push({
        id: 'item_001',
        label: 'Clé',
        tags: ['key'],
        obtained_at_turn: 0,
        important: true,
      });

      const updates: GameStateUpdates = {
        player: {
          inventory_add: [],
          inventory_remove_ids: ['item_001'],
          traits_add: [],
          traits_remove: [],
          flags_set_true: [],
          flags_set_false: [],
          reputation_profile_updates: {},
        },
        world: {},
        npcs: { updates: [], new_npcs: [] },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.player.inventory).toHaveLength(0);
    });

    it('should prevent duplicate inventory items', () => {
      const state = initializeNewGame();
      state.player.inventory.push({
        id: 'item_001',
        label: 'Clé',
        tags: ['key'],
        obtained_at_turn: 0,
        important: true,
      });

      const updates: GameStateUpdates = {
        player: {
          inventory_add: [
            {
              id: 'item_001', // Same ID - should be ignored
              label: 'Clé2',
              tags: ['key'],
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
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.player.inventory).toHaveLength(1);
      expect(newState.player.inventory[0].label).toBe('Clé'); // Original preserved
    });
  });

  describe('applyGameStateUpdates - Location', () => {
    it('should change location to valid location', () => {
      const state = initializeNewGame();
      expect(state.world.current_location_id).toBe('centre_ville');

      const updates: GameStateUpdates = {
        player: {},
        world: {
          location_change_to: 'commissariat',
          locations_visited_set_true: [],
          global_flags_set_true: [],
          global_flags_set_false: [],
        },
        npcs: { updates: [], new_npcs: [] },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.world.current_location_id).toBe('commissariat');
    });

    it('should reject location change to invalid location', () => {
      const state = initializeNewGame();
      expect(state.world.current_location_id).toBe('centre_ville');

      const updates: GameStateUpdates = {
        player: {},
        world: {
          location_change_to: 'nonexistent_location',
          locations_visited_set_true: [],
          global_flags_set_true: [],
          global_flags_set_false: [],
        },
        npcs: { updates: [], new_npcs: [] },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.world.current_location_id).toBe('centre_ville'); // Unchanged
    });

    it('should mark locations as visited', () => {
      const state = initializeNewGame();
      expect(state.world.locations['commissariat'].visited).toBe(false);

      const updates: GameStateUpdates = {
        player: {},
        world: {
          location_change_to: null,
          locations_visited_set_true: ['commissariat'],
          global_flags_set_true: [],
          global_flags_set_false: [],
        },
        npcs: { updates: [], new_npcs: [] },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.world.locations['commissariat'].visited).toBe(true);
    });
  });

  describe('applyGameStateUpdates - NPCs', () => {
    it('should update NPC attitude', () => {
      const state = initializeNewGame();
      const npc = state.npcs['inspecteur_durand'];
      expect(npc.attitude).toBe('méfiant');

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: {
          updates: [
            {
              npc_id: 'inspecteur_durand',
              attitude: 'coopératif',
              relationship_to_player: null,
              alive: null,
              present_location_id: null,
              tags_add: [],
              tags_remove: [],
            },
          ],
          new_npcs: [],
        },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.npcs['inspecteur_durand'].attitude).toBe('coopératif');
    });

    it('should add new NPCs', () => {
      const state = initializeNewGame();
      const initialCount = Object.keys(state.npcs).length;

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: {
          updates: [],
          new_npcs: [
            {
              npc_id: 'new_npc',
              name: 'Nouveau PNJ',
              role: 'Téléviseur',
              importance: 'background',
              attitude: 'neutre',
              relationship_to_player: 'inconnu',
              alive: true,
              present_location_id: 'centre_ville',
              tags: [],
            },
          ],
        },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(Object.keys(newState.npcs)).toHaveLength(initialCount + 1);
      expect(newState.npcs['new_npc'].name).toBe('Nouveau PNJ');
    });
  });

  describe('applyGameStateUpdates - Story', () => {
    it('should update main objective', () => {
      const state = initializeNewGame();
      expect(state.story.main_objective).toBe("Découvrir qui est derrière l'incident mystérieux survenu au centre-ville");

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: { updates: [], new_npcs: [] },
        story: {
          main_objective: 'Nouvelle quête',
          progress_stage: null,
          open_threads_add: [],
          open_threads_resolve: [],
          ending: null,
        },
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.story.main_objective).toBe('Nouvelle quête');
    });

    it('should resolve open threads', () => {
      const state = initializeNewGame();
      expect(state.story.open_threads).toHaveLength(2);

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: { updates: [], new_npcs: [] },
        story: {
          main_objective: null,
          progress_stage: null,
          open_threads_add: [],
          open_threads_resolve: ['Un vol étrange a eu lieu cette nuit'],
          ending: null,
        },
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.story.open_threads).toHaveLength(1);
      expect(newState.story.resolved_threads).toHaveLength(1);
    });

    it('should set game ending', () => {
      const state = initializeNewGame();
      expect(state.story.ending).toBeNull();
      expect(state.core.status).toBe('in_progress');

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: { updates: [], new_npcs: [] },
        story: {
          main_objective: null,
          progress_stage: 'resolution',
          open_threads_add: [],
          open_threads_resolve: [],
          ending: 'Le coupable a été arrêté.',
        },
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.story.ending).toBe('Le coupable a été arrêté.');
      expect(newState.core.status).toBe('finished');
    });
  });

  describe('applyGameStateUpdates - Turn Increment', () => {
    it('should increment turn index', () => {
      const state = initializeNewGame();
      expect(state.core.turn_index).toBe(0);

      const updates: GameStateUpdates = {
        player: {},
        world: {},
        npcs: { updates: [], new_npcs: [] },
        story: {},
        meta: {},
      };

      const newState = applyGameStateUpdates(state, updates);
      expect(newState.core.turn_index).toBe(1);
    });
  });
});
