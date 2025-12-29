# 🤖 AI Mechanics - StoryLiner Game Engine

**Documentation complète de la mécanique IA du jeu**

## 📋 Table des Matières

1. [Vue d'ensemble](#vue-densemble)
2. [Architecture générale](#architecture-générale)
3. [Format de requête (LLMRequest)](#format-de-requête-llmrequest)
4. [Format de réponse (LLMResponse)](#format-de-réponse-llmresponse)
5. [Construction des prompts](#construction-des-prompts)
6. [Gestion du contexte](#gestion-du-contexte)
7. [Système de tours](#système-de-tours)
8. [Validation et parsing](#validation-et-parsing)
9. [Système de fallback](#système-de-fallback)
10. [Exemples pratiques](#exemples-pratiques)

---

## Vue d'ensemble

StoryLiner utilise un système IA sophistiqué basé sur des LLMs (Large Language Models) pour générer des narrations interactives et gérer l'état du jeu de manière dynamique.

### Principe de base

```
Input du joueur
    ↓
Construction de la requête LLM (contexte + état + input)
    ↓
Envoi à l'API IA (Gemini / Mistral)
    ↓
Parsing & validation de la réponse JSON
    ↓
Mise à jour de l'état du jeu
    ↓
Affichage de la narration
```

### Providers IA supportés

- **Gemini 2.5 Flash** (Google) - Modèle principal
- **Mistral Small Latest** (Mistral AI) - Fallback automatique

---

## Architecture générale

### Fichiers clés

```
src/
├── types/
│   ├── llm.ts              # Définitions TypeScript complètes
│   └── gameState.ts        # État du jeu
├── utils/
│   ├── llmRequestBuilder.ts   # Construction des requêtes
│   ├── llmValidation.ts       # Validation des réponses
│   └── gameStateUpdater.ts    # Application des updates
├── services/
│   └── apiService.ts          # Appels API
api/
└── worker.js                  # Cloudflare Worker (backend)
```

### Flux de données

```typescript
// 1. Le joueur entre une action
"Je parle à l'inspecteur"

// 2. Construction de la requête LLM
const request = buildLLMRequest(gameState, playerInput);

// 3. Appel API
const { response } = await callLLMAPI(request);

// 4. Mise à jour du game state
const newGameState = applyGameStateUpdates(gameState, response.game_state_updates);

// 5. Affichage
<NarrationDisplay text={response.narration} />
```

---

## Format de requête (LLMRequest)

### Structure complète

```typescript
interface LLMRequest {
  version: number;              // Version du protocole (actuellement 1)
  mode: string;                 // Mode de jeu ("game_turn")
  debug: {
    debug_mode: boolean;        // Active les logs détaillés
  };
  prompts?: {                   // Prompts custom par histoire
    system_prompt: string;
    user_prompt: string;
  };
  context: Context;             // Règles et contraintes du jeu
  state_summary: StateSummary;  // Résumé de l'état actuel
  narrative_summary: string;    // Résumé narratif lisible
  turn_input: {
    player_input: string;       // Action du joueur
    powerup_used_code: string | null;  // Power-up utilisé
  };
}
```

### Context : Les règles du jeu

```typescript
interface Context {
  rules: {
    tone: string;  // Ex: "cinématographique, immersif"
    narration_style: {
      person: '2nd';              // Narration à la 2e personne
      verbosity: 'medium';
      max_paragraphs: 4;
    };
    game_constraints: {
      max_turns_recommended: 10;
      must_converge_to_ending: true;
      must_end_with_reaction: true;
    };
    player_agency: {
      never_override_player_action: true;
      interpret_player_input_generously: true;
    };
    inventory_logic: {
      require_item_to_use_it: true;
      cannot_invent_items_not_in_inventory: true;
    };
    npc_logic: {
      respect_npc_attitude: true;
      use_reputation_profile: true;
      behavior_guided_by_relationships: true;
    };
  };
  theme: string;
  system_policies: {
    deny_out_of_game_requests: true;
    json_output_only: true;
  };
  current_turn_index: number;
  max_turns_recommended: number;
  previous_turn_summaries: string[];  // Pour éviter les doublons
}
```

### StateSummary : État du jeu résumé

```typescript
interface StateSummary {
  player_short: {
    role: string;                    // "Détective privé"
    key_traits: string[];            // ["perspicace", "têtu"]
    current_reputation: string;       // Description textuelle
    inventory_important_items: string[];  // Items marqués "important"
  };
  world_short: {
    current_location: string;         // "Bureau du commissaire"
    notable_locations_visited: string[];
    key_global_flags: string[];       // Flags globaux actifs
  };
  npcs_short: Array<{
    npc_id: string;
    name: string;
    role: string;
    importance: 'main' | 'side' | 'background';
    attitude: string;                 // "coopératif", "méfiant", "hostile"
    relationship_to_player: string;   // "allié", "neutre", "ennemi"
  }>;
  story_short: {
    main_objective: string;
    progress_stage: 'beginning' | 'middle' | 'climax' | 'resolution';
    open_threads: string[];           // Intrigues en cours
    resolved_threads: string[];       // Intrigues résolues
  };
}
```

### Narrative Summary : Format lisible

Exemple généré automatiquement :

```
Vous êtes Détective privé, avec les traits suivants : perspicace, têtu.
Vous possédez : Carnet de notes, Revolver.
Vous êtes actuellement à Bureau du commissaire.
Objectif : Trouver le meurtrier de Marie Laurent. Vous êtes au stade : middle.
Fils ouverts : Interroger les témoins ; Examiner la scène du crime.
```

---

## Format de réponse (LLMResponse)

### Structure complète

```typescript
interface LLMResponse {
  narration: string;                    // Texte narratif affiché au joueur
  turn_summary: string;                 // Résumé court du tour (1-2 mots)
  game_state_updates: GameStateUpdates; // Modifications de l'état
  updated_narrative_summary: string;    // Résumé mis à jour (debug)
  flags: {
    is_game_over: boolean;
    is_climax: boolean;
    ending_type: 'victory' | 'failure' | 'bittersweet' | null;
    out_of_game_violation: boolean;     // Requête hors-jeu détectée
  };
}
```

### GameStateUpdates : Modifications atomiques

```typescript
interface GameStateUpdates {
  player: {
    inventory_add: Array<{
      id: string;           // "item_clue_letter"
      label: string;        // "Lettre mystérieuse"
      tags: string[];       // ["evidence", "paper"]
      important: boolean;   // true si clé pour l'histoire
    }>;
    inventory_remove_ids: string[];
    traits_add: string[];
    traits_remove: string[];
    flags_set_true: string[];
    flags_set_false: string[];
    reputation_profile_updates: {
      style: string | null;  // "respecté et craint"
      perceived_by_npcs: Record<string, string>;
    };
  };
  
  world: {
    location_change_to: string | null;  // "morgue_city"
    locations_visited_set_true: string[];
    global_flags_set_true: string[];
    global_flags_set_false: string[];
  };
  
  npcs: {
    updates: Array<{
      npc_id: string;
      attitude: string | null;          // Nouvelle attitude
      relationship_to_player: string | null;
      alive: boolean | null;
      present_location_id: string | null;
      tags_add: string[];
      tags_remove: string[];
    }>;
    new_npcs: Array<{
      npc_id: string;
      name: string;
      role: string;
      importance: 'main' | 'side' | 'background';
      attitude: string;
      relationship_to_player: string;
      alive: boolean;
      present_location_id: string | null;
      tags: string[];
    }>;
  };
  
  story: {
    main_objective: string | null;
    progress_stage: 'beginning' | 'middle' | 'climax' | 'resolution' | null;
    open_threads_add: string[];
    open_threads_resolve: string[];
    ending: string | null;  // Description textuelle de la fin
  };
  
  meta: {
    powerups_used_this_turn: string[];
  };
}
```

### Exemple concret

```json
{
  "narration": "L'inspecteur Durand vous regarde avec méfiance. « Vous posez beaucoup de questions, détective. » Il sort un dossier de son tiroir. « Marie Laurent a été vue pour la dernière fois à 22h30, près du port. »",
  "turn_summary": "Témoignage Durand",
  "game_state_updates": {
    "player": {
      "inventory_add": [{
        "id": "info_last_seen",
        "label": "Dernière position de Marie (22h30, port)",
        "tags": ["clue", "timeline"],
        "important": true
      }],
      "inventory_remove_ids": [],
      "traits_add": [],
      "traits_remove": [],
      "flags_set_true": ["talked_to_durand"],
      "flags_set_false": [],
      "reputation_profile_updates": {
        "style": null,
        "perceived_by_npcs": {
          "durand": "insistant et perspicace"
        }
      }
    },
    "world": {
      "location_change_to": null,
      "locations_visited_set_true": [],
      "global_flags_set_true": ["durand_revealed_timeline"],
      "global_flags_set_false": []
    },
    "npcs": {
      "updates": [{
        "npc_id": "durand",
        "attitude": "défensif",
        "relationship_to_player": "méfiant",
        "alive": true,
        "present_location_id": "police_station",
        "tags_add": ["revealed_info"],
        "tags_remove": []
      }],
      "new_npcs": []
    },
    "story": {
      "main_objective": null,
      "progress_stage": null,
      "open_threads_add": ["Explorer le port la nuit"],
      "open_threads_resolve": ["Interroger la police"],
      "ending": null
    },
    "meta": {
      "powerups_used_this_turn": []
    }
  },
  "updated_narrative_summary": "Vous avez appris que Marie a été vue au port à 22h30. L'inspecteur Durand est maintenant méfiant.",
  "flags": {
    "is_game_over": false,
    "is_climax": false,
    "ending_type": null,
    "out_of_game_violation": false
  }
}
```

---

## Construction des prompts

### System Prompt (Côté Worker)

Le system prompt définit le rôle de l'IA et les contraintes :

```javascript
function buildSystemPrompt(request) {
  const currentTurn = request.context.current_turn_index;
  const maxTurns = request.context.max_turns_recommended;
  const turnsRemaining = maxTurns - currentTurn;
  
  // Pression de fin de jeu
  const endGamePressure = turnsRemaining <= 3 
    ? `⚠️ Il reste ${turnsRemaining} tour(s). RÉSOUDRE L'HISTOIRE MAINTENANT.`
    : turnsRemaining <= 5
    ? `⚠️ Plus de la moitié écoulée. Orienter vers le climax.`
    : '';
  
  return `Tu es un moteur de jeu narratif interactif. Réponds UNIQUEMENT en JSON.

RÈGLES :
- Ton : ${request.context.rules.tone}
- Narration à la ${request.context.rules.narration_style.person}e personne
- Maximum ${request.context.rules.narration_style.max_paragraphs} paragraphes
- Tour ${currentTurn}/${maxTurns} ${endGamePressure}
- TOUJOURS terminer par une réaction/événement, JAMAIS par une question directe
- Ne jamais outrepasser l'action du joueur
- Respecter l'inventaire et les NPCs existants
- Les attitudes NPC guident leur comportement
- Refuser les demandes hors-jeu avec out_of_game_violation: true
- Éviter les résumés de tour en doublon exact
- DIALOGUES EXPLICITES avec guillemets français (« »)
- Fournir des INFOS ACTIONNABLES (qui/quoi/où/quand)
- Terminer par un élément qui IMPLIQUE une action

FORMAT JSON : { "narration": "...", "turn_summary": "...", ... }`;
}
```

### User Prompt (Côté Worker)

Le user prompt contient le contexte narratif et l'action :

```javascript
function buildUserPrompt(request) {
  return `CONTEXTE DU JEU :
${request.narrative_summary}

ACTION DU JOUEUR :
"${request.turn_input.player_input}"

${request.turn_input.powerup_used_code ? `POWER-UP : ${request.turn_input.powerup_used_code}` : ''}

DIRECTIVES NARRATION :
- Dialogues explicites avec guillemets français
- Infos actionnables (qui/quoi/où/quand/pourquoi)
- Si un PNJ parle, montrer au moins une phrase

Réponds en JSON valide (format LLMResponse).`;
}
```

---

## Gestion du contexte

### BuildStateSummary : Extraction intelligente

```typescript
function buildStateSummary(gameState: GameState): StateSummary {
  // Filtrer uniquement les items importants
  const importantItems = gameState.player.inventory
    .filter(item => item.important)
    .map(item => item.label);
  
  // Filtrer uniquement les lieux visités importants
  const notableLocations = Object.entries(gameState.world.locations)
    .filter(([_, loc]) => loc.visited && loc.importance !== 'low')
    .map(([_, loc]) => loc.label);
  
  // Filtrer NPCs main et side uniquement
  const importantNPCs = Object.entries(gameState.npcs)
    .filter(([_, npc]) => npc.importance === 'main' || npc.importance === 'side')
    .map(([id, npc]) => ({
      npc_id: id,
      name: npc.name,
      role: npc.role,
      importance: npc.importance,
      attitude: npc.attitude,
      relationship_to_player: npc.relationship_to_player,
    }));
  
  return { player_short, world_short, npcs_short: importantNPCs, story_short };
}
```

### Éviter les doublons de résumés

```javascript
// Dans le Worker
const previousSummaries = (request.context.previous_turn_summaries || [])
  .map(s => s.toLowerCase().trim());

const previousSummariesList = previousSummaries.length > 0 
  ? `\nRésumés précédents (ÉVITE doublons) : ${previousSummaries.join(', ')}`
  : '';
```

---

## Système de tours

### Structure d'un tour

```typescript
interface Turn {
  id: string;                    // UUID unique
  index: number;                 // Numéro séquentiel
  timestamp: string;             // ISO 8601
  turn_type: 'player' | 'system' | 'ending';
  player_input: string | null;
  powerup_used: PowerupType | null;
  ai_output: {
    narration: string;
    turn_summary: string;        // "Interrogatoire", "Découverte"
    flags: {
      is_climax: boolean;
      is_ending: boolean;
      ending_type: EndingType | null;
    };
  };
  game_state_after: GameState;   // État complet après ce tour
}
```

### Progression narrative

```typescript
type ProgressStage = 'beginning' | 'middle' | 'climax' | 'resolution';

// Détection automatique du climax
if (turnsRemaining <= 2 && !response.flags.is_climax) {
  // Forcer le climax si l'IA ne l'a pas détecté
  response.flags.is_climax = true;
}
```

---

## Validation et parsing

### Nettoyage de la réponse

```javascript
function parseAndCleanLLMResponse(text) {
  // 1. Extraire JSON des code blocks (```json ... ```)
  let jsonText = text.trim();
  const match = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (match) jsonText = match[1].trim();
  
  // 2. Supprimer tous les backticks
  jsonText = jsonText.replace(/`/g, '');
  
  // 3. Extraire le premier { au dernier }
  const firstBrace = jsonText.indexOf('{');
  const lastBrace = jsonText.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('llm_invalid_json: No JSON object found');
  }
  jsonText = jsonText.substring(firstBrace, lastBrace + 1);
  
  // 4. Parser
  let parsed = JSON.parse(jsonText);
  
  // 5. Normaliser les champs manquants
  if (!parsed.game_state_updates) parsed.game_state_updates = {};
  if (!parsed.flags) parsed.flags = {};
  // ...
  
  return parsed;
}
```

### Validation TypeScript (Zod)

```typescript
import { z } from 'zod';

const LLMResponseSchema = z.object({
  narration: z.string(),
  turn_summary: z.string(),
  game_state_updates: z.object({
    player: z.object({ /* ... */ }),
    world: z.object({ /* ... */ }),
    npcs: z.object({ /* ... */ }),
    story: z.object({ /* ... */ }),
    meta: z.object({ /* ... */ }),
  }),
  updated_narrative_summary: z.string(),
  flags: z.object({
    is_game_over: z.boolean(),
    is_climax: z.boolean(),
    ending_type: z.enum(['victory', 'failure', 'bittersweet', 'open_ended', 'sacrifice']).nullable(),
    out_of_game_violation: z.boolean(),
  }),
});

export function parseLLMResponse(raw: unknown): LLMResponse {
  return LLMResponseSchema.parse(raw);
}
```

---

## Système de fallback

### Hiérarchie des providers

```javascript
const GEMINI_MODELS = ['gemini-2.5-flash'];
const MISTRAL_MODELS = ['mistral-small-latest'];

// Configuration
const primaryProvider = env.PRIMARY_PROVIDER || 'mistral';

// 1. Essayer le provider principal
try {
  if (primaryProvider === 'gemini') {
    result = await callGemini(request, env.GEMINI_API_KEY);
  } else {
    result = await callMistral(request, env.MISTRAL_API_KEY);
  }
} catch (primaryError) {
  console.error('Primary failed:', primaryError);
  
  // 2. Fallback vers l'autre provider
  if (primaryProvider === 'gemini') {
    result = await callMistral(request, env.MISTRAL_API_KEY);
  } else {
    result = await callGemini(request, env.GEMINI_API_KEY);
  }
}
```

### Gestion des erreurs

```typescript
try {
  const { response } = await callLLMAPI(request);
  // Succès
} catch (error) {
  if (error.message.includes('llm_invalid_json')) {
    // Erreur de parsing JSON
    console.error('Invalid JSON from LLM:', error);
  } else if (error.message.includes('API error: 404')) {
    // Endpoint non trouvé
    console.error('API endpoint not found');
  } else if (error.message.includes('API error: 500')) {
    // Erreur serveur
    console.error('LLM provider error');
  }
  throw error;
}
```

---

## Exemples pratiques

### Exemple 1 : Action simple

**Input joueur :** `"Je fouille le bureau"`

**Requête LLM (extraits) :**
```json
{
  "context": {
    "current_turn_index": 3,
    "max_turns_recommended": 10
  },
  "narrative_summary": "Vous êtes détective privé à Bureau du commissaire. Objectif : Trouver le meurtrier.",
  "turn_input": {
    "player_input": "Je fouille le bureau",
    "powerup_used_code": null
  }
}
```

**Réponse LLM :**
```json
{
  "narration": "Vous ouvrez discrètement les tiroirs du bureau de l'inspecteur. Au fond, sous une pile de dossiers, vous trouvez un agenda. Une date y est entourée en rouge : 15 mars, avec un nom : « Victor Moreau ».",
  "turn_summary": "Fouille bureau",
  "game_state_updates": {
    "player": {
      "inventory_add": [{
        "id": "agenda_durand",
        "label": "Agenda de Durand (15 mars : Victor Moreau)",
        "tags": ["evidence", "paper"],
        "important": true
      }],
      "flags_set_true": ["searched_durand_desk"]
    },
    "story": {
      "open_threads_add": ["Identifier Victor Moreau"]
    }
  },
  "flags": {
    "is_game_over": false,
    "is_climax": false
  }
}
```

### Exemple 2 : Dialogue avec NPC

**Input joueur :** `"Je demande à Marie ce qu'elle sait sur Victor"`

**Requête LLM (extraits) :**
```json
{
  "state_summary": {
    "npcs_short": [{
      "npc_id": "marie",
      "name": "Marie Laurent",
      "attitude": "coopérative",
      "relationship_to_player": "alliée"
    }]
  },
  "turn_input": {
    "player_input": "Je demande à Marie ce qu'elle sait sur Victor"
  }
}
```

**Réponse LLM :**
```json
{
  "narration": "Marie hésite un instant, puis baisse la voix. « Victor ? C'était mon ancien associé. Nous avons rompu notre collaboration il y a six mois, après... après une dispute sur de l'argent. » Elle serre les poings. « Il m'a menacée. »",
  "turn_summary": "Confession Marie",
  "game_state_updates": {
    "npcs": {
      "updates": [{
        "npc_id": "marie",
        "tags_add": ["revealed_victor_connection"]
      }]
    },
    "story": {
      "open_threads_resolve": ["Identifier Victor Moreau"],
      "open_threads_add": ["Enquêter sur Victor Moreau", "Vérifier les menaces"]
    }
  }
}
```

### Exemple 3 : Fin de jeu

**Input joueur :** `"J'accuse l'inspecteur Durand du meurtre"`

**Contexte :** Tour 9/10, tous les indices rassemblés

**Réponse LLM :**
```json
{
  "narration": "Vous posez l'agenda sur la table. « Vous étiez là-bas le 15 mars. Vous avez tué Marie Laurent. » Le visage de Durand se décompose. Après un long silence, il hoche la tête. « Comment... comment avez-vous su ? » La vérité éclate enfin.",
  "turn_summary": "Accusation finale",
  "game_state_updates": {
    "story": {
      "progress_stage": "resolution",
      "open_threads_resolve": ["Trouver le meurtrier"],
      "ending": "Vous avez résolu l'affaire. L'inspecteur Durand est arrêté. La justice est faite, mais au prix de la confiance envers la police."
    }
  },
  "flags": {
    "is_game_over": true,
    "is_climax": false,
    "ending_type": "bittersweet",
    "out_of_game_violation": false
  }
}
```

---

## Optimisations et best practices

### 1. Réduction de tokens

- Envoyer uniquement les **items importants** de l'inventaire
- Filtrer les **NPCs background** du state_summary
- Limiter à **4 paragraphes** max pour la narration

### 2. Cohérence narrative

- Utiliser `previous_turn_summaries` pour éviter les répétitions
- Valider que les `location_change_to` existent dans les locations connues
- Empêcher les doublons d'items dans l'inventaire

### 3. Pression narrative

- Augmenter la pression après **50% des tours** (orienter vers climax)
- Forcer la résolution si **≤ 3 tours restants**
- Détecter les dead-ends et proposer des indices

### 4. Debug mode

```javascript
// Dans la console navigateur
window.STORYLINER_DEBUG = true;

// Active les logs :
// - [API] Requête complète envoyée
// - [API] Réponse brute reçue
// - [API] Réponse validée
// - [STATE] Mises à jour appliquées
```

---

## Diagramme de séquence complet

```
Joueur                  Frontend              Backend (Worker)         LLM API
  |                        |                        |                      |
  |--"Je parle à Durand"-->|                        |                      |
  |                        |                        |                      |
  |                        |--buildLLMRequest()---->|                      |
  |                        |                        |                      |
  |                        |--POST /api/turn------->|                      |
  |                        |                        |                      |
  |                        |                        |--buildSystemPrompt()->|
  |                        |                        |--buildUserPrompt()-->|
  |                        |                        |                      |
  |                        |                        |--POST Gemini API---->|
  |                        |                        |                      |
  |                        |                        |<--JSON response------|
  |                        |                        |                      |
  |                        |                        |--parseJSON()-------->|
  |                        |                        |--validateSchema()--->|
  |                        |                        |                      |
  |                        |<--LLMResponse----------|                      |
  |                        |                        |                      |
  |                        |--applyGameStateUpdates()|                     |
  |                        |--updateTimeline()----->|                      |
  |                        |--saveToLocalStorage()->|                      |
  |                        |                        |                      |
  |<--Narration affichée---|                        |                      |
```

---

## Conclusion

Ce système IA offre :

✅ **Narration dynamique** adaptée au contexte  
✅ **État de jeu cohérent** avec validation stricte  
✅ **Fallback automatique** entre providers  
✅ **Évolution narrative** avec pression temporelle  
✅ **Dialogues riches** avec infos actionnables  
✅ **Debug complet** pour le développement  

Pour plus de détails techniques, consulter les fichiers source :
- [src/types/llm.ts](src/types/llm.ts)
- [src/utils/llmRequestBuilder.ts](src/utils/llmRequestBuilder.ts)
- [api/worker.js](api/worker.js)

---

**Version** : 0.5.31  
**Dernière mise à jour** : Décembre 2024
