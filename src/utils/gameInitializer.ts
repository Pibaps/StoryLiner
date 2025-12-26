import type { GameState, Turn, SaveFile, NPC } from '../types/gameState';
import type { StoryConfig } from '../types/storyConfig';
import defaultStory from '../config/defaultStory.json';
// import { getStoryById } from '../config/stories/index';

/**
 * Initialize a new game with default POC scenario
 * 
 * @param config - Optional StoryConfig to initialize custom scenarios (v0.5+)
 * 
 * TODO v0.5: The default scenario will be externalized as a StoryConfig JSON.
 * Modders will be able to provide their own StoryConfig to create custom stories.
 */
export function initializeNewGame(config?: StoryConfig): GameState {
  const runId = `run_${Date.now()}_${Math.random().toString(36).substring(7)}`;
  
  // Use provided StoryConfig if present, otherwise default config
  const cfg: StoryConfig | null = config || (defaultStory as StoryConfig);

  if (cfg) {
    // Build locations map
    const locations = cfg.locations.reduce<Record<string, { label: string; tags: string[]; visited: boolean; importance: any; danger_level: any; type: any }>>((acc, loc) => {
      acc[loc.id] = {
        label: loc.label,
        tags: loc.tags,
        visited: !!loc.visited_at_start,
        importance: loc.importance,
        danger_level: loc.danger_level,
        type: loc.type,
      };
      return acc;
    }, {});

    const currentLocationId = cfg.locations.find(l => l.visited_at_start)?.id || cfg.locations[0]?.id || 'centre_ville';

    // Build NPCs map
    const npcs = cfg.npcs.reduce<Record<string, NPC>>((acc, n) => {
      acc[n.id] = {
        name: n.name,
        role: n.role,
        importance: n.importance,
        attitude: n.attitude,
        relationship_to_player: n.relationship_to_player,
        knows_about_player_traits: [],
        secrets_known_by_player: [],
        alive: true,
        present_location_id: n.start_location_id || null,
        tags: n.tags,
      };
      return acc;
    }, {});

    return {
      core: {
        run_id: runId,
        turn_index: 0,
        theme: cfg.meta.id,
        difficulty: 'easy',
        status: 'in_progress',
      },
      player: {
        name: cfg.initial_player.name,
        role: cfg.initial_player.role,
        traits: cfg.initial_player.traits,
        reputation_profile: {
          style: 'neutre',
          perceived_by_npcs: {},
        },
        inventory: [],
        flags: {},
      },
      world: {
        current_location_id: currentLocationId,
        locations,
        global_flags: {},
      },
      npcs,
      story: {
        main_objective: cfg.main_objective,
        progress_stage: 'beginning',
        open_threads: cfg.initial_open_threads,
        resolved_threads: [],
        ending: null,
      },
      meta: {
        powerups_available: {
          hint: 2,
          rewind: 1,
          boost_scene: 1,
        },
        powerups_used: [],
        estimated_remaining_length: cfg.meta.recommended_length,
        debug_mode: false,
      },
    };
  }

  // Fallback default if no cfg
  return {
    core: {
      run_id: runId,
      turn_index: 0,
      theme: 'generic_test',
      difficulty: 'easy',
      status: 'in_progress',
    },
    player: {
      name: 'Enquêteur',
      role: 'Détective amateur',
      traits: ['observateur', 'curieux'],
      reputation_profile: {
        style: 'neutre',
        perceived_by_npcs: {},
      },
      inventory: [],
      flags: {},
    },
    world: {
      current_location_id: 'centre_ville',
      locations: {
        centre_ville: {
          label: 'Centre-ville',
          tags: ['urbain', 'animé'],
          visited: true,
          importance: 'high',
          danger_level: 'low',
          type: 'outdoor',
        },
        commissariat: {
          label: 'Commissariat',
          tags: ['officiel', 'sécurisé'],
          visited: false,
          importance: 'medium',
          danger_level: 'low',
          type: 'institution',
        },
        entrepot_abandonne: {
          label: 'Entrepôt abandonné',
          tags: ['délabré', 'suspect'],
          visited: false,
          importance: 'high',
          danger_level: 'high',
          type: 'indoor',
        },
      },
      global_flags: {},
    },
    npcs: {
      inspecteur_durand: {
        name: 'Inspecteur Durand',
        role: 'Officier de police',
        importance: 'main',
        attitude: 'méfiant',
        relationship_to_player: 'neutre',
        knows_about_player_traits: [],
        secrets_known_by_player: [],
        alive: true,
        present_location_id: 'commissariat',
        tags: ['autorité', 'expérimenté'],
      },
      marie_Laurent: {
        name: 'Marie Laurent',
        role: 'Témoin',
        importance: 'side',
        attitude: 'coopératif',
        relationship_to_player: 'neutre',
        knows_about_player_traits: [],
        secrets_known_by_player: [],
        alive: true,
        present_location_id: 'centre_ville',
        tags: ['nerveux', 'hésitant'],
      },
    },
    story: {
      main_objective: "Découvrir qui est derrière l'incident mystérieux survenu au centre-ville",
      progress_stage: 'beginning',
      open_threads: [
        "Un vol étrange a eu lieu cette nuit",
        "Des témoins ont vu une silhouette suspecte",
      ],
      resolved_threads: [],
      ending: null,
    },
    meta: {
      powerups_available: {
        hint: 1,
        rewind: 1,
        boost_scene: 1,
      },
      powerups_used: [],
      estimated_remaining_length: 'short',
      debug_mode: false,
    },
  };
}

