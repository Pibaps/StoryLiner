// Cloudflare Workers / LLM API Function
// This function handles AI requests with fallback support

/**
 * Liste des modèles Gemini disponibles gratuitement (par ordre de préférence)
 * Réduit à 3 modèles stables pour éviter les fallbacks excessifs
 */
const GEMINI_MODELS = [
  'gemini-2.5-flash',          // Meilleur rapport qualité/vitesse
  'gemini-2.5-flash-lite',     // Très rapide, bon pour les requêtes simples
  'gemini-2.5-pro',            // Dernier recours, plus lent mais plus précis
];

/**
 * Liste des modèles Mistral disponibles gratuitement en free tier (par ordre de préférence)
 * Réduit à 2 modèles stables
 */
const MISTRAL_MODELS = [
  'mistral-small-latest',            // Meilleur modèle small (stable)
  'ministral-3b-latest',             // Très rapide, fallback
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
  const currentLocation = request.state_summary?.world_short?.current_location || 'inconnu';
  
  const endGamePressure = turnsRemaining <= 3 
    ? `\n⚠️ Il reste ${turnsRemaining} tour(s). Résous les fils ouverts et conduis vers un ending.`
    : turnsRemaining <= 5
    ? `\n⚠️ Tour ${currentTurn}/${maxTurns}. Oriente l'histoire vers son climax.`
    : '';
  
  // Build list of previous turn summaries to avoid exact duplicates
  const previousSummaries = (request.context.previous_turn_summaries || []).map(s => s.toLowerCase().trim());
  const previousSummariesList = previousSummaries.length > 0 
    ? `\nRésumés précédents (évite doublons) : ${previousSummaries.join(', ')}`
    : '';
  
  // Build list of existing NPCs with IDs (anti-duplication)
  const existingNpcs = (request.state_summary?.npcs_short || [])
    .map(npc => `- ID: ${npc.npc_id} | ${npc.name} | ${npc.location}`)
    .join('\n');
  const npcListSection = existingNpcs
    ? `\n\nPNJs EXISTANTS (NE PAS RECRÉER - utilise npcs.updates si besoin):\n${existingNpcs}`
    : '';
  
  const guardrails = `Tu es un moteur de jeu narratif. Réponds UNIQUEMENT en JSON valide (format LLMResponse).

=== NIVEAU CRITIQUE (NE JAMAIS VIOLER) ===
1. LIEU : Le joueur est a "${currentLocation}". UN TOUR = UN LIEU.
2. Si deplacement demande : termine la narration quand il ARRIVE, pas apres.
3. NE TELEPORTE PAS le joueur ailleurs sans demande explicite.
4. Tour ${currentTurn}/${maxTurns}.${endGamePressure}

=== NIVEAU IMPORTANT ===
- Termine chaque tour par une REACTION PNJ ou un EVENEMENT.
- Si un PNJ est sollicite, il DOIT repondre IMMEDIATEMENT.
- Dialogues avec guillemets francais.
- Donne des INFORMATIONS ACTIONNABLES.

=== ENUMS JSON ===
- importance: "main" | "side" | "background"
- progress_stage: "beginning" | "middle" | "climax" | "resolution"  
- ending_type: "victory" | "failure" | "bittersweet" | "open_ended" | "sacrifice"
- perceived_by_npcs: { "npc_id": "string" }

${request.context.system_policies.deny_out_of_game_requests ? 'Demandes hors-jeu: out_of_game_violation: true' : ''}${previousSummariesList}${npcListSection}`;
  return [storySystem, guardrails].filter(Boolean).join('\n\n');
}

/**
 * Build user prompt
 */
function buildUserPrompt(request) {
  const storyUser = request.prompts?.user_prompt || '';
  const base = `=== ACTION DU JOUEUR (PRIORITE ABSOLUE) ===
"${request.turn_input.player_input}"
=============================================

LIEU ACTUEL : ${request.state_summary?.world_short?.current_location || 'inconnu'}
${request.turn_input.powerup_used_code ? `POWER-UP : ${request.turn_input.powerup_used_code}\n` : ''}
REGLE SPATIALE : Le joueur est au lieu ci-dessus. Ne le deplace pas ailleurs sauf demande explicite.

CONTEXTE :
${request.narrative_summary}

Reponds avec un JSON valide selon le format LLMResponse.`;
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
  
  // Validate turn_summary (new field for v0.6.1)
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

// ============================================================================
// DEDUPLICATION & VALIDATION - Corrige les erreurs communes de l'IA
// ============================================================================

/**
 * Normalise un texte pour comparaison (supprime ponctuation, espaces, etc.)
 */
function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';
  return text.toLowerCase().trim().replace(/[;.,!?\s]+/g, ' ').trim();
}

/**
 * Déduplique les NPCs par ID et par nom
 * Évite les doublons comme "lois_lane" ET "npc_lois_lane"
 */
