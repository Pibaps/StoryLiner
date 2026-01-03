import type { GameState } from '../types/gameState';
import type { StoryConfig, WorldInfoEntry } from '../types/storyConfig';
import type { 
  LLMRequest, 
  StateSummary, 
  PlayerShort, 
  WorldShort, 
  NPCShort, 
  StoryShort 
} from '../types/llm';
import { MemoryManager } from './memoryManager';

// ============================================================================
// WORLD INFO ACTIVATION
// ============================================================================

/**
 * Activate world info entries based on context keywords
 * Returns array of triggered world info content
 */
function activateWorldInfo(
  worldInfoEntries: WorldInfoEntry[] | undefined,
  context: string
): string[] {
  if (!worldInfoEntries || worldInfoEntries.length === 0) {
    return [];
  }

  const contextLower = context.toLowerCase();
  const activated: string[] = [];

  worldInfoEntries.forEach(entry => {
    // Always include if marked as always_active
    if (entry.always_active) {
      activated.push(entry.content);
      return;
    }

    // Check if any keyword triggers this entry
    const isTriggered = entry.keywords.some(keyword => 
      contextLower.includes(keyword.toLowerCase())
    );

    if (isTriggered) {
      activated.push(entry.content);
    }
  });

  return activated;
}

/**
 * Build a deterministic summary from the game state
 */
export function buildStateSummary(gameState: GameState): StateSummary {
  // Player summary with enhanced reputation description
  const reputationStyle = gameState.player.reputation_profile.style;
  const currentReputationSentence =
    reputationStyle && reputationStyle.trim().length > 0
      ? `Le joueur est généralement perçu comme ${reputationStyle}.`
      : "La réputation du joueur est encore floue ou neutre.";
  
  const playerShort: PlayerShort = {
    role: gameState.player.role,
    key_traits: gameState.player.traits,
    current_reputation: currentReputationSentence,
    inventory_important_items: gameState.player.inventory
      .filter(item => item.important)
      .map(item => item.label),
  };

  // World summary
  const worldShort: WorldShort = {
    current_location: gameState.world.locations[gameState.world.current_location_id]?.label || gameState.world.current_location_id,
    notable_locations_visited: Object.entries(gameState.world.locations)
      .filter(([_, loc]) => loc.visited && loc.importance !== 'low')
      .map(([_, loc]) => loc.label),
    key_global_flags: Object.entries(gameState.world.global_flags)
      .filter(([_, value]) => value)
      .map(([key, _]) => key),
  };

  // NPCs summary
  const npcsShort: NPCShort[] = Object.entries(gameState.npcs)
    .filter(([_, npc]) => npc.importance === 'main' || npc.importance === 'side')
    .map(([npcId, npc]) => {
      const locationLabel = npc.present_location_id 
        ? (gameState.world.locations[npc.present_location_id]?.label || npc.present_location_id)
        : "Inconnu";

      return {
        npc_id: npcId,
        name: npc.name,
        role: npc.role,
        importance: npc.importance,
        attitude: npc.attitude,
        relationship_to_player: npc.relationship_to_player,
        location: locationLabel,
      };
    });

  // Story summary
  const storyShort: StoryShort = {
    main_objective: gameState.story.main_objective,
    progress_stage: gameState.story.progress_stage,
    open_threads: gameState.story.open_threads,
    resolved_threads: gameState.story.resolved_threads,
  };

  return {
    player_short: playerShort,
    world_short: worldShort,
    npcs_short: npcsShort,
    story_short: storyShort,
  };
}

/**
 * Build a narrative summary from the state summary
 */
export function buildNarrativeSummary(stateSummary: StateSummary): string {
  const parts: string[] = [];

  // Player
  parts.push(
    `Vous êtes ${stateSummary.player_short.role}, avec les traits suivants : ${stateSummary.player_short.key_traits.join(', ')}.`
  );

  if (stateSummary.player_short.inventory_important_items.length > 0) {
    parts.push(
      `Vous possédez : ${stateSummary.player_short.inventory_important_items.join(', ')}.`
    );
  }

  // Location
  parts.push(
    `Vous êtes actuellement à ${stateSummary.world_short.current_location}.`
  );

  // Story
  parts.push(
    `Objectif : ${stateSummary.story_short.main_objective}. Vous êtes au stade : ${stateSummary.story_short.progress_stage}.`
  );

  if (stateSummary.story_short.open_threads.length > 0) {
    parts.push(
      `Fils ouverts : ${stateSummary.story_short.open_threads.join(' ; ')}.`
    );
  }

  return parts.join(' ');
}

