// ============================================================================
// LLM REQUEST MODEL
// ============================================================================

import type { 
  ProgressStage, 
  EndingType, 
  NPCImportance
} from './gameState';

export interface PromptPack {
  system_prompt: string;
  user_prompt: string;
}

export interface NarrationStyle {
  person: '2nd';
  verbosity: 'low' | 'medium' | 'high';
  max_paragraphs: number;
}

export interface GameConstraints {
  max_turns_recommended: number;
  must_converge_to_ending: boolean;
  must_end_with_reaction: boolean;
  allowed_objective_change: boolean;
  enforce_continuity: boolean;
}

export interface PlayerAgency {
  never_override_player_action: boolean;
  interpret_player_input_generously: boolean;
}

export interface InventoryLogic {
  require_item_to_use_it: boolean;
  cannot_invent_items_not_in_inventory: boolean;
}

export interface NPCLogic {
  respect_npc_attitude: boolean;
  use_reputation_profile: boolean;
  no_random_personality_resets: boolean;
  behavior_guided_by_relationships: boolean;
  enforce_location_consistency: boolean;
}

export interface Rules {
  tone: string;
  narration_style: NarrationStyle;
  game_constraints: GameConstraints;
  player_agency: PlayerAgency;
  inventory_logic: InventoryLogic;
  npc_logic: NPCLogic;
}

export interface SystemPolicies {
  stay_in_character: boolean;
  allowed_topics: string;
  deny_out_of_game_requests: boolean;
  out_of_game_response_template: string;
  json_output_only: boolean;
  json_schema_hint: string;
}

export interface Context {
  rules: Rules;
  theme: string;
  system_policies: SystemPolicies;
  allow_objective_change: boolean;
  current_turn_index: number;
  max_turns_recommended: number;
  previous_turn_summaries?: string[];
  memory_context?: string[];  // Compressed memory from MemoryBank
  world_info_active?: string[];  // Triggered world info entries
  pinned_facts?: string[];  // Critical facts that must be included
}

export interface PlayerShort {
  role: string;
  key_traits: string[];
  current_reputation: string;
  inventory_important_items: string[];
}

export interface WorldShort {
  current_location: string;
  notable_locations_visited: string[];
  key_global_flags: string[];
}

export interface NPCShort {
  npc_id: string;
  name: string;
  role: string;
  importance: NPCImportance;
  attitude: string;
  relationship_to_player: string;
  location: string;
}

export interface StoryShort {
  main_objective: string;
  progress_stage: ProgressStage;
  open_threads: string[];
  resolved_threads: string[];
}

export interface StateSummary {
  player_short: PlayerShort;
  world_short: WorldShort;
  npcs_short: NPCShort[];
  story_short: StoryShort;
}

export interface TurnInput {
  player_input: string;
  powerup_used_code: string | null;
}

export interface DebugRequest {
  debug_mode: boolean;
}

export interface LLMRequest {
  version: number;
  mode: string;
  debug: DebugRequest;
  prompts?: PromptPack;
  context: Context;
  state_summary: StateSummary;
  narrative_summary: string;
  turn_input: TurnInput;
}

// ============================================================================
// LLM RESPONSE MODEL
// ============================================================================

export interface InventoryItemAdd {
  id: string;
  label: string;
  tags: string[];
  important: boolean;
}

export interface ReputationProfileUpdates {
  style: string | null;
  perceived_by_npcs: Record<string, string>;
}

export interface PlayerUpdates {
  inventory_add: InventoryItemAdd[];
  inventory_remove_ids: string[];
  traits_add: string[];
  traits_remove: string[];
  flags_set_true: string[];
  flags_set_false: string[];
  reputation_profile_updates: ReputationProfileUpdates;
}

export interface WorldUpdates {
  location_change_to: string | null;
  locations_visited_set_true: string[];
  global_flags_set_true: string[];
  global_flags_set_false: string[];
}

export interface NPCUpdate {
  npc_id: string;
  attitude: string | null;
  relationship_to_player: string | null;
  alive: boolean | null;
  present_location_id: string | null;
  tags_add: string[];
  tags_remove: string[];
}

export interface NPCNew {
  npc_id: string;
  name: string;
  role: string;
  importance: NPCImportance;
  attitude: string;
  relationship_to_player: string;
  alive: boolean;
  present_location_id: string | null;
  tags: string[];
}

export interface NPCsUpdates {
  updates: NPCUpdate[];
  new_npcs: NPCNew[];
}

export interface StoryUpdates {
  main_objective: string | null;
  progress_stage: ProgressStage | null;
  open_threads_add: string[];
  open_threads_resolve: string[];
  ending: string | null;
}

export interface MetaUpdates {
  powerups_used_this_turn: string[];
}

export interface GameStateUpdates {
  player: PlayerUpdates;
  world: WorldUpdates;
  npcs: NPCsUpdates;
  story: StoryUpdates;
  meta: MetaUpdates;
}

export interface LLMResponseFlags {
  is_game_over: boolean;
  is_climax: boolean;
  ending_type: EndingType | null;
  out_of_game_violation: boolean;
}

export interface LLMResponse {
  narration: string;
  turn_summary: string;
  game_state_updates: GameStateUpdates;
  // NOTE: updated_narrative_summary is for debugging/analysis only.
  // The canonical narrative summary is always rebuilt from GameState.
  updated_narrative_summary: string;
  flags: LLMResponseFlags;
}
