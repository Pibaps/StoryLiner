import type { GameState } from '../types/gameState';
import type { GameStateUpdates } from '../types/llm';
import type { Turn } from '../types/gameState';
import { MemoryManager } from './memoryManager';

/**
 * Apply LLM response updates to the game state
 * Note: Memory is NOT updated here - use applyGameStateUpdatesWithMemory instead
 */
export function applyGameStateUpdates(
  currentState: GameState,
  updates: GameStateUpdates
): GameState {
  const newState: GameState = JSON.parse(JSON.stringify(currentState));

  // Player updates
  if (updates.player) {
    // Add inventory items
    if (updates.player.inventory_add?.length > 0) {
      updates.player.inventory_add.forEach(item => {
        // Avoid duplicate IDs (LLM can occasionally reuse an existing id)
        if (newState.player.inventory.some(existing => existing.id === item.id)) {
          return;
        }
        newState.player.inventory.push({
          ...item,
          obtained_at_turn: newState.core.turn_index,
        });
      });
    }

    // Remove inventory items
    if (updates.player.inventory_remove_ids?.length > 0) {
      newState.player.inventory = newState.player.inventory.filter(
        item => !updates.player.inventory_remove_ids.includes(item.id)
      );
    }

    // Add traits
    if (updates.player.traits_add?.length > 0) {
      updates.player.traits_add.forEach(trait => {
        if (!newState.player.traits.includes(trait)) {
          newState.player.traits.push(trait);
        }
      });
    }

    // Remove traits
    if (updates.player.traits_remove?.length > 0) {
      newState.player.traits = newState.player.traits.filter(
        trait => !updates.player.traits_remove.includes(trait)
      );
    }

    // Set flags true
    if (updates.player.flags_set_true?.length > 0) {
      updates.player.flags_set_true.forEach(flag => {
        newState.player.flags[flag] = true;
      });
    }

    // Set flags false
    if (updates.player.flags_set_false?.length > 0) {
      updates.player.flags_set_false.forEach(flag => {
        newState.player.flags[flag] = false;
      });
    }

    // Update reputation profile
    if (updates.player.reputation_profile_updates) {
      if (updates.player.reputation_profile_updates.style) {
        newState.player.reputation_profile.style = updates.player.reputation_profile_updates.style;
      }
      if (updates.player.reputation_profile_updates.perceived_by_npcs) {
        Object.entries(updates.player.reputation_profile_updates.perceived_by_npcs).forEach(([npcId, perception]) => {
          newState.player.reputation_profile.perceived_by_npcs[npcId] = perception;
        });
      }
    }
  }

  // World updates
  if (updates.world) {
    // Change location
    if (updates.world.location_change_to) {
      const nextLocation = updates.world.location_change_to;
      if (newState.world.locations[nextLocation]) {
        newState.world.current_location_id = nextLocation;
      }
    }

    // Mark locations as visited
    if (updates.world.locations_visited_set_true?.length > 0) {
      updates.world.locations_visited_set_true.forEach(locId => {
        if (newState.world.locations[locId]) {
          newState.world.locations[locId].visited = true;
        }
      });
    }

    // Set global flags true
    if (updates.world.global_flags_set_true?.length > 0) {
      updates.world.global_flags_set_true.forEach(flag => {
        newState.world.global_flags[flag] = true;
      });
    }

    // Set global flags false
    if (updates.world.global_flags_set_false?.length > 0) {
      updates.world.global_flags_set_false.forEach(flag => {
        newState.world.global_flags[flag] = false;
      });
    }
  }

  // NPCs updates
  if (updates.npcs) {
    // Update existing NPCs
    if (updates.npcs.updates?.length > 0) {
      updates.npcs.updates.forEach(update => {
        const npc = newState.npcs[update.npc_id];
        if (npc) {
          if (update.attitude !== null) npc.attitude = update.attitude;
          if (update.relationship_to_player !== null) npc.relationship_to_player = update.relationship_to_player;
          if (update.alive !== null) npc.alive = update.alive;
          if (update.present_location_id !== null) npc.present_location_id = update.present_location_id;
          
          if (update.tags_add?.length > 0) {
            update.tags_add.forEach(tag => {
              if (!npc.tags.includes(tag)) npc.tags.push(tag);
            });
          }
          
          if (update.tags_remove?.length > 0) {
            npc.tags = npc.tags.filter(tag => !update.tags_remove.includes(tag));
          }
        }
      });
    }

    // Add new NPCs
    if (updates.npcs.new_npcs?.length > 0) {
      updates.npcs.new_npcs.forEach(newNpc => {
        newState.npcs[newNpc.npc_id] = {
          name: newNpc.name,
          role: newNpc.role,
          importance: newNpc.importance as any,
          attitude: newNpc.attitude,
          relationship_to_player: newNpc.relationship_to_player,
          knows_about_player_traits: [],
          secrets_known_by_player: [],
          alive: newNpc.alive,
          present_location_id: newNpc.present_location_id,
          tags: newNpc.tags,
        };
      });
    }
  }

  // Story updates
  if (updates.story) {
    if (updates.story.main_objective !== null) {
      newState.story.main_objective = updates.story.main_objective;
    }

    if (updates.story.progress_stage !== null) {
      newState.story.progress_stage = updates.story.progress_stage as any;
    }

    if (updates.story.open_threads_add?.length > 0) {
      updates.story.open_threads_add.forEach(thread => {
        if (!newState.story.open_threads.includes(thread)) {
          newState.story.open_threads.push(thread);
        }
      });
    }

    if (updates.story.open_threads_resolve?.length > 0) {
      updates.story.open_threads_resolve.forEach(thread => {
        const index = newState.story.open_threads.indexOf(thread);
        if (index > -1) {
          newState.story.open_threads.splice(index, 1);
          if (!newState.story.resolved_threads.includes(thread)) {
            newState.story.resolved_threads.push(thread);
          }
        }
      });
    }

    if (updates.story.ending !== null) {
      newState.story.ending = updates.story.ending;
      newState.core.status = 'finished';
    }
  }

  // Meta updates
  if (updates.meta?.powerups_used_this_turn?.length > 0) {
    updates.meta.powerups_used_this_turn.forEach(powerupType => {
      newState.meta.powerups_used.push({
        type: powerupType as any,
        turn_index: newState.core.turn_index,
      });
    });
  }

  // Increment turn index
  newState.core.turn_index += 1;

  return newState;
}

/**
 * Apply game state updates AND update memory bank
 * This is the recommended method for processing LLM responses
 */
export function applyGameStateUpdatesWithMemory(
  currentState: GameState,
  updates: GameStateUpdates,
  newTurn: Turn,
  allTurns: Turn[]
): GameState {
  // Apply regular state updates first
  let newState = applyGameStateUpdates(currentState, updates);
  
  // Update memory bank with new turn
  // Safely initialize memory if it doesn't exist (e.g., old saves)
  const memoryToUpdate = currentState.memory || MemoryManager.createEmpty();
  newState.memory = MemoryManager.update(
    memoryToUpdate,
    newTurn,
    allTurns
  );
  
  return newState;
}
