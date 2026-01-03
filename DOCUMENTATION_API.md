# Documentation des échanges avec l'IA - StoryLiner

## Mode Debug

Le mode debug est accessible via l'URL `/debug` et affiche en temps réel tous les échanges avec l'IA.

### Accès

1. Lancer l'application en mode développement : `npm run dev`
2. Naviguer vers `http://localhost:5173/debug`
3. Le jeu s'affiche à gauche, la console de debug à droite

### Fonctionnalités

- **Logs en temps réel** : Tous les appels API sont capturés automatiquement
- **Filtrage** : Par type (requête/réponse/erreur) ou catégorie (main-turn/summary/dead-end)
- **Détails complets** : Cliquer sur un log pour voir le JSON complet
- **Copie JSON** : Bouton pour copier facilement le contenu
- **Export** : Export de tous les logs en un fichier JSON
- **Auto-scroll** : Option pour suivre automatiquement les nouveaux logs

### Structure des logs

Chaque log contient :
- **Type** : `request`, `response`, `error`, ou `info`
- **Category** : `main-turn` (appel principal), `summary` (résumé), `dead-end` (détection), `other`
- **Timestamp** : Date et heure précise
- **Duration** : Temps de réponse (pour les responses)
- **Data** : Contenu complet au format JSON

---

## Format des échanges avec l'IA

### 1. Appel Principal (Main Turn)

C'est l'appel principal fait à chaque tour de jeu pour générer la narration et mettre à jour l'état du jeu.

#### Requête envoyée à l'IA

```json
{
  "messages": [
    {
      "role": "system",
      "content": "Tu es un maître de jeu (MJ) d'un RPG textuel narratif..."
    },
    {
      "role": "user", 
      "content": "..."
    }
  ],
  "context": {
    "game_state": {
      "core": {
        "theme": "default",
        "genre": "fantasy",
        "status": "in_progress",
        "turn_index": 1,
        "started_at": "2026-01-03T...",
        "last_updated": "2026-01-03T..."
      },
      "story": {
        "current_location": "Taverne du Dragon Doré",
        "current_situation": "...",
        "narrative_summary": "...",
        "active_plot_threads": ["..."]
      },
      "player": {
        "name": "Héros",
        "inventory": [...],
        "traits": [...],
        "flags": {...},
        "reputation_profile": {...}
      },
      "npcs": [...],
      "world": {
        "time_of_day": "afternoon",
        "weather": "clear",
        "danger_level": 1
      }
    },
    "player_input": "Je m'approche du barman et lui demande s'il a entendu parler de quêtes",
    "powerup_used": null,
    "memory_context": {
      "short_term": [...],
      "mid_term": [...],
      "long_term": [...]
    },
    "world_info": {
      "locations": [...],
      "factions": [...],
      "lore": [...]
    }
  }
}
```

#### Réponse reçue de l'IA

```json
{
  "narration": "Le barman, un homme robuste avec une longue barbe grisonnante, lève les yeux de son verre qu'il était en train d'essuyer. « Des quêtes ? » Il esquisse un sourire en coin. « Ça tombe bien, j'en ai justement une pour toi. Un marchand cherche quelqu'un pour récupérer un colis important dans les bois au nord. C'est dangereux, mais bien payé. » Il pose le verre et se penche vers toi. « Intéressé ? »",
  
  "turn_summary": "Demande au barman pour des quêtes, il propose une mission de récupération",
  
  "flags": {
    "is_climax": false,
    "is_game_over": false,
    "ending_type": null,
    "out_of_game_violation": false,
    "needs_clarification": false
  },
  
  "game_state_updates": {
    "story": {
      "current_location": null,
      "current_situation": "Le héros discute avec le barman qui lui propose une quête de récupération dans les bois",
      "updated_narrative_summary": "Le héros entre dans la Taverne du Dragon Doré et demande au barman s'il a des quêtes disponibles. Le barman lui propose une mission : récupérer un colis pour un marchand dans les bois au nord.",
      "active_plot_threads_add": [
        "Quête de récupération d'un colis dans les bois au nord pour un marchand"
      ],
      "active_plot_threads_remove": [],
      "ending": null
    },
    
    "player": {
      "inventory_add": [],
      "inventory_remove_ids": [],
      "traits_add": [],
      "traits_remove": [],
      "flags_set_true": ["talked_to_barman"],
      "flags_set_false": [],
      "reputation_profile_updates": null
    },
    
    "npcs": {
      "add": [
        {
          "id": "barman_taverne",
          "name": "Gareth le Barman",
          "role": "Barman de la Taverne du Dragon Doré",
          "relationship": "neutral",
          "last_interaction": "Propose une quête de récupération",
          "status": "alive"
        }
      ],
      "remove_ids": [],
      "update": []
    },
    
    "world": {
      "time_of_day": null,
      "weather": null,
      "danger_level": null
    }
  }
}
```

