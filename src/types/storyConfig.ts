/**
 * StoryConfig - Modding system for v0.5
 * 
 * This module defines types for story packs that can be loaded externally.
 * In v0.5, modders will be able to create custom story configs in JSON format
 * to define their own scenarios, NPCs, locations, rules, etc.
 * 
 * For v0.4, this is preparatory work - the default scenario is still hardcoded.
 */

import type { 
  NPCImportance, 
  LocationImportance, 
  DangerLevel, 
  LocationType 
} from './gameState';

export interface StoryConfigMeta {
  id: string;
  label: string;
  description: string;
  recommended_length: 'short' | 'medium' | 'long';
}

export interface StoryConfigNPC {
  id: string;
  name: string;
  role: string;
  importance: NPCImportance;
  attitude: string;
  relationship_to_player: string;
  start_location_id: string | null;
  tags: string[];
}

export interface StoryConfigLocation {
  id: string;
  label: string;
  tags: string[];
  importance: LocationImportance;
  danger_level: DangerLevel;
  type: LocationType;
  visited_at_start: boolean;
}

export interface StoryConfigRulesOverrides {
  max_turns_recommended?: number;
  allowed_objective_change?: boolean;
  // Future v0.5+: custom rules like double jump, magic, etc.
  special_rules?: string[];
}

export interface StoryConfig {
  meta: StoryConfigMeta;
  initial_player: {
    name: string;
    role: string;
    traits: string[];
  };
  locations: StoryConfigLocation[];
  npcs: StoryConfigNPC[];
  main_objective: string;
  initial_open_threads: string[];
  rules_overrides?: StoryConfigRulesOverrides;
}
