import type { GameState, Turn, SaveFile } from '../types/gameState';
import type { StoryConfig } from '../types/storyConfig';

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
  
  // If config is provided, use it to initialize the game (v0.5+)
  // For now (v0.4), we always use the hardcoded generic_test scenario
  if (config) {
    // TODO v0.5: Implement config-based initialization
    console.warn('StoryConfig provided but not yet implemented. Using default scenario.');
  }
  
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
export function createInitialTurn(gameState: GameState): Turn {
  return {
    id: `turn_0_${Date.now()}`,
    index: 0,
    timestamp: new Date().toISOString(),
    turn_type: 'system',
    player_input: null,
    powerup_used: null,
    ai_output: {
      narration: `Vous vous tenez au cœur du centre-ville, alors que l'aube commence à peine à éclairer les rues pavées. L'air est frais, et une légère brume s'accroche encore aux façades des immeubles. Hier soir, un incident mystérieux s'est produit ici même : un vol étrange dont personne ne comprend encore les tenants et aboutissants.

Des témoins parlent d'une silhouette suspecte aperçue près de l'ancien entrepôt, mais les détails restent flous. L'inspecteur Durand, un vétéran de la police locale, mène l'enquête officielle depuis le commissariat. Pendant ce temps, Marie Laurent, une habitante du quartier, semble avoir des informations qu'elle hésite à partager.

Vous sentez que cette affaire cache quelque chose de plus profond. Votre instinct vous dit qu'il est temps d'agir.

Que faites-vous ?`,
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
export function createNewSaveFile(): SaveFile {
  const gameState = initializeNewGame();
  const initialTurn = createInitialTurn(gameState);
  
  return {
    metadata: {
      save_version: 1,
      created_at: new Date().toISOString(),
      last_played_at: new Date().toISOString(),
      seed: Math.floor(Math.random() * 1000000),
      engine_version: '0.4.2',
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
