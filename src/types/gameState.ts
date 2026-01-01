// ============================================================================
// GAME STATE MODELS
// ============================================================================

export type GameStatus = 'in_progress' | 'finished';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ProgressStage = 'beginning' | 'middle' | 'climax' | 'resolution';
export type NPCImportance = 'main' | 'side' | 'background';
export type LocationImportance = 'low' | 'medium' | 'high';
export type DangerLevel = 'low' | 'medium' | 'high';
export type LocationType = 'outdoor' | 'indoor' | 'institution' | 'other';
export type PowerupType = 'hint' | 'rewind' | 'boost_scene' | 'other';
export type EndingType = 'victory' | 'failure' | 'bittersweet' | 'open_ended' | 'sacrifice';
export type EstimatedLength = 'short' | 'medium' | 'long';

export interface InventoryItem {
  id: string;
  label: string;
  tags: string[];
  obtained_at_turn: number;
  important: boolean;
}

export interface ReputationProfile {
  style: string;
  perceived_by_npcs: Record<string, string>;
}

export interface Player {
  name: string;
  role: string;
  traits: string[];
  reputation_profile: ReputationProfile;
  inventory: InventoryItem[];
  flags: Record<string, boolean>;
}

export interface Location {
  label: string;
  tags: string[];
  visited: boolean;
  importance: LocationImportance;
  danger_level: DangerLevel;
  type: LocationType;
}

export interface World {
  current_location_id: string;
  locations: Record<string, Location>;
  global_flags: Record<string, boolean>;
}

export interface NPC {
  name: string;
  role: string;
  importance: NPCImportance;
  attitude: string;
  relationship_to_player: string;
  knows_about_player_traits: string[];
  secrets_known_by_player: string[];
  alive: boolean;
  present_location_id: string | null;
  tags: string[];
}

export interface Story {
  main_objective: string;
  progress_stage: ProgressStage;
  open_threads: string[];
  resolved_threads: string[];
  ending: string | null;
}

export interface PowerupUsage {
  type: PowerupType;
  turn_index: number;
}

export interface Meta {
  powerups_available: {
    hint: number;
    rewind: number;
    boost_scene: number;
  };
  powerups_used: PowerupUsage[];
  estimated_remaining_length: EstimatedLength;
  debug_mode: boolean;
}

export interface GameStateCore {
  run_id: string;
  turn_index: number;
  theme: string;
  difficulty: Difficulty;
  status: GameStatus;
}

// ============================================================================
// MEMORY SYSTEM
// ============================================================================

export interface MemoryEntry {
  id: string;
  turn_range: { start: number; end: number };
  summary: string;
  importance: 'low' | 'medium' | 'high';
  created_at_turn: number;
}

export interface MemoryBank {
  short_term: MemoryEntry[];  // Last 5 turns detailed
  mid_term: MemoryEntry[];    // Summarized chunks (5-turn summaries)
  long_term: MemoryEntry[];   // High-importance events only
  pinned_facts: string[];     // Critical info that must never be forgotten
}

export interface GameState {
  core: GameStateCore;
  player: Player;
  world: World;
  npcs: Record<string, NPC>;
  story: Story;
  meta: Meta;
  memory: MemoryBank;
}

// ============================================================================
// TURN MODEL
// ============================================================================

export type TurnType = 'player' | 'system' | 'ending';

export interface AIOutputFlags {
  is_climax: boolean;
  is_ending: boolean;
  ending_type: EndingType | null;
}

export interface AIOutput {
  narration: string;
  turn_summary: string;
  flags: AIOutputFlags;
}

export interface Turn {
  id: string;
  index: number;
  timestamp: string;
  turn_type: TurnType;
  player_input: string | null;
  powerup_used: PowerupType | null;
  ai_output: AIOutput;
  game_state_after: GameState;
}

// ============================================================================
// SAVE FILE MODEL
// ============================================================================

export interface SaveMetadata {
  save_version: number;
  created_at: string;
  last_played_at: string;
  seed: number;
  engine_version: string;
}

export interface UIState {
  theme: string;
  scroll_position: number;
}

export interface DebugInfo {
  enabled: boolean;
  last_llm_request: unknown | null;
  last_llm_raw_response: unknown | null;
  last_llm_clean_response: unknown | null;
  error_logs: string[];
}

export interface SaveFile {
  metadata: SaveMetadata;
  game_state_current: GameState;
  timeline: Turn[];
  ui_state: UIState;
  debug: DebugInfo;
}
