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
