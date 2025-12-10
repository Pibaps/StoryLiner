// Cloudflare Workers / LLM API Function
// This function handles AI requests with fallback support

/**
 * Liste des modèles Gemini disponibles (par ordre de préférence)
 */
const GEMINI_MODELS = [
  'gemini-2.5-flash',          // Meilleur rapport qualité/performance
  'gemini-2.5-flash-lite',     // Ultra rapide et efficace
  'gemini-2.0-flash',          // Seconde génération
  'gemini-2.0-flash-lite',     // Version légère 2.0
  'gemini-1.5-flash',          // Ancien mais stable
  'gemini-2.5-pro',            // Modèle avancé avec raisonnement
];

/**
 * Liste des modèles Mistral disponibles en free tier (par ordre de préférence)
 */
const MISTRAL_MODELS = [
  'mistral-small-latest',      // Meilleur modèle small
  'open-mistral-nemo',         // Multilingue, 12B paramètres
  'codestral-latest',          // Spécialisé code
  'pixtral-12b-2409',          // Vision + texte (multimodal)
];

/**
 * Call Gemini API avec un modèle spécifique
 */
async function callGemini(request, apiKey, modelName = 'gemini-2.5-flash') {
  const systemPrompt = buildSystemPrompt(request);
  const userPrompt = buildUserPrompt(request);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1/models/${modelName}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
          },
        ],
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 2048,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Gemini API error (${modelName}): ${response.status} - ${errorData}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!text) {
    throw new Error(`No response from Gemini (${modelName})`);
  }

  return parseAndCleanLLMResponse(text);
}

/**
 * Call Mistral API avec un modèle spécifique
 */
async function callMistral(request, apiKey, modelName = 'mistral-small-latest') {
  const systemPrompt = buildSystemPrompt(request);
  const userPrompt = buildUserPrompt(request);

  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Mistral API error (${modelName}): ${response.status} - ${errorData}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  
  if (!text) {
    throw new Error(`No response from Mistral (${modelName})`);
  }

  return parseAndCleanLLMResponse(text);
}

/**
 * Essaie tous les modèles Gemini avec fallback
 */
async function tryGeminiWithFallback(request, apiKey) {
  let lastError;
  
  for (const model of GEMINI_MODELS) {
    try {
      console.log(`Tentative avec Gemini: ${model}`);
      const response = await callGemini(request, apiKey, model);
      console.log(`Succès avec Gemini: ${model}`);
      return response;
    } catch (error) {
      console.error(`Échec avec ${model}:`, error.message);
      lastError = error;
      // Continue avec le modèle suivant
    }
  }
  
  throw new Error(`Tous les modèles Gemini ont échoué. Dernière erreur: ${lastError?.message}`);
}

/**
 * Essaie tous les modèles Mistral avec fallback
 */
async function tryMistralWithFallback(request, apiKey) {
  let lastError;
  
  for (const model of MISTRAL_MODELS) {
    try {
      console.log(`Tentative avec Mistral: ${model}`);
      const response = await callMistral(request, apiKey, model);
      console.log(`Succès avec Mistral: ${model}`);
      return response;
    } catch (error) {
      console.error(`Échec avec ${model}:`, error.message);
      lastError = error;
      // Continue avec le modèle suivant
    }
  }
  
  throw new Error(`Tous les modèles Mistral ont échoué. Dernière erreur: ${lastError?.message}`);
}

/**
 * Build system prompt
 */
function buildSystemPrompt(request) {
  return `Tu es un moteur de jeu narratif interactif. Tu dois répondre UNIQUEMENT avec un objet JSON valide au format LLMResponse.

RÈGLES IMPORTANTES :
- Ton ton doit être ${request.context.rules.tone}
- Narration à la ${request.context.rules.narration_style.person}e personne
- Maximum ${request.context.rules.narration_style.max_paragraphs} paragraphes
- Le jeu doit converger vers une fin en ~${request.context.rules.game_constraints.max_turns_recommended} tours
 - Le jeu doit converger vers une fin en ~${request.context.rules.game_constraints.max_turns_recommended} tours
 - À LA FIN DE CHAQUE TOUR, INCLUE AU MOINS UNE RÉACTION D'UN PNJ, UN ÉVÉNEMENT OU UNE CONSÉQUENCE QUI POUSSE LE JOUEUR À AGIR ; NE JAMAIS TERMINER UNIQUEMENT PAR UNE ACTION DU JOUEUR NI UTILISER LA PHRASE DIRECTE « QUE FAITES-VOUS ? »
 - Ne jamais outrepasser l'action du joueur
- Respecter l'inventaire et les NPCs existants
- ${request.context.system_policies.deny_out_of_game_requests ? 'Refuser les demandes hors-jeu avec out_of_game_violation: true' : ''}

FORMAT DE RÉPONSE JSON :
{
  "narration": "texte narratif immersif",
  "game_state_updates": {
    "player": { "inventory_add": [], "inventory_remove_ids": [], "traits_add": [], "traits_remove": [], "flags_set_true": [], "flags_set_false": [], "reputation_profile_updates": {} },
    "world": { "location_change_to": null, "locations_visited_set_true": [], "global_flags_set_true": [], "global_flags_set_false": [] },
    "npcs": { "updates": [], "new_npcs": [] },
    "story": { "main_objective": null, "progress_stage": null, "open_threads_add": [], "open_threads_resolve": [], "ending": null },
    "meta": { "powerups_used_this_turn": [] }
  },
  "updated_narrative_summary": "résumé court de l'état actuel",
  "flags": {
    "is_game_over": false,
    "is_climax": false,
    "ending_type": null,
    "out_of_game_violation": false
  }
}`;
}

