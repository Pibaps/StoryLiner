/**
 * Mock LLM API for local development
 * 
 * This provides realistic responses without calling actual LLM services.
 * Useful for frontend development and testing before deploying the real serverless function.
 * 
 * To use this:
 * 1. Copy this file content
 * 2. Create src/services/mockApiService.ts with this content
 * 3. Update apiService.ts to use mockApiService in dev mode
 * 4. Or run: vite --open and the mock API will intercept requests
 */

import type { LLMRequest, LLMResponse } from '../types/llm';

// Mock responses database
const mockResponses = [
  {
    input: /enquête|investigation|inspecte/i,
    response: {
      narration: `Vous vous mettez au travail, examinant attentivement les indices autour de vous. L'air frais du matin vous aide à réfléchir.

L'inspecteur Durand vous observe de loin, intrigué par votre intérêt pour cette affaire. Les badauds qui s'attardaient commencent à se disperser. Vous sentez que le temps presse – il n'y a que quelques heures avant que les pistes ne refroidissent.

Marie Laurent apparaît alors au coin de la rue, son expression anxieuse s'intensifie en vous voyant. Elle semble prête à parler.`,
      turn_summary: "Investigation",
      game_state_updates: {
        player: {
          inventory_add: [],
          inventory_remove_ids: [],
          traits_add: ['observateur'],
          traits_remove: [],
          flags_set_true: ['has_investigated_scene'],
          flags_set_false: [],
          reputation_profile_updates: {
            style: 'méthodique',
            perceived_by_npcs: {
              inspecteur_durand: 'curieux',
              marie_Laurent: 'menaçant',
            },
          },
        },
        world: {
          location_change_to: null,
          locations_visited_set_true: [],
          global_flags_set_true: ['scene_examined'],
          global_flags_set_false: [],
        },
        npcs: {
          updates: [
            {
              npc_id: 'marie_Laurent',
              attitude: 'nerveux mais coopératif',
              relationship_to_player: 'intrigué',
              alive: null,
              present_location_id: null,
              tags_add: ['wants_to_talk'],
              tags_remove: [],
            },
          ],
          new_npcs: [],
        },
        story: {
          main_objective: null,
          progress_stage: 'middle',
          open_threads_add: ['Marie veut révéler quelque chose'],
          open_threads_resolve: [],
          ending: null,
        },
        meta: {
          powerups_used_this_turn: [],
        },
      },
      updated_narrative_summary:
        'Vous avez examiné la scène et gagnez la confiance de Marie Laurent. Vous progressez dans votre enquête.',
      flags: {
        is_game_over: false,
        is_climax: false,
        ending_type: null,
        out_of_game_violation: false,
      },
    } as LLMResponse,
  },
  {
    input: /parle|discute|question/i,
    response: {
      narration: `Vous vous approchez de Marie Laurent, qui commence à raconter son histoire entre deux respirations tremblantes.

"J'ai vu quelque chose cette nuit", dit-elle. "Quelqu'un fouillait l'entrepôt abandonné. Je n'ai pas vu son visage, mais sa silhouette était... distincte. Grande, avec quelque chose de métallique."

Elle vous donne les détails : vers minuit, elle rentrait chez elle quand elle a remarqué une lumière dans le bâtiment. Elle était terrifiée mais trop curieuse pour ne pas regarder.

"Et puis j'ai entendu un bruit assourdissant. J'ai eu peur et je suis partie."`,      turn_summary: "Témoignage",      game_state_updates: {
        player: {
          inventory_add: [
            {
              id: 'witness_statement',
              label: 'Témoignage de Marie',
              tags: ['crucial', 'clue'],
              important: true,
            },
          ],
          inventory_remove_ids: [],
          traits_add: [],
          traits_remove: [],
          flags_set_true: ['talked_to_marie'],
          flags_set_false: [],
          reputation_profile_updates: {
            style: 'empathique',
            perceived_by_npcs: {
              marie_Laurent: 'digne de confiance',
            },
          },
        },
        world: {
          location_change_to: null,
          locations_visited_set_true: [],
          global_flags_set_true: ['warehouse_mentioned'],
          global_flags_set_false: [],
        },
        npcs: {
          updates: [
            {
              npc_id: 'marie_Laurent',
              attitude: 'reconnaissant',
              relationship_to_player: 'allié',
              alive: null,
              present_location_id: null,
              tags_remove: ['wants_to_talk'],
              tags_add: ['spoke_truth'],
            },
          ],
          new_npcs: [],
        },
        story: {
          main_objective: null,
          progress_stage: 'middle',
          open_threads_add: [],
          open_threads_resolve: ['Marie veut révéler quelque chose'],
          ending: null,
        },
        meta: {
          powerups_used_this_turn: [],
        },
      },
      updated_narrative_summary:
        'Marie vous a dit qu\'elle a vu quelqu\'un à l\'entrepôt la nuit du vol. L\'indice crucial : une silhouette grande avec quelque chose de métallique.',
      flags: {
        is_game_over: false,
        is_climax: false,
        ending_type: null,
        out_of_game_violation: false,
      },
    } as LLMResponse,
  },
  {
    input: /entrepôt|warehouse|lieu/i,
    response: {
      narration: `Vous décidez de vous rendre à l'entrepôt abandonné pour enquêter par vous-même. Le bâtiment se dresse devant vous, délabré et sinistre sous le couvert des nuages gris.

Les portes en métal sont entrouvertes, rouillées aux bords. À l'intérieur, l'air est lourd et imprégné d'humidité. Des caisses empilées depuis des années occupent les coins sombres.

Tout d'un coup, vous apercevez quelque chose : des traces de pas récentes dans la poussière, convergeant vers le fond du bâtiment. Et près d'elles, un objet brillant... une clé USB.`,
      turn_summary: "Découverte",
      game_state_updates: {
        player: {
          inventory_add: [
            {
              id: 'usb_key',
              label: 'Clé USB mystérieuse',
              tags: ['evidence', 'digital'],
              important: true,
            },
          ],
          inventory_remove_ids: [],
          traits_add: ['détective'],
          traits_remove: [],
          flags_set_true: ['visited_warehouse'],
          flags_set_false: [],
          reputation_profile_updates: {
            style: 'courageux',
            perceived_by_npcs: {},
          },
        },
        world: {
          location_change_to: 'entrepot_abandonne',
          locations_visited_set_true: ['entrepot_abandonne'],
          global_flags_set_true: ['usb_found'],
          global_flags_set_false: [],
        },
        npcs: {
          updates: [],
          new_npcs: [],
        },
        story: {
          main_objective: null,
          progress_stage: 'middle',
          open_threads_add: ['Que contient la clé USB ?'],
          open_threads_resolve: [],
          ending: null,
        },
        meta: {
          powerups_used_this_turn: [],
        },
      },
      updated_narrative_summary:
        'Vous avez trouvé une clé USB à l\'entrepôt. C\'est probablement la preuve que vous cherchiez.',
      flags: {
        is_game_over: false,
        is_climax: true,
        ending_type: null,
        out_of_game_violation: false,
      },
    } as LLMResponse,
  },
  {
    input: /clé|usb|données|contenu/i,
    response: {
      narration: `Vous examinez la clé USB, vos mains tremblant légèrement. Vous vous demandez ce qu'elle contient. Vous devez trouver un ordinateur.

Soudain, l'inspecteur Durand apparaît à la porte de l'entrepôt, vous surprenant à la main. "Qu'avez-vous trouvé ?" demande-t-il, suspicieux.

Vous lui montrez la clé. Son expression change – il la reconnaît. "C'est la clé de quelqu'un de haut placé. Quelqu'un qui ne devrait pas être impliqué dans cette affaire. Je dois faire un rapport."

L'inspecteur vous regarde intensément. "Êtes-vous prêt à révéler la vérité, même si c'est difficile ?"`,      turn_summary: "Révélation",      game_state_updates: {
        player: {
          inventory_add: [],
          inventory_remove_ids: [],
          traits_add: [],
          traits_remove: [],
          flags_set_true: ['showed_usb_to_inspector'],
          flags_set_false: [],
          reputation_profile_updates: {
            style: null,
            perceived_by_npcs: {
              inspecteur_durand: 'honnête et courageux',
            },
          },
        },
        world: {
          location_change_to: null,
          locations_visited_set_true: [],
          global_flags_set_true: ['truth_revealed'],
          global_flags_set_false: [],
        },
        npcs: {
          updates: [
            {
              npc_id: 'inspecteur_durand',
              attitude: 'respectueux',
              relationship_to_player: 'partenaire',
              alive: null,
              present_location_id: null,
              tags_add: [],
              tags_remove: [],
            },
          ],
          new_npcs: [],
        },
        story: {
          main_objective: null,
          progress_stage: 'climax',
          open_threads_add: [],
          open_threads_resolve: ['Que contient la clé USB ?'],
          ending: 'Vous avez découvert la vérité : le vol était orchestré par quelqu\'un à l\'intérieur du système. Ensemble, vous et l\'inspecteur Durand préparez l\'arrestation. Justice servie.',
        },
        meta: {
          powerups_used_this_turn: [],
        },
      },
      updated_narrative_summary:
        'L\'enquête est terminée. Vous avez révélé le coupable avec l\'aide de l\'inspecteur Durand.',
      flags: {
        is_game_over: true,
        is_climax: true,
        ending_type: 'victory',
        out_of_game_violation: false,
      },
    } as LLMResponse,
  },
];