function deduplicateNpcs(newNpcs, existingNpcs) {
  if (!Array.isArray(newNpcs) || newNpcs.length === 0) return newNpcs;
  
  const existingIds = new Set((existingNpcs || []).map(n => n.npc_id?.replace(/^npc_/, '')));
  const existingNames = new Set((existingNpcs || []).map(n => normalizeText(n.name)));
  const seenIds = new Set();
  const seenNames = new Set();
  const result = [];
  
  for (const npc of newNpcs) {
    // Normaliser l'ID (supprimer le préfixe npc_ s'il existe)
    const cleanId = npc.npc_id?.replace(/^npc_/, '') || npc.npc_id;
    const normName = normalizeText(npc.name);
    
    // Vérifier si c'est un doublon
    if (existingIds.has(cleanId) || seenIds.has(cleanId)) {
      console.warn(`⚠️ NPC duplicate ID removed: ${npc.npc_id}`);
      continue;
    }
    if (existingNames.has(normName) || seenNames.has(normName)) {
      console.warn(`⚠️ NPC duplicate name removed: ${npc.name}`);
      continue;
    }
    
    // Normaliser l'ID sans préfixe
    npc.npc_id = cleanId;
    seenIds.add(cleanId);
    seenNames.add(normName);
    result.push(npc);
  }
  
  return result;
}

/**
 * Déduplique les open_threads en comparant les textes normalisés
 */
function deduplicateThreads(newThreads, existingThreads) {
  if (!Array.isArray(newThreads) || newThreads.length === 0) return newThreads;
  
  const existingNorm = new Set((existingThreads || []).map(normalizeText));
  const seenNorm = new Set();
  const result = [];
  
  for (const thread of newThreads) {
    const norm = normalizeText(thread);
    
    if (existingNorm.has(norm) || seenNorm.has(norm)) {
      console.warn(`⚠️ Thread duplicate removed: ${thread.substring(0, 50)}...`);
      continue;
    }
    
    seenNorm.add(norm);
    result.push(thread);
  }
  
  return result;
}

/**
 * Déduplique les updates de NPCs par ID
 */
function deduplicateNpcUpdates(updates) {
  if (!Array.isArray(updates) || updates.length === 0) return updates;
  
  const seenIds = new Set();
  const result = [];
  
  for (const update of updates) {
    const cleanId = update.npc_id?.replace(/^npc_/, '') || update.npc_id;
    
    if (seenIds.has(cleanId)) {
      console.warn(`⚠️ NPC update duplicate removed: ${update.npc_id}`);
      continue;
    }
    
    update.npc_id = cleanId;
    seenIds.add(cleanId);
    result.push(update);
  }
  
  return result;
}

/**
 * Applique toutes les corrections de dédoublonnage à la réponse
 */
function applyDeduplication(parsed, request) {
  const existingNpcs = request.state_summary?.npcs_short || [];
  const existingThreads = request.state_summary?.story_short?.open_threads || [];
  
  // Dédupliquer les nouveaux NPCs
  if (parsed.game_state_updates?.npcs?.new_npcs) {
    parsed.game_state_updates.npcs.new_npcs = deduplicateNpcs(
      parsed.game_state_updates.npcs.new_npcs,
      existingNpcs
    );
  }
  
  // Dédupliquer les updates de NPCs
  if (parsed.game_state_updates?.npcs?.updates) {
    parsed.game_state_updates.npcs.updates = deduplicateNpcUpdates(
      parsed.game_state_updates.npcs.updates
    );
  }
  
  // Dédupliquer les open_threads
  if (parsed.game_state_updates?.story?.open_threads_add) {
    parsed.game_state_updates.story.open_threads_add = deduplicateThreads(
      parsed.game_state_updates.story.open_threads_add,
      existingThreads
    );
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
      
      // ===== DÉDUPLICATION : Corriger les erreurs communes de l'IA =====
      response = applyDeduplication(response, llmRequest);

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
            'fronce', 'se tourne', 's\'approche', 's\'éloigne',
            'demande', 'questionne', 'interpelle', 'appelle', 'crie', 'murmure'
          ];
          
          // Passive endings that often indicate dead-ends
          const passiveEndings = [
            'émanant', 'plane', 'se charge', 'résonne', 'palpable',
            'visible', 'audible', 'perceptible', 'silencieux', 'immobile'
          ];
          
          // Not a dead-end if last sentence contains a reaction keyword
          for (const k of reactionKeywords) {
            if (lastSentence.includes(k)) return false;
          }

          // Not a dead-end if last sentence mentions an NPC name
          for (const nm of npcNames) {
            if (nm && lastSentence.includes(nm.toLowerCase())) return false;
          }
          
          // Likely a dead-end if ends with passive description
          for (const p of passiveEndings) {
            if (lastSentence.includes(p)) return true;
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