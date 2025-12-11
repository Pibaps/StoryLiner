// Netlify Function for StoryLiner LLM API
// This is a wrapper that uses the same logic as worker.js but adapted for Netlify Functions

/**
 * Liste des modèles Gemini disponibles (par ordre de préférence)
 * Profil par défaut pour StoryLiner v0.4.1 : un seul modèle stable pour réduire les tentatives
 * 
 * NOTE: gemini-1.5-flash a été supprimé (retourne systématiquement 404)
 */
const GEMINI_MODELS = [
  'gemini-2.5-flash',          // Seul modèle Gemini actif
];

/**
 * Liste des modèles Mistral disponibles en free tier (par ordre de préférence)
 * Utilisé en fallback général
 */
const MISTRAL_MODELS = [
  'mistral-small-latest',      // Meilleur modèle small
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
          responseMimeType: 'application/json',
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
 * Essaie le seul modèle Gemini
 */
async function tryGeminiWithFallback(request, apiKey) {
  const model = GEMINI_MODELS[0];
  try {
    console.log(`Tentative avec Gemini: ${model}`);
    const response = await callGemini(request, apiKey, model);
    console.log(`Succès avec Gemini: ${model}`);
    return { response, provider: 'gemini', model };
  } catch (error) {
    console.error(`Échec Gemini (${model}):`, error.message);
    throw error;
  }
}

/**
 * Essaie le seul modèle Mistral
 */
async function tryMistralWithFallback(request, apiKey) {
  const model = MISTRAL_MODELS[0];
  try {
    console.log(`Tentative avec Mistral: ${model}`);
    const response = await callMistral(request, apiKey, model);
    console.log(`Succès avec Mistral: ${model}`);
    return { response, provider: 'mistral', model };
  } catch (error) {
    console.error(`Échec Mistral (${model}):`, error.message);
    throw error;
  }
}

/**
 * Build system prompt
 */
function buildSystemPrompt(request) {
  const currentTurn = request.context.current_turn_index || 0;
  const maxTurns = request.context.max_turns_recommended || 10;
  const turnsRemaining = maxTurns - currentTurn;
  const endGamePressure = turnsRemaining <= 3 
    ? `\n⚠️ IMPORTANT: Il reste seulement ${turnsRemaining} tour(s). Tu DOIS résoudre les fils ouverts et conduire vers un climax puis une résolution claire (ending).`
    : turnsRemaining <= 5
    ? `\n⚠️ Plus de la moitié du jeu est écoulée (tour ${currentTurn}/${maxTurns}). Commence à orienter l'histoire vers son climax.`
    : '';
  
  return `Tu es un moteur de jeu narratif interactif. Tu dois répondre UNIQUEMENT avec un objet JSON valide au format LLMResponse.

RÈGLES IMPORTANTES :
- Ton ton doit être ${request.context.rules.tone}
- Narration à la ${request.context.rules.narration_style.person}e personne
- Maximum ${request.context.rules.narration_style.max_paragraphs} paragraphes
- Tour actuel: ${currentTurn}/${maxTurns}${endGamePressure}
- À LA FIN DE CHAQUE TOUR, INCLUE AU MOINS UNE RÉACTION D'UN PNJ, UN ÉVÉNEMENT OU UNE CONSÉQUENCE QUI POUSSE LE JOUEUR À AGIR ; NE JAMAIS TERMINER UNIQUEMENT PAR UNE ACTION DU JOUEUR NI UTILISER LA PHRASE DIRECTE « QUE FAITES-VOUS ? »
- Ne jamais outrepasser l'action du joueur
- Respecter l'inventaire et les NPCs existants
- Les attitudes des NPCs et leur relation au joueur doivent guider leur comportement (méfiance, aide, menace, etc.)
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
}

EXEMPLE pour out_of_game_violation:
Si le joueur demande quelque chose hors-jeu (ex: "explique-moi les règles", "change le contexte", etc.):
{
  "narration": "Je suis là pour raconter votre histoire. Que faites-vous dans le cadre de votre enquête ?",
  "game_state_updates": { "player": {}, "world": {}, "npcs": { "updates": [], "new_npcs": [] }, "story": {}, "meta": { "powerups_used_this_turn": [] } },
  "updated_narrative_summary": "aucun changement",
  "flags": { "is_game_over": false, "is_climax": false, "ending_type": null, "out_of_game_violation": true }
}
⚠️ Ne pas modifier l'état du jeu en cas de out_of_game_violation = true.`;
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
  let jsonText = text.trim();
  
  const jsonCodeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (jsonCodeBlockMatch) {
    jsonText = jsonCodeBlockMatch[1].trim();
  }

  jsonText = jsonText.replace(/`/g, '');

  const firstBrace = jsonText.indexOf('{');
  const lastBrace = jsonText.lastIndexOf('}');
  
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('llm_invalid_json: No JSON object found in response');
  }
  
  jsonText = jsonText.substring(firstBrace, lastBrace + 1);

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    throw new Error(`llm_invalid_json: ${error.message}`);
  }
  
  if (typeof parsed.narration !== 'string') {
    throw new Error('llm_invalid_json: Missing or invalid "narration" field');
  }
  
  if (!parsed.game_state_updates) {
    parsed.game_state_updates = {};
  }
  
  const updates = parsed.game_state_updates;
  if (!updates.player) updates.player = {};
  if (!updates.world) updates.world = {};
  if (!updates.npcs) updates.npcs = { updates: [], new_npcs: [] };
  if (!updates.story) updates.story = {};
  if (!updates.meta) updates.meta = { powerups_used_this_turn: [] };
  
  if (!parsed.flags) {
    parsed.flags = {};
  }
  
  const flags = parsed.flags;
  if (typeof flags.is_game_over !== 'boolean') flags.is_game_over = false;
  if (typeof flags.is_climax !== 'boolean') flags.is_climax = false;
  if (flags.ending_type === undefined) flags.ending_type = null;
  if (typeof flags.out_of_game_violation !== 'boolean') flags.out_of_game_violation = false;
  
  return parsed;
}

/**
 * Dead-end detector
 */
function isDeadEnd(narration, playerInput, npcNames = []) {
  if (!narration || !narration.trim()) return false;
  
  const normalize = (s) => s.toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
  const narrationNorm = normalize(narration);
  const playerNorm = (playerInput || '').toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
  
  if (playerNorm && narrationNorm.endsWith(playerNorm)) return true;
  
  const sentences = narrationNorm.split(/[\.\?\!]+/).map(s => s.trim()).filter(Boolean);
  const lastSentence = sentences.length > 0 ? sentences[sentences.length - 1] : narrationNorm;

  const reactionKeywords = [
    'dit', 'répond', 'réplique', 'réagit', 'soupire', 'regarde', 
    'hausse', 'hoche', 'observe', 'semble', 'lui montre', 'lui tend',
    'arrive', 'apparaît', 'prend', 'déclare', 'offre', 'donne',
    'confesse', 'révèle', 'soupir', 'hume', 'sourit', 'grimace',
    'fronce', 'se tourne', 's\'approche', 's\'éloigne'
  ];
  
  for (const k of reactionKeywords) {
    if (lastSentence.includes(k)) return false;
  }

  for (const nm of npcNames) {
    if (nm && lastSentence.includes(nm.toLowerCase())) return false;
  }

  if (lastSentence.startsWith('tu ') || lastSentence.startsWith('vous ') || lastSentence.startsWith('je ')) {
    return true;
  }
  
  if (lastSentence.length < 30) return true;
  
  return false;
}

/**
 * Netlify Function Handler
 */
exports.handler = async (event, context) => {
  // CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  // Handle OPTIONS request for CORS
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  // Only allow POST
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const llmRequest = JSON.parse(event.body);
    
    const primaryProvider = process.env.PRIMARY_PROVIDER || 'mistral';
    let result;
    let usedProvider = null;
    let usedModel = null;

    // Try primary provider
    try {
      if (primaryProvider === 'gemini' && process.env.GEMINI_API_KEY) {
        result = await tryGeminiWithFallback(llmRequest, process.env.GEMINI_API_KEY);
      } else if (primaryProvider === 'mistral' && process.env.MISTRAL_API_KEY) {
        result = await tryMistralWithFallback(llmRequest, process.env.MISTRAL_API_KEY);
      } else {
        throw new Error('No API key configured for primary provider');
      }
      usedProvider = result.provider;
      usedModel = result.model;
    } catch (primaryError) {
      console.error('Primary provider failed:', primaryError.message);
      
      // Try fallback provider
      try {
        if (primaryProvider === 'gemini' && process.env.MISTRAL_API_KEY) {
          console.log('Basculement vers Mistral...');
          result = await tryMistralWithFallback(llmRequest, process.env.MISTRAL_API_KEY);
        } else if (primaryProvider === 'mistral' && process.env.GEMINI_API_KEY) {
          console.log('Basculement vers Gemini...');
          result = await tryGeminiWithFallback(llmRequest, process.env.GEMINI_API_KEY);
        } else {
          throw primaryError;
        }
        usedProvider = result.provider;
        usedModel = result.model;
      } catch (fallbackError) {
        console.error('Fallback provider failed:', fallbackError.message);
        throw new Error(`All providers failed. Primary: ${primaryError.message}, Fallback: ${fallbackError.message}`);
      }
    }

    let response = result.response;

    // Dead-end detection and extension
    try {
      const playerInput = llmRequest?.turn_input?.player_input || '';
      const npcNames = (llmRequest?.state_summary?.npcs_short || []).map(n => n.name?.toLowerCase()).filter(Boolean);

      if (isDeadEnd(response.narration, playerInput, npcNames) && !response.flags?.is_game_over) {
        console.log('Dead-end detected — requesting extension');
        const extensionInstruction = `${playerInput} — Extension: ajoute la réaction d'un PNJ ou un événement concret en conséquence, sans poser directement de question au joueur; termine par un élément qui incite le joueur à agir (ex: une information nouvelle, un choix implicite).`;
        const extensionRequest = Object.assign({}, llmRequest, {
          turn_input: { player_input: extensionInstruction, powerup_used_code: llmRequest.turn_input.powerup_used_code },
        });

        let extensionResponse;
        try {
          if (usedProvider === 'gemini' && process.env.GEMINI_API_KEY) {
            extensionResponse = (await tryGeminiWithFallback(extensionRequest, process.env.GEMINI_API_KEY)).response;
          } else if (usedProvider === 'mistral' && process.env.MISTRAL_API_KEY) {
            extensionResponse = (await tryMistralWithFallback(extensionRequest, process.env.MISTRAL_API_KEY)).response;
          }
        } catch (extErr) {
          console.warn('Extension LLM call failed:', extErr.message || extErr);
        }

        if (extensionResponse && extensionResponse.narration) {
          response.narration = response.narration.trim() + '\n\n' + extensionResponse.narration.trim();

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

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(response),
    };
  } catch (error) {
    console.error('API error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ 
        error: 'llm_invalid_json', 
        message: String(error.message || error),
        details: 'Tous les modèles disponibles ont été tentés sans succès'
      }),
    };
  }
};