/**
 * Generate a mock LLM response based on player input
 */
export function generateMockResponse(request: LLMRequest): LLMResponse {
  const playerInput = request.turn_input.player_input.toLowerCase();

  // Check for out-of-game requests
  const outOfGameKeywords = /bonjour|hello|comment ça va|météo|sport|politique|blague/i;
  if (outOfGameKeywords.test(playerInput)) {
    return {
      narration: `Tu es un jeu narratif. Je dois rester concentré sur l'histoire. Merci de continuer à explorer ce mystère avec moi.`,
      turn_summary: "Hors-jeu",
      game_state_updates: {
        player: { inventory_add: [], inventory_remove_ids: [], traits_add: [], traits_remove: [], flags_set_true: [], flags_set_false: [], reputation_profile_updates: { style: null, perceived_by_npcs: {} } },
        world: { location_change_to: null, locations_visited_set_true: [], global_flags_set_true: [], global_flags_set_false: [] },
        npcs: { updates: [], new_npcs: [] },
        story: { main_objective: null, progress_stage: null, open_threads_add: [], open_threads_resolve: [], ending: null },
        meta: { powerups_used_this_turn: [] },
      },
      updated_narrative_summary: request.narrative_summary,
      flags: {
        is_game_over: false,
        is_climax: false,
        ending_type: null,
        out_of_game_violation: true,
      },
    };
  }

  // Find matching response
  for (const mockData of mockResponses) {
    if (mockData.input.test(playerInput)) {
      return mockData.response;
    }
  }

  // Default response if no match
  return {
    narration: `Vous prenez un moment pour réfléchir à votre situation. L'affaire mystérieuse reste sans réponse, mais vous sentez que vous êtes sur la bonne piste.

Quelque chose dans l'air a changé. L'inspecteur Durand vous regarde avec plus d'intérêt maintenant. Marie Laurent semble avoir plus de courage pour parler.

Qu'allez-vous faire ensuite ?`,
    turn_summary: "Réflexion",
    game_state_updates: {
      player: { inventory_add: [], inventory_remove_ids: [], traits_add: [], traits_remove: [], flags_set_true: [], flags_set_false: [], reputation_profile_updates: { style: null, perceived_by_npcs: {} } },
      world: { location_change_to: null, locations_visited_set_true: [], global_flags_set_true: [], global_flags_set_false: [] },
      npcs: { updates: [], new_npcs: [] },
      story: { main_objective: null, progress_stage: null, open_threads_add: [], open_threads_resolve: [], ending: null },
      meta: { powerups_used_this_turn: [] },
    },
    updated_narrative_summary: request.narrative_summary,
    flags: {
      is_game_over: false,
      is_climax: false,
      ending_type: null,
      out_of_game_violation: false,
    },
  };
}

/**
 * Call mock API (simulates network delay)
 */
export async function callMockLLMAPI(request: LLMRequest): Promise<LLMResponse> {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 400));

  return generateMockResponse(request);
}