/**
 * Create initial turn (system introduction)
 */
export function createInitialTurn(gameState: GameState, config?: StoryConfig): Turn {
  let narration = `Vous vous tenez au cœur du centre-ville, alors que l'aube commence à peine à éclairer les rues pavées. L'air est frais, et une légère brume s'accroche encore aux façades des immeubles. Hier soir, un incident mystérieux s'est produit ici même : un vol étrange dont personne ne comprend encore les tenants et aboutissants.

Des témoins parlent d'une silhouette suspecte aperçue près de l'ancien entrepôt, mais les détails restent flous. L'inspecteur Durand, un vétéran de la police locale, mène l'enquête officielle depuis le commissariat. Pendant ce temps, Marie Laurent, une habitante du quartier, semble avoir des informations qu'elle hésite à partager.

Vous sentez que cette affaire cache quelque chose de plus profond. Votre instinct vous dit qu'il est temps d'agir.

Que faites-vous ?`;

  // If config has starting_scene, build custom narration
  if (config?.starting_scene) {
    const scene = config.starting_scene;
    const parts: string[] = [];
    
    if (scene.timestamp) {
      parts.push(`${scene.timestamp}\n`);
    }
    
    if (scene.beats && scene.beats.length > 0) {
      parts.push(scene.beats.join('\n\n'));
    }
    
    if (scene.npc_dialogue_seed && scene.npc_dialogue_seed.length > 0) {
      parts.push('\n\n' + scene.npc_dialogue_seed.join('\n\n'));
    }
    
    if (parts.length > 0) {
      narration = parts.join('\n\n');
    }
  } else if (config?.current_narrative_summary && Array.isArray(config.current_narrative_summary)) {
    // Fallback to narrative summary if present
    narration = config.current_narrative_summary.join('\n\n');
  }

  const briefingParts: string[] = [];
  if (config?.player_briefing) {
    const { identity, cover, relationships, stakes, knowledge } = config.player_briefing;
    const lines: string[] = [];
    if (identity) lines.push(`Identité: ${identity}`);
    if (cover) lines.push(`Couverture: ${cover}`);
    if (relationships?.length) lines.push(`Relations clés: ${relationships.join(' ; ')}`);
    if (stakes?.length) lines.push(`Enjeux: ${stakes.join(' ; ')}`);
    if (knowledge?.length) lines.push(`À savoir dès le départ: ${knowledge.join(' ; ')}`);
    if (lines.length) {
      briefingParts.push(`Briefing joueur\n- ${lines.join('\n- ')}`);
    }
  }

  if (config?.situation_hints?.reminders?.length) {
    briefingParts.push(`Situation actuelle\n- ${config.situation_hints.reminders.join('\n- ')}`);
  }

  if (briefingParts.length) {
    narration = `${briefingParts.join('\n\n')}\n\n${narration}`;
  }

  return {
    id: `turn_0_${Date.now()}`,
    index: 0,
    timestamp: new Date().toISOString(),
    turn_type: 'system',
    player_input: null,
    powerup_used: null,
    ai_output: {
      narration,
      turn_summary: "Début de l'enquête",
      flags: {
        is_climax: false,
        is_ending: false,
        ending_type: null,
      },
    },
    game_state_after: gameState,
  };
}

/**
 * Create a new save file
 */
export function createNewSaveFile(config?: StoryConfig): SaveFile {
  const gameState = initializeNewGame((config || (defaultStory as StoryConfig)) as StoryConfig);
  const initialTurn = createInitialTurn(gameState, config || (defaultStory as StoryConfig));
  
  return {
    metadata: {
      save_version: 1,
      created_at: new Date().toISOString(),
      last_played_at: new Date().toISOString(),
      seed: Math.floor(Math.random() * 1000000),
      engine_version: '0.5.31',
    },
    game_state_current: gameState,
    timeline: [initialTurn],
    ui_state: {
      theme: 'dark',
      scroll_position: 0,
    },
    debug: {
      enabled: false,
      last_llm_request: null,
      last_llm_raw_response: null,
      last_llm_clean_response: null,
      error_logs: [],
    },
  };
}