/**
 * Build user prompt
 */
function buildUserPrompt(request) {
  return `CONTEXTE DU JEU :
${request.narrative_summary}

ACTION DU JOUEUR :
"${request.turn_input.player_input}"

${request.turn_input.powerup_used_code ? `POWER-UP UTILISÉ : ${request.turn_input.powerup_used_code}` : ''}

Réponds avec un JSON valide selon le format LLMResponse.`;
}

/**
 * Parse and clean LLM response
 */
function parseAndCleanLLMResponse(text) {
  // Try to extract JSON from markdown code blocks
  let jsonText = text.trim();
  
  const jsonMatch = text.match(/``````/);
  if (jsonMatch) {
    jsonText = jsonMatch[1];
  }

  // Remove any leading/trailing non-JSON content
  const firstBrace = jsonText.indexOf('{');
  const lastBrace = jsonText.lastIndexOf('}');
  
  if (firstBrace !== -1 && lastBrace !== -1) {
    jsonText = jsonText.substring(firstBrace, lastBrace + 1);
  }

  try {
    const parsed = JSON.parse(jsonText);
    
    // Validate required fields
    if (!parsed.narration || !parsed.game_state_updates || !parsed.flags) {
      throw new Error('Missing required fields in LLM response');
    }

    return parsed;
  } catch (error) {
    throw new Error(`Invalid JSON from LLM: ${error.message}`);
  }
}

/**
 * Main handler
 */
