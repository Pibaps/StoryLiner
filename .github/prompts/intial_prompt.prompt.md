```markdown
# AI Story Game POC – Spec v0.3

Ce fichier décrit une version alpha (POC) de ton jeu narratif IA, suffisamment précise pour être utilisée par Copilot/VS Code comme base de génération de code front + backend minimal.  
Le POC utilise une petite storyline générique, jouable en ~10 tours, avec l’architecture JSON pensée pour la version finale.

---

## 1. Objectifs du POC

- Jeu narratif web, single‑player, 100 % client + une petite fonction serverless pour l’IA.  
- Une run courte (~10 tours) avec une histoire “bateau” (enquête légère dans une ville, sans thème spécifique rigide).  
- Structure technique déjà proche de la version finale :  
  - JSON riche côté sauvegarde (timeline, GameState complet).  
  - JSON minimal et contrôlé côté IA (résumé + diffs).  
- Visuel déjà proche du but final :  
  - Design épuré, moderne, sombre par défaut.  
  - Texte IA qui s’affiche progressivement.  
  - Timeline en cartes (“diapositives”) cliquables en bas.  
- IA interchangeable (au moins 2 fournisseurs gratuits avec fallback).

Storyline de test (POC) :

> Le joueur est un personnage anonyme dans une grande ville.  
> Objectif de test : découvrir **qui est derrière un “incident mystérieux”** (vol, disparition, sabotage) en interagissant avec quelques lieux et NPCs.  
> Au bout de ~10 tours, l’IA doit forcer un **ending** (révélation ou échec).

---

## 2. Modèles de données JSON (stockage)

### 2.1. `GameState` (source de vérité)

```
{
  "core": {
    "run_id": "string",
    "turn_index": 0,
    "theme": "generic_test",
    "difficulty": "easy",
    "status": "in_progress"
  },
  "player": {
    "name": "string",
    "role": "string",
    "traits": ["string"],
    "reputation_profile": {
      "style": "string",
      "perceived_by_npcs": {
        "npc_id": "string"
      }
    },
    "inventory": [
      {
        "id": "string",
        "label": "string",
        "tags": ["string"],
        "obtained_at_turn": 0,
        "important": false
      }
    ],
    "flags": {
      "string_flag": true
    }
  },
  "world": {
    "current_location_id": "string",
    "locations": {
      "location_id": {
        "label": "string",
        "tags": ["string"],
        "visited": false,
        "importance": "low | medium | high",
        "danger_level": "low | medium | high",
        "type": "outdoor | indoor | institution | other"
      }
    },
    "global_flags": {
      "string_flag": true
    }
  },
  "npcs": {
    "npc_id": {
      "name": "string",
      "role": "string",
      "importance": "main | side | background",
      "attitude": "string",
      "relationship_to_player": "string",
      "knows_about_player_traits": ["string"],
      "secrets_known_by_player": ["string"],
      "alive": true,
      "present_location_id": "string",
      "tags": ["string"]
    }
  },
  "story": {
    "main_objective": "string",
    "progress_stage": "beginning | middle | climax | resolution",
    "open_threads": ["string"],
    "resolved_threads": ["string"],
    "ending": null
  },
  "meta": {
    "powerups_available": {
      "hint": 1,
      "rewind": 1,
      "boost_scene": 1
    },
    "powerups_used": [
      {
        "type": "hint | rewind | boost_scene | other",
        "turn_index": 0
      }
    ],
    "estimated_remaining_length": "short | medium | long",
    "debug_mode": false
  }
}
```

Utilisation :

- Initialisé au lancement d’une nouvelle run (POC : objectif générique “comprendre l’incident mystérieux”).  
- Mis à jour à chaque tour par application des diffs reçus dans `LLMResponse.game_state_updates`.  
- Sert de base déterministe pour construire `state_summary` et `narrative_summary` (ce qui aide à créer un état compact fiable pour un LLM agent.[web:103][web:133])

---

### 2.2. `Turn` (une diapositive de timeline)

```
{
  "id": "string",
  "index": 0,
  "timestamp": "2025-12-10T16:00:00Z",
  "turn_type": "player | system | ending",
  "player_input": "string or null",
  "powerup_used": "hint | rewind | boost_scene | other | null",
  "ai_output": {
    "narration": "string",
    "flags": {
      "is_climax": false,
      "is_ending": false,
      "ending_type": "victory | failure | bittersweet | open_ended | sacrifice | null"
    }
  },
  "game_state_after": { }
}
```

Utilisation :

- Ajouté à `timeline` après chaque réponse IA valide.  
- Pour un message “hors-jeu” (out_of_game_violation), **aucun `Turn` supplémentaire n’est créé** : un message d’UI s’affiche, et le joueur peut resoumettre un input “propre”.

---

### 2.3. `SaveFile` (autosave + export)

```
{
  "metadata": {
    "save_version": 1,
    "created_at": "2025-12-10T16:00:00Z",
    "last_played_at": "2025-12-10T16:05:00Z",
    "seed": 123456,
    "engine_version": "0.3.0"
  },
  "game_state_current": { },
  "timeline": [
    { }
  ],
  "ui_state": {
    "theme": "dark",
    "scroll_position": 0
  },
  "debug": {
    "enabled": false,
    "last_llm_request": null,
    "last_llm_raw_response": null,
    "last_llm_clean_response": null,
    "error_logs": []
  }
}
```

Utilisation :

- Stocké et mis à jour dans `localStorage` (clé unique du type `storygame_autosave`).[web:98][web:122][web:129]  
- Exporté tel quel en `.json` via un bouton.  
- Importé pour recharger une partie (remplace l’état courant).

---

## 3. JSON côté IA (résumé + diffs)

### 3.1. `LLMRequest`

```
{
  "version": 1,
  "mode": "game_turn",
  "debug": {
    "debug_mode": false
  },
  "context": {
    "rules": {
      "tone": "cinematographique, immersif, pas de méta.",
      "narration_style": {
        "person": "2nd",
        "verbosity": "medium",
        "max_paragraphs": 4
      },
      "game_constraints": {
        "max_turns_recommended": 10,
        "must_converge_to_ending": true,
        "allowed_objective_change": true
      },
      "player_agency": {
        "never_override_player_action": true,
        "interpret_player_input_generously": true
      },
      "inventory_logic": {
        "require_item_to_use_it": true,
        "cannot_invent_items_not_in_inventory": true
      },
      "npc_logic": {
        "respect_npc_attitude": true,
        "use_reputation_profile": true,
        "no_random_personality_resets": true
      }
    },
    "theme": "generic_test",
    "system_policies": {
      "stay_in_character": true,
      "allowed_topics": "uniquement l'histoire et les actions du joueur.",
      "deny_out_of_game_requests": true,
      "out_of_game_response_template": "Tu es un jeu narratif. Refuse gentiment les demandes hors histoire et invite le joueur à continuer la fiction.",
      "json_output_only": true,
      "json_schema_hint": "Réponds uniquement avec un objet JSON valide au format LLMResponse."
    },
    "allow_objective_change": true
  },
  "state_summary": {
    "player_short": {
      "role": "string",
      "key_traits": ["string"],
      "current_reputation": "string",
      "inventory_important_items": ["string"]
    },
    "world_short": {
      "current_location": "string",
      "notable_locations_visited": ["string"],
      "key_global_flags": ["string"]
    },
    "npcs_short": [
      {
        "npc_id": "string",
        "name": "string",
        "role": "string",
        "importance": "main | side | background",
        "attitude": "string",
        "relationship_to_player": "string"
      }
    ],
    "story_short": {
      "main_objective": "string",
      "progress_stage": "beginning | middle | climax | resolution",
      "open_threads": ["string"],
      "resolved_threads": ["string"]
    }
  },
  "narrative_summary": "string",
  "turn_input": {
    "player_input": "string",
    "powerup_used_code": "hint | rewind | boost_scene | null"
  }
}
```

Utilisation :

- Construit côté front à partir de `game_state_current` (résumé déterministe : pas d’IA pour cette étape dans le POC).  
- Envoyé à ta fonction serverless (qui ajoute la clé API d’un modèle, appelle l’IA et renvoie un `LLMResponse` propre).

---

### 3.2. `LLMResponse`

```
{
  "narration": "string",
  "game_state_updates": {
    "player": {
      "inventory_add": [
        {
          "id": "string",
          "label": "string",
          "tags": ["string"],
          "important": false
        }
      ],
      "inventory_remove_ids": ["string"],
      "traits_add": ["string"],
      "traits_remove": ["string"],
      "flags_set_true": ["string_flag"],
      "flags_set_false": ["string_flag"],
      "reputation_profile_updates": {
        "style": null,
        "perceived_by_npcs": {
          "npc_id": "string"
        }
      }
    },
    "world": {
      "location_change_to": "string_or_null",
      "locations_visited_set_true": ["location_id"],
      "global_flags_set_true": ["string_flag"],
      "global_flags_set_false": ["string_flag"]
    },
    "npcs": {
      "updates": [
        {
          "npc_id": "string",
          "attitude": "string_or_null",
          "relationship_to_player": "string_or_null",
          "alive": null,
          "present_location_id": "string_or_null",
          "tags_add": ["string"],
          "tags_remove": ["string"]
        }
      ],
      "new_npcs": [
        {
          "npc_id": "string",
          "name": "string",
          "role": "string",
          "importance": "main | side | background",
          "attitude": "string",
          "relationship_to_player": "string",
          "alive": true,
          "present_location_id": "string_or_null",
          "tags": ["string"]
        }
      ]
    },
    "story": {
      "main_objective": "string_or_null",
      "progress_stage": "beginning | middle | climax | resolution | null",
      "open_threads_add": ["string"],
      "open_threads_resolve": ["string"],
      "ending": "string_or_null"
    },
    "meta": {
      "powerups_used_this_turn": ["hint | rewind | boost_scene | other"]
    }
  },
  "updated_narrative_summary": "string",
  "flags": {
    "is_game_over": false,
    "is_climax": false,
    "ending_type": "victory | failure | bittersweet | open_ended | sacrifice | null",
    "out_of_game_violation": false
  }
}
```

Utilisation :

- Si `flags.out_of_game_violation = true` :  
  - tu **ignores** `narration` et `game_state_updates`,  
  - tu n’ajoutes pas de `Turn`,  
  - tu affiches un message UI générique :  
    - ex : “Ce jeu est centré sur l’histoire. Merci de continuer dans le cadre de la fiction.”  
  - le joueur peut ressaisir une action.  
- Sinon :  
  - tu appliques `game_state_updates` à `game_state_current`,  
  - tu crées un nouveau `Turn` avec `game_state_after`,  
  - si `flags.is_game_over = true` ou `game_state_updates.story.ending` non nul, tu passes `core.status = "finished"`.

---

## 4. Cycle complet d’un tour (POC)

Résumé étape par étape :

1. **Input joueur**  
   - Le joueur saisit un texte libre (pas de boutons de choix, uniquement des power‑ups).  
   - Optionnel : il clique sur un power‑up (hint, rewind, boost_scene).

2. **Construction de `LLMRequest`**  
   - Tu dérives `state_summary` de `game_state_current`.  
   - Tu génères `narrative_summary` via une fonction qui formate `state_summary` en 3–4 phrases.  
   - Tu ajoutes `turn_input.player_input` + `powerup_used_code`.

3. **Appel IA via serverless**  
   - Le front appelle `/api/turn` avec `LLMRequest`.  
   - La fonction choisit un modèle (Gemini, Mistral, etc.), ajoute la clé API, envoie la requête.  
   - Elle valide / répare le JSON, puis renvoie un `LLMResponse` propre.

4. **Application locale**  
   - Si erreur JSON → tour annulé, message d’erreur, pas de `Turn` ajouté.  
   - Si `out_of_game_violation` → message hors‑jeu, pas de `Turn` ajouté.  
   - Sinon :  
     - tu appliques `game_state_updates` à `game_state_current`,  
     - tu crées un `Turn`, l’ajoutes à `timeline`,  
     - tu mets à jour `SaveFile` dans `localStorage`.

5. **Affichage**  
   - La narration IA s’affiche en “typewriter effect” dans la zone principale.  
   - Une nouvelle carte de timeline apparaît en bas (avec numéro de tour, type, icône power‑up si utilisé).  
   - Si la partie est finie, tu bascules vers un écran de fin (type d’ending, récap des tours).

---

## 5. UI/UX pour l’alpha POC

Layout minimal :

- **Zone centrale**  
  - Bloc principal avec la narration du tour courant.  
  - Style : thème sombre, police lisible, texte affiché progressivement avec option “skip animation”.  
- **Zone d’input**  
  - Champ texte large en bas, bouton “Envoyer”.  
  - À côté : 3 boutons de power‑ups (hint, rewind, boost_scene) avec un compteur (0/1).  
- **Timeline**  
  - Bandeau en bas avec des cartes horizontales (Turn 1, Turn 2, …) montrant seulement :  
    - numéro de tour, type (`player/system/ending` via couleur/icône),  
    - un extrait court de la narration (ex. 1re phrase tronquée).  
  - Clic = survol/preview (lecture seule).

Animations :

- Hover léger sur les cartes, transitions fluides de scroll, pas de parallax ou effets lourds (pour rester simple dans le POC).

---

## 6. IA : plusieurs APIs gratuites et intégration

### 6.1. Fournisseurs possibles (2025)

- **Google Gemini via Google AI Studio**  
  - Offre des quotas gratuits pour les développeurs sur certaines variantes de modèles, utilisables via l’API “Gemini” avec billing activé mais sans facturation tant que tu restes dans les limites gratuites.[web:78][web:85][web:94]  
- **Mistral AI**  
  - Propose un free tier permettant de tester leurs modèles via l’API, avec des limites de requêtes et de débit adaptées à des POC ou petits projets.[web:83][web:86][web:89][web:92][web:95]

Ces deux options sont bien adaptées à un POC à faible trafic (dev solo ou petit test).

### 6.2. Architecture backend (serverless)

Pour rester gratuit, tu peux utiliser :

- Cloudflare Workers, Netlify Functions ou Vercel Functions, qui offrent chacun un free tier suffisant pour quelques centaines/milliers de requêtes par jour.[web:110]

Pattern recommandé pour `/api/turn` :

1. Le front envoie `LLMRequest` à `/api/turn`.  
2. La fonction lit une variable (ex. `PRIMARY_PROVIDER = "gemini" | "mistral"`).  
3. Selon le provider :  
   - Construit la requête HTTP adaptée (URL, headers, format du prompt).  
   - Envoie le `LLMRequest` dans le champ texte adapté (prompt JSON + instructions).  
4. Reçoit la réponse brute du modèle, tente de parser en JSON :  
   - Si ok → renvoie au front.  
   - Si erreur → tente une réparation (re‑prompting du modèle pour obtenir un JSON valide), sinon :  
     - tente un **fallback vers l’autre provider** avec le même `LLMRequest`.  
   - Si tout échoue → renvoie `{ "error": "llm_invalid_json" }` au front.

### 6.3. Étapes concrètes pour setup

- Pour **Gemini** :  
  - Créer un compte Google, activer Google AI Studio, créer une clé API pour le projet.[web:78][web:80][web:85]  
  - Stocker la clé dans une variable d’environnement du worker/function (ex. `GEMINI_API_KEY`).  
- Pour **Mistral** :  
  - Créer un compte, activer une clé API sur leur plateforme, profiter du free tier.[web:83][web:86][web:89][web:92][web:95]  
  - Stocker la clé dans `MISTRAL_API_KEY` dans le même worker/function.  
- Dans le code du worker :  
  - Lire `GEMINI_API_KEY` / `MISTRAL_API_KEY` selon le provider choisi.  
  - Construire la requête texte du type :  
    - prompt système = rappel des `rules` + `system_policies`,  
    - prompt utilisateur = le contenu de `LLMRequest` (JSON) + consigne “réponds au format LLMResponse JSON uniquement”.  
  - Renvoyer au front seulement l’objet JSON final.

---
```