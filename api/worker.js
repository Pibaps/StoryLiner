// Cloudflare Workers / LLM API Function
// This function handles AI requests with fallback support

/**
 * Liste des modèles Gemini disponibles gratuitement (par ordre de préférence)
 * Tous les modèles stables et preview disponibles sur Google AI Studio
 * NOTE: gemini-2.5-flash supprimé (JSON invalide), utiliser gemini-2.5-flash-lite à la place
 */
const GEMINI_MODELS = [
  'gemini-2.5-flash-lite',     // Excellent rapport qualité/vitesse
  'gemini-2.5-pro',            // Meilleur modèle Gemini
  'gemini-3-flash-preview',    // Dernier modèle (preview)
  'gemini-3-pro-preview',      // Pro version (preview)
  'gemini-2.0-flash',          // Stable et rapide
  'gemma-2-9b',                // Modèle open-weight
];

/**
 * Liste des modèles Mistral disponibles gratuitement en free tier (par ordre de préférence)
 * Tous les modèles stables de La Plateforme Mistral
 */
const MISTRAL_MODELS = [
  'mistral-small-latest',            // Meilleur modèle small (stable)
  'devstral-small-2505',             // Modèle développement optimisé
  'ministral-3b-latest',             // Très rapide
  'codestral-latest',                // Optimisé pour code
];

/**
 * Call Gemini API avec un modèle spécifique
 */