export default {
  async fetch(request, env, ctx) {
    // CORS headers
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: corsHeaders });
    }

    try {
      const llmRequest = await request.json();
      
      const primaryProvider = env.PRIMARY_PROVIDER || 'gemini';
      let response;
      let allErrors = [];

      // Try primary provider avec tous ses modèles
      try {
        if (primaryProvider === 'gemini' && env.GEMINI_API_KEY) {
          response = await tryGeminiWithFallback(llmRequest, env.GEMINI_API_KEY);
        } else if (primaryProvider === 'mistral' && env.MISTRAL_API_KEY) {
          response = await tryMistralWithFallback(llmRequest, env.MISTRAL_API_KEY);
        } else {
          throw new Error('No API key configured for primary provider');
        }
      } catch (primaryError) {
        console.error('Primary provider failed:', primaryError.message);
        allErrors.push(`Primary (${primaryProvider}): ${primaryError.message}`);
        
        // Try fallback provider avec tous ses modèles
        try {
          if (primaryProvider === 'gemini' && env.MISTRAL_API_KEY) {
            console.log('Basculement vers Mistral...');
            response = await tryMistralWithFallback(llmRequest, env.MISTRAL_API_KEY);
          } else if (primaryProvider === 'mistral' && env.GEMINI_API_KEY) {
            console.log('Basculement vers Gemini...');
            response = await tryGeminiWithFallback(llmRequest, env.GEMINI_API_KEY);
          } else {
            throw primaryError;
          }
        } catch (fallbackError) {
          console.error('Fallback provider failed:', fallbackError.message);
          allErrors.push(`Fallback: ${fallbackError.message}`);
          throw new Error(`Tous les providers ont échoué:\n${allErrors.join('\n')}`);
        }
      }

      // If the response seems to end with a player action only (dead-end), ask for a short extension
      try {
        const isDeadEnd = (narration, playerInput, npcNames = []) => {
          if (!narration || !narration.trim()) return false;
          const normalize = (s) => s.toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
          const narrationNorm = normalize(narration);
          const playerNorm = (playerInput || '').toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
          const sentences = narrationNorm.split(/[\.\?\!]+/).map(s => s.trim()).filter(Boolean);
          const lastSentence = sentences.length > 0 ? sentences[sentences.length - 1] : narrationNorm;

          // If the narration ends exactly with the player's input, it's likely a dead-end
          if (playerNorm && narrationNorm.endsWith(playerNorm)) return true;

          // If last sentence includes a reaction keyword, consider it OK
          const reactionKeywords = ['dit', 'répond', 'réplique', 'réagit', 'soupire', 'regarde', 'hausse', 'hoche', 'observe', 'semble', 'arrive', 'apparaît', 'prend', 'déclare', 'offre', 'donne', 'confesse', 'révèle', 'soupir'];
          for (const k of reactionKeywords) {
            if (lastSentence.includes(k)) return false;
          }

          // If last sentence mentions an NPC name, assume it's a reaction
          for (const nm of npcNames) {
            if (nm && lastSentence.includes(nm.toLowerCase())) return false;
          }

          // If last sentence is short or starts with a pronoun referencing the player, it's likely an action
          if (lastSentence.startsWith('tu ') || lastSentence.startsWith('vous ') || lastSentence.startsWith('je ') || lastSentence.length < 30) return true;
          return false;
        };

        const playerInput = llmRequest?.turn_input?.player_input || '';
        const npcNames = (llmRequest?.state_summary?.npcs_short || []).map(n => n.name?.toLowerCase()).filter(Boolean);

        if (isDeadEnd(response.narration, playerInput, npcNames) && !response.flags?.is_game_over) {
          console.log('Dead-end detected in worker — requesting extension');
          const extensionInstruction = `${playerInput} — Extension: ajoute la réaction d'un PNJ ou un événement concret en conséquence, sans poser directement de question au joueur; termine par un élément qui incite le joueur à agir (ex: une information nouvelle, un choix implicite).`;
          const extensionRequest = Object.assign({}, llmRequest, {
            turn_input: { player_input: extensionInstruction, powerup_used_code: llmRequest.turn_input.powerup_used_code },
          });

          let extensionResponse;
          try {
            if (primaryProvider === 'gemini' && env.GEMINI_API_KEY) {
              extensionResponse = await tryGeminiWithFallback(extensionRequest, env.GEMINI_API_KEY);
            } else if (primaryProvider === 'mistral' && env.MISTRAL_API_KEY) {
              extensionResponse = await tryMistralWithFallback(extensionRequest, env.MISTRAL_API_KEY);
            } else if (primaryProvider === 'gemini' && env.MISTRAL_API_KEY) {
              extensionResponse = await tryMistralWithFallback(extensionRequest, env.MISTRAL_API_KEY);
            } else if (primaryProvider === 'mistral' && env.GEMINI_API_KEY) {
              extensionResponse = await tryGeminiWithFallback(extensionRequest, env.GEMINI_API_KEY);
            }
          } catch (extErr) {
            console.warn('Extension LLM call failed:', extErr.message || extErr);
          }

          if (extensionResponse && extensionResponse.narration) {
            // Append extended narration
            response.narration = response.narration.trim() + '\n\n' + extensionResponse.narration.trim();

            // Merge game_state_updates recursively
            const mergeUpdates = (base, ext) => {
              if (!base) return JSON.parse(JSON.stringify(ext || {}));
              if (!ext) return base;
              const out = JSON.parse(JSON.stringify(base));
              for (const key of Object.keys(ext || {})) {
                if (Array.isArray(ext[key])) {
                  out[key] = Array.isArray(out[key]) ? [...out[key], ...ext[key]] : [...ext[key]];
                } else if (ext[key] && typeof ext[key] === 'object') {
                  out[key] = mergeUpdates(out[key] || {}, ext[key]);
                } else {
                  out[key] = ext[key];
                }
              }
              return out;
            };

            response.game_state_updates = mergeUpdates(response.game_state_updates || {}, extensionResponse.game_state_updates || {});

            // Merge flags defensively
            response.flags = {
              is_game_over: !!(response.flags?.is_game_over || extensionResponse.flags?.is_game_over),
              is_climax: !!(response.flags?.is_climax || extensionResponse.flags?.is_climax),
              ending_type: extensionResponse.flags?.ending_type || response.flags?.ending_type || null,
              out_of_game_violation: !!(response.flags?.out_of_game_violation || extensionResponse.flags?.out_of_game_violation),
            };
          }
        }
      } catch (deadErr) {
        console.warn('Dead-end detection or extension failed:', deadErr.message || deadErr);
      }

      return new Response(JSON.stringify(response), {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      });
    } catch (error) {
      console.error('API error:', error);
      return new Response(
        JSON.stringify({ 
          error: 'llm_invalid_json', 
          message: String(error.message || error),
          details: 'Tous les modèles disponibles ont été tentés sans succès'
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }
  },
};