### 2. Appels Secondaires

#### A. Résumé de mémoire (Memory Summarization)

Après un certain nombre de tours (généralement 5), les tours récents sont résumés pour optimiser le contexte envoyé à l'IA.

**Note** : Ce processus se fait côté client et ne nécessite pas d'appel API supplémentaire dans l'implémentation actuelle. Les résumés sont générés à partir des `turn_summary` déjà reçus.

Structure du résumé :
```json
{
  "type": "mid_term",
  "turn_range": {
    "start": 1,
    "end": 5
  },
  "summary": "Le héros explore la taverne, parle au barman, accepte une quête...",
  "created_at": "2026-01-03T..."
}
```

#### B. Détection de Dead-End

La détection de "dead-end" (narration qui se termine sans réaction du monde/PNJ) est maintenant gérée **côté serveur** (dans `worker.js`) et fait partie de l'appel principal.

Le worker détecte automatiquement si une narration est un dead-end et génère une extension si nécessaire, le tout dans un seul appel API.

**Critères de détection** :
- La narration se termine exactement par l'input du joueur
- La dernière phrase commence par un pronom personnel (tu/vous/je)
- Absence de mots-clés de réaction (dit, répond, regarde, etc.)
- Pas de mention de PNJ dans la dernière phrase
- Dernière phrase très courte (<30 caractères)

**Si dead-end détecté**, le worker ajoute à son prompt :
```
ATTENTION: La narration précédente se terminait sur l'action du joueur sans réaction du monde.
Génère maintenant UNE SEULE phrase de réaction/conséquence qui montre comment le monde/les PNJ réagissent.
```

### 3. Contexte Mémoire (Memory Context)

Le contexte mémoire est organisé en trois niveaux :

#### Short-term (Mémoire récente)
Les 5 derniers tours, avec détails complets :
```json
{
  "type": "short_term",
  "turn_range": { "start": 6, "end": 6 },
  "summary": "Parle au barman et accepte la quête",
  "created_at": "2026-01-03T..."
}
```

#### Mid-term (Mémoire intermédiaire)
Résumés de groupes de 5 tours :
```json
{
  "type": "mid_term",
  "turn_range": { "start": 1, "end": 5 },
  "summary": "Exploration initiale de la taverne et discussions avec divers PNJ",
  "created_at": "2026-01-03T..."
}
```

#### Long-term (Mémoire à long terme)
Événements critiques marquants :
```json
{
  "type": "long_term",
  "turn_range": { "start": 15, "end": 15 },
  "summary": "Découverte d'un artefact ancien dans les ruines",
  "created_at": "2026-01-03T...",
  "importance": "critical"
}
```

### 4. World Info (Informations sur le monde)

Contexte supplémentaire fourni par la configuration de l'histoire :

