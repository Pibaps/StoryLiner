import { z } from 'zod';

import type { LLMResponse } from '../types/llm';

const ProgressStageSchema = z.enum(['beginning', 'middle', 'climax', 'resolution']);
const EndingTypeSchema = z.enum(['victory', 'failure', 'bittersweet', 'open_ended', 'sacrifice']);
const NPCImportanceSchema = z.enum(['main', 'side', 'background']);

const toArray = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess(
    (value: unknown) => (value == null ? [] : value),
    z.array(item)
  ).default([]);

const toRecordStringString = () =>
  z.preprocess(
    (value: unknown) => (value == null ? {} : value),
    z.record(z.string(), z.string())
  ).default({});

const InventoryItemAddSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    tags: toArray(z.string()),
    important: z.boolean().default(false),
  })
  .passthrough();

const ReputationProfileUpdatesSchema = z
  .object({
    style: z.string().nullable().default(null),
    perceived_by_npcs: toRecordStringString(),
  })
  .passthrough();

const PlayerUpdatesSchema = z
  .object({
    inventory_add: toArray(InventoryItemAddSchema),
    inventory_remove_ids: toArray(z.string()),
    traits_add: toArray(z.string()),
    traits_remove: toArray(z.string()),
    flags_set_true: toArray(z.string()),
    flags_set_false: toArray(z.string()),
    reputation_profile_updates: ReputationProfileUpdatesSchema.default({
      style: null,
      perceived_by_npcs: {},
    }),
  })
  .passthrough();

const WorldUpdatesSchema = z
  .object({
    location_change_to: z.string().nullable().default(null),
    locations_visited_set_true: toArray(z.string()),
    global_flags_set_true: toArray(z.string()),
    global_flags_set_false: toArray(z.string()),
  })
  .passthrough();

const NPCUpdateSchema = z
  .object({
    npc_id: z.string().min(1).optional().default(() => `npc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`),
    attitude: z.string().nullable().default(null),
    relationship_to_player: z.string().nullable().default(null),
    alive: z.boolean().nullable().default(null),
    present_location_id: z.string().nullable().default(null),
    tags_add: toArray(z.string()),
    tags_remove: toArray(z.string()),
  })
  .passthrough();

const NPCNewSchema = z
  .object({
    npc_id: z.string().min(1).optional().default(() => `npc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`),
    name: z.string().min(1),
    role: z.string().min(1),
    importance: NPCImportanceSchema,
    attitude: z.string().min(1),
    relationship_to_player: z.string().min(1),
    alive: z.boolean(),
    present_location_id: z.string().nullable().default(null),
    tags: toArray(z.string()),
  })
  .passthrough();

const NPCsUpdatesSchema = z
  .object({
    updates: toArray(NPCUpdateSchema),
    new_npcs: toArray(NPCNewSchema),
  })
  .passthrough();

const StoryUpdatesSchema = z
  .object({
    main_objective: z.string().nullable().default(null),
    progress_stage: ProgressStageSchema.nullable().default(null),
    open_threads_add: toArray(z.string()),
    open_threads_resolve: toArray(z.string()),
    ending: z.string().nullable().default(null),
  })
  .passthrough();

const MetaUpdatesSchema = z
  .object({
    powerups_used_this_turn: toArray(z.string()),
  })
  .passthrough();

const GameStateUpdatesSchema = z
  .object({
    player: PlayerUpdatesSchema.optional().default({
      inventory_add: [],
      inventory_remove_ids: [],
      traits_add: [],
      traits_remove: [],
      flags_set_true: [],
      flags_set_false: [],
      reputation_profile_updates: { style: null, perceived_by_npcs: {} },
    }),
    world: WorldUpdatesSchema.optional().default({
      location_change_to: null,
      locations_visited_set_true: [],
      global_flags_set_true: [],
      global_flags_set_false: [],
    }),
    npcs: NPCsUpdatesSchema.optional().default({ updates: [], new_npcs: [] }),
    story: StoryUpdatesSchema.optional().default({
      main_objective: null,
      progress_stage: null,
      open_threads_add: [],
      open_threads_resolve: [],
      ending: null,
    }),
    meta: MetaUpdatesSchema.optional().default({ powerups_used_this_turn: [] }),
  })
  .passthrough();

const LLMResponseFlagsSchema = z
  .object({
    is_game_over: z.boolean().default(false),
    is_climax: z.boolean().default(false),
    ending_type: EndingTypeSchema.nullable().default(null),
    out_of_game_violation: z.boolean().default(false),
  })
  .passthrough();

export const LLMResponseSchema = z
  .object({
    narration: z.string().min(1),
    turn_summary: z.string().min(1).max(100),
    game_state_updates: GameStateUpdatesSchema,
    updated_narrative_summary: z.string().default(''),
    flags: LLMResponseFlagsSchema,
  })
  .passthrough();

export function parseLLMResponse(raw: unknown): LLMResponse {
  return LLMResponseSchema.parse(raw) as LLMResponse;
}

