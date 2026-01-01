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

export interface StoryConfigStartingScene {
  timestamp?: string;
  location_id?: string;
  beats?: string[];
  npc_dialogue_seed?: string[];
}

export interface StoryConfigRulesOverrides {
  max_turns_recommended?: number;
  allowed_objective_change?: boolean;
  // Future v0.5+: custom rules like double jump, magic, etc.
  special_rules?: string[];
}

export interface StoryPromptPack {
  system_prompt: string;
  user_prompt: string;
}

export interface PlayerBriefing {
  identity: string;
  function?: string;
  cover?: string;
  
  // Motivations in-universe (remplace "imperative" HRP)
  motivation_axes?: string[];       // Axes ouverts (ex: "Comprendre l'origine des messages")
  red_lines?: string[];             // Lignes rouges (ex: "Ta couverture ne doit jamais être compromise")
  tensions?: string[];              // Tensions en jeu (ex: "La panique se propage entre Gotham et Metropolis")
  
  traits?: string[];
  reputation?: {
    newsroom?: string;
    authorities?: string;
    [key: string]: string | undefined;
  };
  
  // Remplace "objective" unique par contexte situationnel
  situation_context?: string[];     // Contexte de départ in-universe
  initial_leads?: string[];         // Pistes initiales (remplace "knowledge")
  
  initial_inventory?: Array<{
    id: string;
    label: string;
    desc: string;
  }>;
  npc_relations?: Record<string, string>;
  
  // Supprimé: imperative, objective, stakes, knowledge, relationships, active_threads
  // (maintenant gérés via motivation_axes, red_lines, tensions, initial_leads)
}

export interface SituationHints {
  reminders: string[];
}

export interface WorldInfoEntry {
  id: string;
  keywords: string[];  // Triggers when these words appear in context
  content: string;     // Info to inject when triggered
  always_active: boolean;  // If true, always included in context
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
  prompt_pack?: StoryPromptPack;
  player_briefing?: PlayerBriefing;
  situation_hints?: SituationHints;
  rules_overrides?: StoryConfigRulesOverrides;
  starting_scene?: StoryConfigStartingScene;
  current_narrative_summary?: string[];
  short_state_summary?: Record<string, string>;
  world_info?: WorldInfoEntry[];  // Lorebook-style contextual info
  pinned_facts?: string[];  // Always-active critical facts
}