```json
{
  "locations": [
    {
      "name": "Taverne du Dragon Doré",
      "description": "Une taverne chaleureuse au cœur de la ville",
      "type": "tavern"
    }
  ],
  "factions": [
    {
      "name": "La Guilde des Marchands",
      "description": "Organisation puissante contrôlant le commerce",
      "relationship": "neutral"
    }
  ],
  "lore": [
    "Il y a 100 ans, un dragon légendaire protégeait ces terres",
    "Les forêts au nord sont réputées dangereuses"
  ]
}
```

---

## Configuration API

### Variables d'environnement

```env
# Endpoint de l'API (défaut: /api/turn)
VITE_API_ENDPOINT=/api/turn

# Utiliser l'API mock (pour développement)
VITE_USE_MOCK_API=false
```

### Retry Logic

L'API utilise une logique de retry avec backoff exponentiel :
- **Tentatives max** : 3
- **Délais** : 1s, 2s, 4s
- **Timeout** : 90 secondes par appel

### Fallback des modèles (côté serveur)

Le worker essaie plusieurs modèles dans l'ordre :

**Gemini** :
1. gemini-2.5-flash
2. gemini-2.5-flash-lite  
3. gemini-2.5-pro
4. gemini-3-flash-preview
5. gemini-3-pro-preview
6. gemini-2.0-flash
7. gemma-2-9b

**Mistral** :
1. mistral-small-latest
2. devstral-small-2505
3. ministral-3b-latest
4. codestral-latest

---

## Validation des réponses

### Schéma Zod

Toutes les réponses de l'IA sont validées avec Zod pour garantir leur conformité :

```typescript
const LLMResponseSchema = z.object({
  narration: z.string().min(10).max(2000),
  turn_summary: z.string().min(1).max(100),
  flags: z.object({
    is_climax: z.boolean(),
    is_game_over: z.boolean(),
    ending_type: z.string().nullable(),
    out_of_game_violation: z.boolean(),
    needs_clarification: z.boolean()
  }),
  game_state_updates: z.object({...})
});
```

### Détection de contradictions

Le système détecte automatiquement les contradictions :
- Retrait d'objets non possédés
- Ajout de traits déjà présents
- Modifications incohérentes de flags
- Mises à jour d'état impossibles

---

## Utilisation du mode debug pour extraire un exemple

1. Aller sur `/debug`
2. Jouer quelques tours
3. Cliquer sur un log "REQUEST" pour voir la requête complète
4. Cliquer sur "📋 Copy JSON" pour copier
5. Cliquer sur le log "RESPONSE" correspondant
6. Copier également le JSON de réponse
7. Utiliser "Export JSON" pour sauvegarder toute la session

---

## Fichiers clés

- **Services API** : `/src/services/apiService.ts`
- **Mock API** : `/src/services/mockApiService.ts`
- **Debug Logger** : `/src/services/debugLogger.ts`
- **Request Builder** : `/src/utils/llmRequestBuilder.ts`
- **Validation** : `/src/utils/llmValidation.ts`
- **Memory Manager** : `/src/utils/memoryManager.ts`
- **Worker (serveur)** : `/api/worker.js`

---

## Debugging avancé

### Console du navigateur

Activer le mode debug global :
```javascript
window.STORYLINER_DEBUG = true
```

Accéder au collecteur de données :
```javascript
window.STORYLINER_DATA_COLLECTOR.getTurns()
window.STORYLINER_DATA_COLLECTOR.exportAsJSON()
```

### Logs serveur

Sur Cloudflare Workers, consulter les logs via le dashboard pour voir :
- Modèles utilisés
- Tentatives de fallback
- Détection de dead-end
- Erreurs API

---

## Notes de version

**v0.4.1** : Extension de dead-end déplacée côté serveur (worker.js)
**v0.6.1** : Corrections majeures - déduplication NPCs/threads, prompt système simplifié, règles spatiales renforcées
**v0.5.0** : Ajout du mode debug avec console temps réel