/**
 * Build a complete LLM request
 */
export function buildLLMRequest(
  gameState: GameState,
  playerInput: string,
  powerupUsed: string | null = null,
  previousTurns: Array<{ ai_output?: { turn_summary?: string } }> = [],
  storyConfig?: StoryConfig
): LLMRequest {
  const stateSummary = buildStateSummary(gameState);
  const narrativeSummary = buildNarrativeSummary(stateSummary);

  // Extract previous turn summaries to avoid duplicates
  // OPTIMIZATION: Keep only last 2 turns to avoid token bloat on Mistral free tier (~15K limit)
  // Maintains narrative coherence while preventing timeout on longer requests
  const previousTurnSummaries = previousTurns
    .slice(-2)  // Keep only last 2 turns
    .map(turn => turn.ai_output?.turn_summary)
    .filter((summary): summary is string => !!summary);

  // Generate memory context from MemoryBank
  // Safely handle cases where gameState.memory might not exist (e.g., old saves)
  const memoryContext = gameState.memory 
    ? MemoryManager.generateContext(gameState.memory)
    : [];

  // Activate world info based on context (player input + narrative summary)
  const contextForWorldInfo = `${playerInput} ${narrativeSummary}`;
  const worldInfoActive = activateWorldInfo(storyConfig?.world_info, contextForWorldInfo);

  // Get pinned facts (from both config and game state)
  // Safely handle cases where gameState.memory might not exist (e.g., old saves)
  const pinnedFacts = [
    ...(storyConfig?.pinned_facts ?? []),
    ...(gameState.memory?.pinned_facts ?? []),
  ];

  return {
    version: 1,
    mode: 'game_turn',
    debug: {
      debug_mode: gameState.meta.debug_mode,
    },
    prompts: storyConfig?.prompt_pack,
    context: {
      rules: {
        tone: 'cinématographique, immersif, pas de méta. COHÉRENCE SPATIALE STRICTE : Un PNJ ne peut interagir que s\'il est présent (voir sa "location"). Les attitudes et relations des PNJ doivent influencer leurs réactions.',
        narration_style: {
          person: '2nd',
          verbosity: 'medium',
          max_paragraphs: 4,
        },
        game_constraints: {
          max_turns_recommended: 10,
          must_converge_to_ending: true,
          must_end_with_reaction: true,
          allowed_objective_change: true,
          enforce_continuity: true,
        },
        player_agency: {
          never_override_player_action: true,
          interpret_player_input_generously: true,
        },
        inventory_logic: {
          require_item_to_use_it: true,
          cannot_invent_items_not_in_inventory: true,
        },
        npc_logic: {
          respect_npc_attitude: true,
          use_reputation_profile: true,
          no_random_personality_resets: true,
          behavior_guided_by_relationships: true,
          enforce_location_consistency: true,
        },
      },
      theme: gameState.core.theme,
      system_policies: {
        stay_in_character: true,
        allowed_topics: "uniquement l'histoire et les actions du joueur.",
        deny_out_of_game_requests: true,
        out_of_game_response_template:
          'Tu es un jeu narratif. Refuse gentiment les demandes hors histoire et invite le joueur à continuer la fiction.',
        json_output_only: true,
        json_schema_hint:
          'Réponds uniquement avec un objet JSON valide au format LLMResponse.',
      },
      allow_objective_change: true,
      current_turn_index: gameState.core.turn_index,
      max_turns_recommended: 10,
      previous_turn_summaries: previousTurnSummaries,
      memory_context: memoryContext.length > 0 ? memoryContext : undefined,
      world_info_active: worldInfoActive.length > 0 ? worldInfoActive : undefined,
      pinned_facts: pinnedFacts.length > 0 ? pinnedFacts : undefined,
    },
    state_summary: stateSummary,
    narrative_summary: narrativeSummary,
    turn_input: {
      player_input: playerInput,
      powerup_used_code: powerupUsed,
    },
  };
}