export function formatLLMValidationError(error: unknown): string {
  if (!(error instanceof z.ZodError)) {
    return String(error);
  }

  const zodError = error as z.ZodError;

  const issues = zodError.issues
    .slice(0, 12)
    .map((issue: z.ZodIssue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
      return `${path}: ${issue.message}`;
    })
    .join('; ');

  return issues.length > 0 ? issues : 'Invalid LLM response.';
}

/**
 * Debug mode: Log full validation errors to console
 */
export function logLLMValidationError(error: unknown): void {
  if (typeof window !== 'undefined') {
    console.error('🔴 [LLM Validation Error]', error);
  }
}

// ============================================================================
// CONTRADICTION DETECTION
// ============================================================================

import type { GameState } from '../types/gameState';
import type { GameStateUpdates } from '../types/llm';

export interface ContradictionResult {
  hasContradictions: boolean;
  contradictions: string[];
  warnings: string[];
}

/**
 * Detect contradictions between game state updates and current state
 * Inspired by narrative coherence checks in Story2Game
 */
export function detectContradictions(
  currentState: GameState,
  updates: GameStateUpdates
): ContradictionResult {
  const contradictions: string[] = [];
  const warnings: string[] = [];

  // Check inventory contradictions
  if (updates.player.inventory_remove_ids.length > 0) {
    const currentInventoryIds = currentState.player.inventory.map(i => i.id);
    updates.player.inventory_remove_ids.forEach(id => {
      if (!currentInventoryIds.includes(id)) {
        contradictions.push(
          `Tentative de retirer l'objet "${id}" qui n'est pas dans l'inventaire`
        );
      }
    });
  }

  // Check NPC contradictions
  updates.npcs.updates.forEach(npcUpdate => {
    const existingNPC = currentState.npcs[npcUpdate.npc_id];
    
    if (!existingNPC) {
      warnings.push(
        `Mise à jour du NPC "${npcUpdate.npc_id}" qui n'existe pas encore`
      );
      return;
    }

    // Check if trying to interact with dead NPC
    if (existingNPC.alive === false && npcUpdate.attitude !== null) {
      contradictions.push(
        `Tentative de modifier l'attitude de ${existingNPC.name} qui est mort`
      );
    }

    // Check if making dead NPC speak or move
    if (existingNPC.alive === false && npcUpdate.present_location_id !== null) {
      contradictions.push(
        `Tentative de déplacer ${existingNPC.name} qui est mort`
      );
    }
  });

  // Check location contradictions
  if (updates.world.location_change_to !== null) {
    const targetLocationExists = currentState.world.locations[updates.world.location_change_to];
    if (!targetLocationExists) {
      contradictions.push(
        `Tentative de se rendre au lieu "${updates.world.location_change_to}" qui n'existe pas`
      );
    }
  }

  // Check trait contradictions (e.g., adding and removing same trait)
  const traitIntersection = updates.player.traits_add.filter(t =>
    updates.player.traits_remove.includes(t)
  );
  if (traitIntersection.length > 0) {
    contradictions.push(
      `Traits à la fois ajoutés et retirés : ${traitIntersection.join(', ')}`
    );
  }

  // Check flag contradictions
  const flagIntersection = updates.world.global_flags_set_true.filter(f =>
    updates.world.global_flags_set_false.includes(f)
  );
  if (flagIntersection.length > 0) {
    contradictions.push(
      `Flags globaux à la fois activés et désactivés : ${flagIntersection.join(', ')}`
    );
  }

  return {
    hasContradictions: contradictions.length > 0,
    contradictions,
    warnings,
  };
}

/**
 * Validate state consistency after applying updates
 * Returns list of inconsistencies found
 */
export function validateStateConsistency(state: GameState): string[] {
  const inconsistencies: string[] = [];

  // Check if player is in a valid location
  if (!state.world.locations[state.world.current_location_id]) {
    inconsistencies.push(
      `Le joueur se trouve dans un lieu invalide : "${state.world.current_location_id}"`
    );
  }

  // Check if all NPCs are in valid locations (or null)
  Object.entries(state.npcs).forEach(([npcId, npc]) => {
    if (npc.present_location_id !== null && !state.world.locations[npc.present_location_id]) {
      inconsistencies.push(
        `${npc.name} se trouve dans un lieu invalide : "${npc.present_location_id}"`
      );
    }
  });

  // Check if inventory items have valid IDs
  const inventoryIds = state.player.inventory.map(i => i.id);
  const duplicateIds = inventoryIds.filter((id, index) => inventoryIds.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    inconsistencies.push(
      `Objets en double dans l'inventaire : ${duplicateIds.join(', ')}`
    );
  }

  return inconsistencies;
}

/**
 * Log contradiction detection results
 */
export function logContradictionResults(result: ContradictionResult): void {
  if (typeof window !== 'undefined') {
    if (result.contradictions.length > 0) {
      console.error('🔴 [Contradictions Détectées]', result.contradictions);
    }
    if (result.warnings.length > 0) {
      console.warn('⚠️ [Avertissements]', result.warnings);
    }
  }
}