async function callGemini(request, apiKey, modelName = 'gemini-2.5-flash-lite') {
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
          // Note: response_mime_type removed - not supported by all Gemini models
          // Rely on prompt instructions for JSON output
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
async function callMistral(request, apiKey, modelName = 'mistral-small-3.2-24b-instruct') {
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
      // Native JSON mode - guarantees valid JSON output
      response_format: { type: 'json_object' },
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
 * Essaie tous les modèles Gemini avec fallback automatique
 * Boucle à travers tous les modèles disponibles jusqu'au succès
 */
async function tryGeminiWithFallback(request, apiKey) {
  let lastError;
  
  for (const model of GEMINI_MODELS) {
    try {
      console.log(`Tentative avec Gemini: ${model}`);
      const response = await callGemini(request, apiKey, model);
      console.log(`✓ Succès avec Gemini: ${model}`);
      return { response, provider: 'gemini', model };
    } catch (error) {
      console.error(`✗ Échec Gemini (${model}):`, error.message);
      lastError = error;
      // Continue to next model
    }
  }
  
  // All models failed
  throw lastError || new Error('All Gemini models failed');
}

/**
 * Essaie tous les modèles Mistral avec fallback automatique
 * Boucle à travers tous les modèles disponibles jusqu'au succès
 */
async function tryMistralWithFallback(request, apiKey) {
  let lastError;
  
  for (const model of MISTRAL_MODELS) {
    try {
      console.log(`Tentative avec Mistral: ${model}`);
      const response = await callMistral(request, apiKey, model);
      console.log(`✓ Succès avec Mistral: ${model}`);
      return { response, provider: 'mistral', model };
    } catch (error) {
      console.error(`✗ Échec Mistral (${model}):`, error.message);
      lastError = error;
      // Continue to next model
    }
  }
  
  // All models failed
  throw lastError || new Error('All Mistral models failed');
}

/**
 * Build system prompt
 */
function buildSystemPrompt(request) {
  const storySystem = request.prompts?.system_prompt || '';
  const currentTurn = request.context.current_turn_index || 0;
  const maxTurns = request.context.max_turns_recommended || 10;
  const turnsRemaining = maxTurns - currentTurn;
  const endGamePressure = turnsRemaining <= 3 
    ? `\n⚠️ IMPORTANT: Il reste seulement ${turnsRemaining} tour(s). Tu DOIS résoudre les fils ouverts et conduire vers un climax puis une résolution claire (ending).`
    : turnsRemaining <= 5
    ? `\n⚠️ Plus de la moitié du jeu est écoulée (tour ${currentTurn}/${maxTurns}). Commence à orienter l'histoire vers son climax.`
    : '';
  
  // Build list of previous turn summaries to avoid exact duplicates
  const previousSummaries = (request.context.previous_turn_summaries || []).map(s => s.toLowerCase().trim());
  const previousSummariesList = previousSummaries.length > 0 
    ? `\nRésumés des tours précédents (ÉVITE les doublons exacts) : ${previousSummaries.join(', ')}`
    : '';
  
  const guardrails = `Tu es un moteur de jeu narratif interactif. Tu dois répondre UNIQUEMENT avec un objet JSON valide au format LLMResponse.

⚠️ SCHÉMA JSON STRICT - RESPECTE EXACTEMENT CES RÈGLES :

ENUMS REQUIS (valeurs EXACTES, pas de traduction, pas de variations) :
- importance: DOIT être "main", "side" ou "background"
- progress_stage: DOIT être "beginning", "middle", "climax" ou "resolution"
- alive: DOIT être true ou false (booléen)
- ending_type: DOIT être "victory", "failure", "bittersweet", "open_ended" ou "sacrifice"

TYPES DE CHAMPS (sois précis) :
- reputation_profile_updates.perceived_by_npcs: Objet avec STRING VALUES uniquement
  CORRECT: { "npc_01": "méfiant", "npc_02": "neutre" }
  INCORRECT: { "npc_01": { "value": "méfiant" } }
- Tous les champs "add" et "remove" doivent être des TABLEAUX de chaînes
- Les champs booléens doivent être true/false, jamais null ou des chaînes

RÈGLES IMPORTANTES :
- Ton ton doit être ${request.context.rules.tone}
- Narration à la ${request.context.rules.narration_style.person}e personne
- Maximum ${request.context.rules.narration_style.max_paragraphs} paragraphes
- Tour actuel: ${currentTurn}/${maxTurns}${endGamePressure}
- À LA FIN DE CHAQUE TOUR, INCLUE AU MOINS UNE RÉACTION D'UN PNJ, UN ÉVÉNEMENT OU UNE CONSÉQUENCE QUI POUSSE LE JOUEUR À AGIR ; NE JAMAIS TERMINER UNIQUEMENT PAR UNE ACTION DU JOUEUR NI UTILISER LA PHRASE DIRECTE « QUE FAITES-VOUS ? »
- ${request.context.system_policies.deny_out_of_game_requests ? 'Refuser les demandes hors-jeu avec out_of_game_violation: true' : ''}${previousSummariesList}

⚠️ COHÉRENCE NARRATIVE CRITIQUE (respecte l'état du monde) :

1. INTERPRÉTER L'ACTION DU JOUEUR :
   - Interprète généreusement ce que le joueur veut faire, même si ce n'est pas écrit mot-à-mot
   - Si le joueur écrit "je propose à [NPC] de venir", MONTRE sa réponse (accepte/refuse/hésite) CLAIREMENT
   - Si le joueur décrit des actions (se rendre quelque part, parler, chercher), RACONTE comment il les fait et ce qui se passe
   - Le joueur n'écrit PAS forcément ses dialogues : TU dois les créer en fonction de son action et de son rôle

2. DIALOGUES DU PERSONNAGE JOUEUR :
   - Si le joueur dit "je propose X", fais-le PARLER dans la narration (ex: « Marie, tu veux venir avec moi ? »)
   - Si le joueur dit "je demande Y", fais-le PARLER (ex: « Chef, qu'est-ce que tu sais sur cette affaire ? »)
   - Adapte le ton du joueur selon son rôle et la situation
   - Le joueur ne doit jamais rester totalement muet si son action implique de parler

3. RÉPONSES DES PNJ :
   - Quand un PNJ est sollicité, il DOIT réagir IMMÉDIATEMENT dans ce tour (pas au tour suivant)
   - Si le joueur propose à un PNJ de l'accompagner, MONTRE si le PNJ accepte/refuse et MET À JOUR present_location_id
   - Un PNJ ne se répète PAS sauf si sollicité à nouveau ou si la situation change
   - Respecte l'attitude et relationship_to_player du PNJ dans sa réponse

4. COHÉRENCE AVEC L'ÉTAT DU MONDE :
   - Si un objet/colis a été "repéré par les autorités", il NE PEUT PAS être encore dans les mains d'un civil
   - Les autorités auraient déjà sécurisé/évacué/neutralisé tout objet signalé
   - Ne contredis JAMAIS les faits établis dans le contexte système ou les tours précédents
   - Si un événement est décrit comme "en cours" (action en cours, intervention active), cet événement DOIT être visible

5. CLARTÉ DE SITUATION :
   - À la fin de la narration, le joueur doit TOUJOURS savoir :
     * Où il se trouve EXACTEMENT
     * Qui est avec lui (PNJ présents)
     * Ce qui vient de se passer
     * Quel est le prochain défi/choix immédiat

- Ne jamais outrepasser l'action du joueur
- Respecter l'inventaire et les NPCs existants
- Les attitudes des NPCs et leur relation au joueur doivent guider leur comportement (méfiance, aide, menace, etc.)
- Le champ "turn_summary" ne doit PAS être un doublon exact d'un résumé précédent. Varie le texte (ex. "Rencontre" vs "Première rencontre", "Découverte" vs "Découverte importante").
 - Fournir des DÉTAILS CONCRETS et des DIALOGUES DIRECTS dans la narration : lorsque un personnage parle, écris ses paroles entre guillemets français, par ex. Marie Laurent : « … ». Évite les phrases vagues telles que “elle raconte” sans contenu.
 - Chaque narration doit faire APPRENDRE quelque chose au joueur (faits, informations, noms, lieux, heures, contradictions) pour lui permettre de répondre. Pas de conversation vide : si quelqu'un parle, on sait CE QU'IL DIT.
 - Termine naturellement par un élément qui IMPLIQUE une prochaine action (élément à vérifier, piste à explorer, choix implicite), sans poser de question directe.

FORMAT DE RÉPONSE JSON (exemple complet) :
{
  "narration": "texte narratif immersif",
  "turn_summary": "résumé court (1-2 mots)",
  "game_state_updates": {
    "player": { 
      "inventory_add": [{ "id": "item_001", "label": "Objet important", "tags": ["quest"], "important": true }], 
      "inventory_remove_ids": [], 
      "traits_add": [], 
      "traits_remove": [], 
      "flags_set_true": [], 
      "flags_set_false": [], 
      "reputation_profile_updates": { "style": null, "perceived_by_npcs": {} } 
    },
    "world": { 
      "location_change_to": null, 
      "locations_visited_set_true": [], 
      "global_flags_set_true": [], 
      "global_flags_set_false": [] 
    },
    "npcs": { 
      "updates": [
        { "npc_id": "npc_ally_01", "attitude": "coopératif", "relationship_to_player": "allié", "alive": true, "present_location_id": "location_01", "tags_add": [], "tags_remove": [] }
      ], 
      "new_npcs": [
        { "npc_id": "npc_new_01", "name": "Nouveau Personnage", "role": "Personnage important", "importance": "main", "attitude": "défensif", "relationship_to_player": "méfiant", "alive": true, "present_location_id": null, "tags": [] }
      ] 
    },
⚠️ RÈGLES STRICTES POUR LES ENUMS:
- "importance" ne peut être que: "main", "side", ou "background" (JAMAIS "secondaire", "secondary", etc.)
- "progress_stage" ne peut être que: "beginning", "middle", "climax", "resolution"
- "perceived_by_npcs" est un objet avec clés = npc_id et VALEURS = chaînes de caractères (pas d'objets)
  Exemple CORRECT: { "npc_01": "méfiant", "npc_02": "neutraliste" }
  Exemple INCORRECT: { "npc_01": { "value": "méfiant" }, "npc_02": { ... } }
    "story": { 
      "main_objective": null, 
      "progress_stage": "middle", 
      "open_threads_add": ["Atteindre l'objectif principal"], 
      "open_threads_resolve": [], 
      "ending": null 
    },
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

⚠️ IMPORTANT : Le champ "turn_summary" doit être un texte court (1-2 mots, max 100 caractères) qui résume l'action ou l'événement principal de ce tour.
Exemples : "Rencontre", "Découverte", "Action", "Déplacement", "Révélation", "Décision", etc. Préfère des résumés qui reflètent le contenu du tour (ex. "Conversation", "Obtenir info", "Échanger objet").

EXEMPLE pour out_of_game_violation:
Si le joueur demande quelque chose hors-jeu (ex: "explique-moi les règles", "change le contexte", etc.):
{
  "narration": "Je suis là pour raconter votre histoire. Quelle est votre prochaine action ?",
  "turn_summary": "Hors-jeu",
  "game_state_updates": { "player": {}, "world": {}, "npcs": { "updates": [], "new_npcs": [] }, "story": {}, "meta": { "powerups_used_this_turn": [] } },
  "updated_narrative_summary": "aucun changement",
  "flags": { "is_game_over": false, "is_climax": false, "ending_type": null, "out_of_game_violation": true }
}
⚠️ Ne pas modifier l'état du jeu en cas de out_of_game_violation = true.`;
  return [storySystem, guardrails].filter(Boolean).join('\n\n');
}

/**
 * Build user prompt
 */
function buildUserPrompt(request) {
  const storyUser = request.prompts?.user_prompt || '';
  const base = `CONTEXTE DU JEU :
${request.narrative_summary}

ACTION DU JOUEUR :
"${request.turn_input.player_input}"

${request.turn_input.powerup_used_code ? `POWER-UP UTILISÉ : ${request.turn_input.powerup_used_code}` : ''}

DIRECTIVES SPÉCIFIQUES POUR LA NARRATION :
- Inclus des DIALOGUES explicites avec guillemets français (« ») pour toute parole prononcée par un personnage. N’écris pas “elle raconte” sans donner le contenu.
- Donne des INFORMATIONS ACTIONNABLES (qui/quoi/où/quand/pourquoi). Si un personnage décrit un événement, précise l'heure, le lieu, des détails observables.
- Si un PNJ hésite, montre au moins une phrase qu’il dit et ce qu’on en déduit.

Réponds avec un JSON valide selon le format LLMResponse.`;
  return [storyUser, base].filter(Boolean).join('\n\n');
}

/**
 * Parse and clean LLM response
 * 
 * Strategy:
 * 1. Try to extract JSON from code blocks
 * 2. Remove backticks aggressively
 * 3. Extract first { to last }
 * 4. Parse and validate schema
 */
function parseAndCleanLLMResponse(text) {
  // Try to extract JSON from markdown code blocks
  let jsonText = text.trim();
  
  // Handle code fence formats: ```json ... ``` or ``` ... ```
  const jsonCodeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (jsonCodeBlockMatch) {
    jsonText = jsonCodeBlockMatch[1].trim();
  }

  // Aggressively remove all backticks to clean up malformed responses
  jsonText = jsonText.replace(/`/g, '');

  // Remove any leading/trailing non-JSON content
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
  
  // Validate and normalize schema
  if (typeof parsed.narration !== 'string') {
    throw new Error('llm_invalid_json: Missing or invalid "narration" field');
  }
  
  // Validate turn_summary (new field for v0.5.0)
  if (typeof parsed.turn_summary !== 'string') {
    // Fallback: generate a simple summary from narration
    parsed.turn_summary = parsed.narration.substring(0, 50).trim() + '...';
  }
  
  // Ensure game_state_updates exists with all required sub-objects
  if (!parsed.game_state_updates) {
    parsed.game_state_updates = {};
  }
  
  const updates = parsed.game_state_updates;
  if (!updates.player) updates.player = {};
  if (!updates.world) updates.world = {};
  if (!updates.npcs) updates.npcs = { updates: [], new_npcs: [] };
  if (!updates.story) updates.story = {};
  if (!updates.meta) updates.meta = { powerups_used_this_turn: [] };
  
  // Ensure flags exists with all required fields
  if (!parsed.flags) {
    parsed.flags = {};
  }
  
  const flags = parsed.flags;
  if (typeof flags.is_game_over !== 'boolean') flags.is_game_over = false;
  if (typeof flags.is_climax !== 'boolean') flags.is_climax = false;
  if (flags.ending_type === undefined) flags.ending_type = null;
  if (typeof flags.out_of_game_violation !== 'boolean') flags.out_of_game_violation = false;
  
  // ============================================================================
  // AUTO-FIX COMMON LLM MISTAKES
  // ============================================================================
  
  // Fix invalid importance values: convert French/alternate versions to valid enum
  if (parsed.game_state_updates?.npcs?.new_npcs) {
    parsed.game_state_updates.npcs.new_npcs.forEach(npc => {
      if (npc.importance) {
        const importanceLower = String(npc.importance).toLowerCase().trim();
        if (importanceLower === 'secondaire' || importanceLower === 'secondary' || importanceLower === 'minor') {
          npc.importance = 'side';
        } else if (importanceLower === 'principal' || importanceLower === 'primary' || importanceLower === 'main') {
          npc.importance = 'main';
        } else if (importanceLower === 'arrière-plan' || importanceLower === 'background') {
          npc.importance = 'background';
        }
        // If still invalid, default to 'side'
        if (!['main', 'side', 'background'].includes(npc.importance)) {
          console.warn(`⚠️ Invalid importance "${npc.importance}" for NPC ${npc.name}, defaulting to "side"`);
          npc.importance = 'side';
        }
      }
    });
  }
  
  // Fix perceived_by_npcs: convert objects to strings
  const perceivedByNpcs = parsed.game_state_updates?.player?.reputation_profile_updates?.perceived_by_npcs;
  if (perceivedByNpcs && typeof perceivedByNpcs === 'object') {
    Object.keys(perceivedByNpcs).forEach(npcId => {
      const value = perceivedByNpcs[npcId];
      // If value is an object, extract a string representation
      if (typeof value === 'object' && value !== null) {
        if (value.value && typeof value.value === 'string') {
          perceivedByNpcs[npcId] = value.value;
        } else if (value.perception && typeof value.perception === 'string') {
          perceivedByNpcs[npcId] = value.perception;
        } else {
          perceivedByNpcs[npcId] = JSON.stringify(value);
          console.warn(`⚠️ Converted nested object to string for perceived_by_npcs.${npcId}`);
        }
      } else if (typeof value !== 'string') {
        perceivedByNpcs[npcId] = String(value || '');
      }
    });
  }
  
  // Fix progress_stage: convert French/alternate versions to valid enum
  if (parsed.game_state_updates?.story?.progress_stage) {
    const stageLower = String(parsed.game_state_updates.story.progress_stage).toLowerCase().trim();
    if (stageLower === 'début' || stageLower === 'commencement' || stageLower === 'exposition') {
      parsed.game_state_updates.story.progress_stage = 'beginning';
    } else if (stageLower === 'milieu' || stageLower === 'développement' || stageLower === 'mid') {
      parsed.game_state_updates.story.progress_stage = 'middle';
    } else if (stageLower === 'climax' || stageLower === 'apogée' || stageLower === 'peak') {
      parsed.game_state_updates.story.progress_stage = 'climax';
    } else if (stageLower === 'résolution' || stageLower === 'dénouement' || stageLower === 'conclusion') {
      parsed.game_state_updates.story.progress_stage = 'resolution';
    }
  }
  
  return parsed;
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
      
      // Log de la requête reçue
      console.log('📥 Requête reçue:', JSON.stringify({
        player_input: llmRequest?.turn_input?.player_input,
        turn: llmRequest?.context?.current_turn_index,
        powerup: llmRequest?.turn_input?.powerup_used_code,
      }));
      
      const primaryProvider = env.PRIMARY_PROVIDER || 'mistral';  // Mistral par défaut (tous les modèles réactivés avec fallback)
      let result;
      let usedProvider = null;
      let usedModel = null;

      // Try primary provider
      try {
        if (primaryProvider === 'gemini' && env.GEMINI_API_KEY) {
          result = await tryGeminiWithFallback(llmRequest, env.GEMINI_API_KEY);
        } else if (primaryProvider === 'mistral' && env.MISTRAL_API_KEY) {
          result = await tryMistralWithFallback(llmRequest, env.MISTRAL_API_KEY);
        } else {
          throw new Error('No API key configured for primary provider');
        }
        usedProvider = result.provider;
        usedModel = result.model;
      } catch (primaryError) {
        console.error('Primary provider failed:', primaryError.message);
        
        // Try fallback provider
        try {
          if (primaryProvider === 'gemini' && env.MISTRAL_API_KEY) {
            console.log('Basculement vers Mistral...');
            result = await tryMistralWithFallback(llmRequest, env.MISTRAL_API_KEY);
          } else if (primaryProvider === 'mistral' && env.GEMINI_API_KEY) {
            console.log('Basculement vers Gemini...');
            result = await tryGeminiWithFallback(llmRequest, env.GEMINI_API_KEY);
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

      // Log de la réponse LLM
      console.log('📤 Réponse LLM:', JSON.stringify({
        provider: usedProvider,
        model: usedModel,
        narration_preview: response.narration?.substring(0, 100) + '...',
        turn_summary: response.turn_summary,
        is_game_over: response.flags?.is_game_over,
        out_of_game: response.flags?.out_of_game_violation,
      }));

      // TODO v0.5: supprimer la logique d'extension côté client et ne garder que celle du worker.
      // If the response seems to end with a player action only (dead-end), ask for a short extension
      // NOTE: This mirrors the logic from utils/deadEndDetector.ts
      try {
        const isDeadEnd = (narration, playerInput, npcNames = []) => {
          // Empty or nearly empty narration is not a dead-end
          if (!narration || !narration.trim()) return false;
          
          const normalize = (s) => s.toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
          const narrationNorm = normalize(narration);
          const playerNorm = (playerInput || '').toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();
          
          // Dead-end if narration ends exactly with the player's input
          if (playerNorm && narrationNorm.endsWith(playerNorm)) return true;
          
          // Extract last sentence for analysis
          const sentences = narrationNorm.split(/[\.\?\!]+/).map(s => s.trim()).filter(Boolean);
          const lastSentence = sentences.length > 0 ? sentences[sentences.length - 1] : narrationNorm;

          // Reaction keywords that indicate NPC or world response
          const reactionKeywords = [
            'dit', 'répond', 'réplique', 'réagit', 'soupire', 'regarde', 
            'hausse', 'hoche', 'observe', 'semble', 'lui montre', 'lui tend',
            'arrive', 'apparaît', 'prend', 'déclare', 'offre', 'donne',
            'confesse', 'révèle', 'soupir', 'hume', 'sourit', 'grimace',
            'fronce', 'se tourne', 's\'approche', 's\'éloigne'
          ];
          
          // Not a dead-end if last sentence contains a reaction keyword
          for (const k of reactionKeywords) {
            if (lastSentence.includes(k)) return false;
          }

          // Not a dead-end if last sentence mentions an NPC name
          for (const nm of npcNames) {
            if (nm && lastSentence.includes(nm.toLowerCase())) return false;
          }

          // Likely a dead-end if last sentence starts with player-focused pronouns
          if (lastSentence.startsWith('tu ') || lastSentence.startsWith('vous ') || lastSentence.startsWith('je ')) {
            return true;
          }
          
          // Fallback: if last sentence is short (<30 chars) and no reaction keyword
          if (lastSentence.length < 30) return true;
          
          return false;
        };

        const playerInput = llmRequest?.turn_input?.player_input || '';
        const npcNames = (llmRequest?.state_summary?.npcs_short || []).map(n => n.name?.toLowerCase()).filter(Boolean);

        if (isDeadEnd(response.narration, playerInput, npcNames) && !response.flags?.is_game_over) {
          console.log('⚠️ Dead-end détecté:', JSON.stringify({
            last_sentence: response.narration?.split(/[\.\?\!]+/).filter(Boolean).pop()?.trim(),
            player_input: playerInput
          }));
          
          // Instead of re-running the full LLM request, ask for a SHORT continuation only
          const extensionInstruction = `CONTEXTE: La narration suivante manque de réaction ou d'événement en conséquence:

"${response.narration}"

INSTRUCTION: Ajoute UN SEUL paragraphe de continuation (50-100 mots max) qui montre:
- La réaction d'un PNJ présent (dialogue avec guillemets), OU
- Un événement concret qui se produit en conséquence de l'action du joueur, OU
- Une information nouvelle qui oriente le joueur vers une prochaine action

NE RECOMMENCE PAS la narration depuis le début. Écris UNIQUEMENT la suite directe.`;
          
          const extensionRequest = Object.assign({}, llmRequest, {
            turn_input: { 
              player_input: extensionInstruction, 
              powerup_used_code: null 
            },
          });

          let extensionResponse;
          try {
            // Reuse the same provider/model that worked for the main response
            if (usedProvider === 'gemini' && env.GEMINI_API_KEY) {
              extensionResponse = (await tryGeminiWithFallback(extensionRequest, env.GEMINI_API_KEY)).response;
            } else if (usedProvider === 'mistral' && env.MISTRAL_API_KEY) {
              extensionResponse = (await tryMistralWithFallback(extensionRequest, env.MISTRAL_API_KEY)).response;
            }
          } catch (extErr) {
            console.warn('Extension LLM call failed:', extErr.message || extErr);
          }

          if (extensionResponse && extensionResponse.narration) {
            console.log('✅ Extension appliquée:', JSON.stringify({
              extension_preview: extensionResponse.narration?.substring(0, 100) + '...'
            }));
            
            // Check if extension is a full re-narration (starts similarly to original)
            const originalStart = response.narration.trim().substring(0, 50).toLowerCase();
            const extensionStart = extensionResponse.narration.trim().substring(0, 50).toLowerCase();
            
            // If extension starts like the original, it's a duplicate - replace instead of append
            const isDuplicate = extensionStart.startsWith(originalStart.substring(0, 20)) || 
                                originalStart.startsWith(extensionStart.substring(0, 20));
            
            if (isDuplicate) {
              console.warn('⚠️ Extension detected as duplicate narration - using extension only');
              response.narration = extensionResponse.narration.trim();
            } else {
              // Append extended narration
              response.narration = response.narration.trim() + '\n\n' + extensionResponse.narration.trim();
            }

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

      console.log('✅ Réponse finale envoyée:', JSON.stringify({
        narration_length: response.narration?.length,
        turn_summary: response.turn_summary,
        provider: usedProvider,
        model: usedModel,
      }));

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