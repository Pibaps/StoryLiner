// Cloudflare Workers / Netlify / Vercel Function for LLM API
// This function handles AI requests with fallback support

interface Env {
  GEMINI_API_KEY?: string;
  MISTRAL_API_KEY?: string;
  PRIMARY_PROVIDER?: string;
  GEMINI_MODEL?: string;
  MISTRAL_MODEL?: string;
}

interface LLMRequest {
  version: number;
  mode: string;
  debug: { debug_mode: boolean };
  context: any;
  state_summary: any;
  narrative_summary: string;
  turn_input: {
    player_input: string;
    powerup_used_code: string | null;
  };
}

interface LLMResponse {
  narration: string;
  game_state_updates: any;
  updated_narrative_summary: string;
  flags: {
    is_game_over: boolean;
    is_climax: boolean;
    ending_type: string | null;
    out_of_game_violation: boolean;
  };
}

/**
 * Call Gemini API
 */
async function callGemini(request: LLMRequest, apiKey: string): Promise<LLMResponse> {
  const systemPrompt = buildSystemPrompt(request);
  const userPrompt = buildUserPrompt(request);

  const model = 'gemini-2.5-flash';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`,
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
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Gemini API error (${model}): ${response.status} - ${errorBody}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!text) {
    throw new Error('No response from Gemini');
  }

  return parseAndCleanLLMResponse(text);
}

/**
 * Call Mistral API
 */
async function callMistral(request: LLMRequest, apiKey: string): Promise<LLMResponse> {
  const systemPrompt = buildSystemPrompt(request);
  const userPrompt = buildUserPrompt(request);

  const model = 'mistral-small-latest';

  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Mistral API error (${model}): ${response.status} - ${errorBody}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  
  if (!text) {
    throw new Error('No response from Mistral');
  }

  return parseAndCleanLLMResponse(text);
}

/**
 * Build system prompt
 */
function buildSystemPrompt(request: LLMRequest): string {
  return `Tu es un moteur de jeu narratif interactif. Tu dois répondre UNIQUEMENT avec un objet JSON valide au format LLMResponse.

RÈGLES IMPORTANTES :
- Ton ton doit être ${request.context.rules.tone}
- Narration à la ${request.context.rules.narration_style.person}e personne
- Maximum ${request.context.rules.narration_style.max_paragraphs} paragraphes
- Le jeu doit converger vers une fin en ~${request.context.rules.game_constraints.max_turns_recommended} tours
- À LA FIN DE CHAQUE TOUR, INCLUE AU MOINS UNE RÉACTION D'UN PNJ, UN ÉVÉNEMENT OU UNE CONSÉQUENCE QUI POUSSE LE JOUEUR À AGIR ; NE JAMAIS TERMINER UNIQUEMENT PAR UNE ACTION DU JOUEUR NI UTILISER LA PHRASE DIRECTE « QUE FAITES-VOUS ? »
- Ne jamais outrepasser l'action du joueur
- Respecter l'inventaire et les NPCs existants
- ${request.context.system_policies.deny_out_of_game_requests ? 'Refuser les demandes hors-jeu avec out_of_game_violation: true' : ''}

FORMAT DE RÉPONSE JSON (exemple complet) :
{
  "narration": "texte narratif immersif",
  "game_state_updates": {
    "player": { 
      "inventory_add": [{ "id": "item_key", "label": "Clé mystérieuse", "tags": ["key"], "important": true }], 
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
        { "npc_id": "inspecteur_durand", "attitude": "coopératif", "relationship_to_player": "allié", "alive": true, "present_location_id": "bureau", "tags_add": [], "tags_remove": [] }
      ], 
      "new_npcs": [
        { "npc_id": "suspect_x", "name": "Suspect X", "role": "Suspect principal", "importance": "main", "attitude": "défensif", "relationship_to_player": "méfiant", "alive": true, "present_location_id": null, "tags": [] }
      ] 
    },
    "story": { 
      "main_objective": null, 
      "progress_stage": "middle", 
      "open_threads_add": ["Trouver le coupable"], 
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
}`;
}

/**
 * Build user prompt
 */
function buildUserPrompt(request: LLMRequest): string {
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
function parseAndCleanLLMResponse(text: string): LLMResponse {
  // 1) Extract JSON from code blocks when present
  let jsonText = text.trim();
  const jsonCodeBlockMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (jsonCodeBlockMatch) {
    jsonText = jsonCodeBlockMatch[1].trim();
  }

  // 2) Remove backticks (some models wrap fragments)
  jsonText = jsonText.replace(/`/g, '');

  // 3) Keep only the first {...} block
  const firstBrace = jsonText.indexOf('{');
  const lastBrace = jsonText.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('llm_invalid_json: No JSON object found in response');
  }
  jsonText = jsonText.substring(firstBrace, lastBrace + 1);

  let parsed: any;
  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    throw new Error(`llm_invalid_json: ${String(error)}`);
  }

  // 4) Minimal validation + normalization (avoid runtime crashes client-side)
  if (typeof parsed.narration !== 'string') {
    throw new Error('llm_invalid_json: Missing or invalid "narration" field');
  }

  if (!parsed.game_state_updates) parsed.game_state_updates = {};
  const updates = parsed.game_state_updates;
  if (!updates.player) updates.player = {};
  if (!updates.world) updates.world = {};
  if (!updates.npcs) updates.npcs = { updates: [], new_npcs: [] };
  if (!updates.story) updates.story = {};
  if (!updates.meta) updates.meta = { powerups_used_this_turn: [] };

  if (typeof parsed.updated_narrative_summary !== 'string') {
    parsed.updated_narrative_summary = '';
  }

  if (!parsed.flags) parsed.flags = {};
  const flags = parsed.flags;
  if (typeof flags.is_game_over !== 'boolean') flags.is_game_over = false;
  if (typeof flags.is_climax !== 'boolean') flags.is_climax = false;
  if (flags.ending_type === undefined) flags.ending_type = null;
  if (typeof flags.out_of_game_violation !== 'boolean') flags.out_of_game_violation = false;

  return parsed as LLMResponse;
}

/**
 * Main handler (Cloudflare Workers format)
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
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
      const llmRequest: LLMRequest = await request.json();
      
      const primaryProvider = env.PRIMARY_PROVIDER || 'mistral';
      let response: LLMResponse;

      // Try primary provider
      try {
        if (primaryProvider === 'gemini' && env.GEMINI_API_KEY) {
          response = await callGemini(llmRequest, env.GEMINI_API_KEY);
        } else if (primaryProvider === 'mistral' && env.MISTRAL_API_KEY) {
          response = await callMistral(llmRequest, env.MISTRAL_API_KEY);
        } else {
          throw new Error('No API key configured for primary provider');
        }
      } catch (primaryError) {
        console.error('Primary provider failed:', primaryError);
        
        // Try fallback provider
        if (primaryProvider === 'gemini' && env.MISTRAL_API_KEY) {
          response = await callMistral(llmRequest, env.MISTRAL_API_KEY);
        } else if (primaryProvider === 'mistral' && env.GEMINI_API_KEY) {
          response = await callGemini(llmRequest, env.GEMINI_API_KEY);
        } else {
          throw primaryError;
        }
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
        JSON.stringify({ error: 'llm_invalid_json', message: String(error) }),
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
