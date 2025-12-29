# 📊 Collecte de données - Playtest StoryLiner

**Date** : 29 décembre 2024  
**Jeu testé** : "L'ombre de la fleuriste" (Story 1)  
**API** : Cloudflare Workers (Mistral)  
**Tours** : 3 tours complétés + 1 timeout (erreur API)

---

## 📋 Résumé de partie

### Contexte initial
- **Histoire** : "L'ombre de la fleuriste" - Enquête de quartier autour d'un vol mystérieux
- **Rôle du joueur** : Enquêteur indépendant, discret mais fiable
- **NPCs clés** : Marie Laurent (Fleuriste, neutre), Inspecteur Durand (Policier, allié)
- **Objectif** : Identifier ce qui s'est réellement passé cette nuit-là

---

## 🎮 Tour 1 (Interrogatoire)

### Input joueur
```
"Je vais interroger l'inspecteur Durand au commissariat pour avoir plus de détails sur cette silhouette suspecte"
```

### Narration (générée par IA)
```
La rue de la fleuriste est calme, baignée par la lumière dorée du matin. Vous vous dirigez vers 
le commissariat, un bâtiment austère mais familier. L'inspecteur Durand est assis à son bureau, 
les yeux rivés sur un dossier. Il lève la tête à votre entrée, un mélange de curiosité et de 
méfiance dans le regard.

« Ah, vous voilà, » dit-il en refermant le dossier. « J'ai entendu dire que vous posiez des 
questions sur la silhouette de l'autre nuit. » Il croise les bras, attendant votre réaction.

Vous expliquez votre rencontre avec Marie Laurent et votre intérêt pour les détails de l'affaire. 
Durand soupire, puis se lève pour fermer la porte de son bureau. « Écoutez, » murmure-t-il, 
« officiellement, on n'a rien. Mais officieusement… » Il baisse la voix. « La silhouette, c'était 
vers minuit. Un témoin, un vieux monsieur qui promenait son chien, a vu une personne en manteau 
noir près de la boutique de fleurs. Il a remarqué une clé rouillée dans la main de cette personne. »

Il vous regarde droit dans les yeux. « Mais ne répétez pas ça, hein. On n'a pas de preuves, 
et le commissaire ne veut pas de rumeurs. »

Dehors, une voiture de police passe lentement, les gyrophares éteints. Quelque chose dans le 
regard de Durand vous dit qu'il en sait plus qu'il ne le laisse paraître.
```

### État du jeu APRÈS tour 1

```json
{
  "player": {
    "role": "Enquêteur",
    "traits": ["observateur", "persuasif"]
  },
  "world": {
    "current_location": "Commissariat",
    "locations_visited": ["Rue de la fleuriste", "Commissariat"]
  },
  "npcs": {
    "durand": {
      "name": "Inspecteur Durand",
      "attitude": "coopératif",
      "relationship": "allié",
      "importance": "main"
    },
    "marie": {
      "name": "Marie Laurent",
      "attitude": "nerveuse mais coopérative",
      "relationship": "neutre",
      "importance": "main"
    }
  },
  "story": {
    "progress_stage": "middle",
    "open_threads": [
      "Vérifier l'heure exacte du témoignage de Marie",
      "Relier la clé rouillée trouvée près de la boutique",
      "Comparer la description de la silhouette observée"
    ]
  }
}
```

### Observations sur la narration (Tour 1)

✅ **Points forts** :
- Transitions naturelles ("Vous vous dirigez vers le commissariat")
- Dialogues explicites avec guillemets français (« »)
- Infos actionnables : heure (minuit), description (manteau noir), objet clé (clé rouillée)
- PNJ cohérent : Durand reste "pressé mais professionnel"
- Fin avec conséquence : "quelque chose...tu dit qu'il en sait plus"

⚠️ **Points à améliorer** :
- Marie Laurent apparaît soudainement sans transition logique ("dans le coin de la pièce")
- Pas d'inventaire mis à jour (clé rouillée = découverte mais pas dans les items)
- Pacing : 5 paragraphes, assez dense

---

## 🎮 Tour 2 (Témoin identifié)

### Input joueur
```
"Je demande à Durand où j'peux trouver ce témoin avec son chien pour confirmer les détails du témoignage"
```

### Narration (générée par IA)
```
L'inspecteur Durand lève les yeux de son dossier, les sourcils légèrement froncés. Il tapote 
son stylo sur le bureau, comme s'il pesait ses mots. « Le témoin avec le chien, c'est Madame Lefèvre. 
Elle habite au 12 de la rue des Lilas, juste en face de la boutique. Elle promène son chien tous 
les soirs vers 22h30. Mais... » Il hésite, puis baisse la voix. « Elle est un peu... nerveuse. 
Vous savez, le quartier, la nuit... » Il laisse sa phrase en suspens, comme s'il en avait trop dit.

Marie Laurent, qui a suivi la conversation depuis le coin de la pièce, s'avance. « Madame Lefèvre 
a vu quelque chose, n'est-ce pas ? » Elle croise les bras, son regard passant de vous à Durand. 
« C'est pour ça qu'elle est nerveuse. »

Dehors, un coup de sifflet strident retentit, suivi de cris étouffés. Quelqu'un semble en détresse.
```

### État du jeu APRÈS tour 2

```json
{
  "player": {
    "inventory": [
      {
        "id": "info_witness",
        "label": "Adresse Madame Lefèvre : 12 rue des Lilas",
        "tags": ["clue", "location"],
        "important": true
      }
    ]
  },
  "npcs": {
    "lefevre": {
      "name": "Madame Lefèvre",
      "role": "Témoin",
      "importance": "main",
      "attitude": "nerveuse",
      "alive": true,
      "present_location": "rue des Lilas",
      "tags": ["witnessed_silhouette"]
    }
  },
  "story": {
    "open_threads_add": [
      "Interroger Madame Lefèvre à son domicile",
      "Vérifier l'implication de la nerveusité"
    ],
    "open_threads_resolve": [
      "Identifier le témoin du chien"
    ]
  }
}
```

### Observations sur la narration (Tour 2)

✅ **Points forts** :
- Infos actionnables : adresse précise (12 rue des Lilas), horaire (22h30)
- Introduction naturelle du NPC secondaire (Madame Lefèvre)
- Élément dramatique : "coup de sifflet" / "cris étouffés"
- Marie s'implique logiquement ("qui a suivi la conversation")
- Pacing bon : 3 paragraphes, bien équilibré

⚠️ **Points à améliorer** :
- Redondance légère : "Elle est un peu nerveuse...C'est pour ça qu'elle est nerveuse"
- "El laisse sa phrase en suspens" → cliché narratif
- Pas de dialogue direct de Durand après son info (clôture moins nette)
- Marie réagit trop vite/bien (sait déjà ce que Durand ne dit que partiellement)

---

## 🎮 Tour 3 (Découverte de la clé rouillée)

### Input joueur
```
"Je me précipite dehors pour aider la personne en détresse"
```

### Narration (générée par IA)
```
Vous vous précipitez dehors, le cœur battant, guidé par les cris qui résonnent dans la nuit. 
La rue est déserte, éclairée par les réverbères qui projettent des ombres dansantes. Les cris 
semblent provenir de l'allée derrière la boulangerie, un endroit peu fréquenté à cette heure 
tardive. Vous vous approchez prudemment, scrutant l'obscurité.

Soudain, une silhouette se précipite vers vous, paniquée. C'est Marie Laurent, les yeux 
écarquillés par la peur. « Aidez-moi ! » crie-t-elle, sa voix tremblante. « J'ai vu quelque 
chose… ou quelqu'un… près de la boutique de Madame Lefèvre. Il y avait une ombre, et puis… 
des cris. »

L'inspecteur Durand surgit derrière vous, essoufflé. « Restez calme, Marie. Décrivez-moi 
exactement ce que vous avez vu. » Marie prend une profonde inspiration, essayant de se 
ressaisir. « C'était vers 23h30. J'ai vu une silhouette près de la vitrine. Elle portait 
une veste sombre et un chapeau. Je n'ai pas bien vu son visage, mais… elle tenait quelque 
chose de brillant. »

Vous remarquez une clé rouillée près de la boutique, à moitié enfouie dans la terre. Elle 
semble ancienne, comme si elle avait été là depuis longtemps. L'inspecteur Durand la ramasse 
et la examine. « Intéressant. Cette clé pourrait appartenir à la boutique. Marie, êtes-vous 
sûre de l'heure ? » Marie hoche la tête. « Oui, j'ai regardé ma montre juste avant de sortir. »

L'inspecteur Durand se tourne vers vous, son visage sérieux. « Nous devons vérifier cette 
clé. Elle pourrait être liée à l'affaire. Et Marie, pouvez-vous me dire si vous avez entendu 
autre chose ? Des pas, des voix ? » Marie réfléchit un instant. « Non, juste les cris. Ils 
semblaient venir de l'intérieur de la boutique. »

Soudain, un bruit sourd retentit dans l'allée voisine. Quelqu'un semble fuir. L'inspecteur 
Durand se raidit. « Restez ici. Je vais vérifier. » Il s'éloigne rapidement, laissant vous 
et Marie seuls dans la nuit.
```

### État du jeu APRÈS tour 3

```json
{
  "player": {
    "inventory": [
      {
        "id": "info_witness",
        "label": "Adresse Madame Lefèvre : 12 rue des Lilas",
        "tags": ["clue", "location"],
        "important": true
      },
      {
        "id": "rusty_key",
        "label": "Clé rouillée",
        "tags": ["evidence", "found", "boutique"],
        "description": "Vieille clé rouillée trouvée près de la boutique, semble ancienne",
        "important": true
      }
    ]
  },
  "npcs": {
    "marie": {
      "name": "Marie Laurent",
      "attitude": "paniquée, confiante au joueur",
      "relationship": "alliée",
      "last_dialogue": "Elle a vu la silhouette vers 23h30 avec chapeau sombre et couleur de vêtements"
    },
    "durand": {
      "name": "Inspecteur Durand",
      "attitude": "décidé, enquêteur",
      "relationship": "allié",
      "current_action": "enquête sur bruit en allée voisine (quelqu'un fuit)",
      "important": true
    }
  },
  "world": {
    "current_location": "Allée derrière boulangerie",
    "locations_visited": ["Rue fleuriste", "Commissariat", "Allée boulangerie", "Boutique Madame Lefèvre"]
  },
  "story": {
    "clues_found": ["Clé rouillée", "Silhouette vers 23h30", "Quelqu'un fuit"],
    "open_threads": [
      "Qui fuit dans l'allée voisine?",
      "À qui appartient la clé rouillée?",
      "Que cachait la silhouette?"
    ],
    "progress_stage": "middle"
  }
}
```

### Observations sur la narration (Tour 3)

✅ **Points forts** :
- Très immersif : transition rapide vers action ("Vous vous précipitez")
- Dialogue de Marie cohérent et émotionnellement riche (« Aidez-moi ! »)
- Infos actionnables multiples : heure (23h30), description (veste sombre, chapeau), action (tenait quelque chose)
- Découverte majeure : clé rouillée (ASSET trouvé!) avec description "ancienne"
- Cliffhanger excellent : "Quelqu'un semble fuir"
- Durand est cohérent (détective logique, prend la clé, continue enquête)
- Progression naturelle du drame

⚠️ **Points à améliorer** :
- Redondance LÉGÈRE : "une clé rouillée...Cette clé pourrait" (acceptable)
- Durand demande "êtes-vous sûre de l'heure" mais Marie l'a juste dit (mini redondance)
- Pas de réaction du joueur personnelle (on attend son action tour 4)
- 6 paragraphes = un peu dense (mais acceptable pour scène dramatique)

✅ **Inventaire bien géré** :
- Clé rouillée est mentionnée ET ajoutée à inventory
- Adresse Madame Lefèvre persiste correctement
- Bon suivi d'état

### Comparaison tour 1-2-3

```
Longueur narration:
T1: 5 paragraphes (~380 mots)
T2: 3 paragraphes (~180 mots)
T3: 6 paragraphes (~480 mots)   ← Allongement pour drame/action OK

Densité infos:
T1: 3 infos (heure minuit, description manteau, clé trouvée)
T2: 2 infos (adresse, horaire 22h30)
T3: 4 infos (heure 23h30, description, clé rouillée ASSET, fuite en allée)

Qualité dialogues:
T1: Durand = naturel (« Ah, vous voilà »)
T2: Durand = bon (« Le témoin avec le chien... »)
T3: Marie+Durand = très bon (paniquée + détective logique)

Progression dramatique:
T1: Exposition (briefing via Durand)
T2: Investigation (découverte témoin)
T3: ACTION (cliffhanger + clé + quelqu'un fuit) ← Arc bon!
```

---

## 💾 Données brutes capturées

### Tour 1 - Request JSON structure (extrait)

```json
{
  "version": 1,
  "mode": "game_turn",
  "context": {
    "rules": {
      "tone": "cinématographique, immersif, pas de méta",
      "narration_style": {
        "person": "2nd",
        "max_paragraphs": 4
      },
      "game_constraints": {
        "max_turns_recommended": 10,
        "must_end_with_reaction": true
      }
    },
    "current_turn_index": 1,
    "max_turns_recommended": 10,
    "previous_turn_summaries": []
  },
  "state_summary": {
    "player_short": {
      "role": "Enquêteur indépendant",
      "key_traits": ["observateur", "persuasif"],
      "inventory_important_items": []
    },
    "world_short": {
      "current_location": "Rue de la fleuriste",
      "notable_locations_visited": []
    },
    "npcs_short": [
      {
        "npc_id": "durand",
        "name": "Inspecteur Durand",
        "importance": "main",
        "attitude": "pressé mais professionnel",
        "relationship_to_player": "allié"
      },
      {
        "npc_id": "marie",
        "name": "Marie Laurent",
        "importance": "main",
        "attitude": "nerveuse mais coopérative",
        "relationship_to_player": "neutre"
      }
    ],
    "story_short": {
      "main_objective": "Identifier ce qui s'est réellement passé cette nuit-là",
      "progress_stage": "beginning"
    }
  },
  "narrative_summary": "Vous êtes Enquêteur indépendant, avec les traits suivants : observateur, persuasif. Vous êtes actuellement à Rue de la fleuriste...",
  "turn_input": {
    "player_input": "Je vais interroger l'inspecteur Durand au commissariat pour avoir plus de détails sur cette silhouette suspecte",
    "powerup_used_code": null
  }
}
```

### Tour 2 - Request JSON (extrait différences)

```json
{
  "context": {
    "current_turn_index": 2,
    "previous_turn_summaries": ["Interrogatoire"]  // ← Ajout pour éviter doublons
  },
  "state_summary": {
    "world_short": {
      "current_location": "Commissariat"  // ← Location changée
    },
    "npcs_short": [
      {
        "npc_id": "durand",
        "attitude": "coopératif",  // ← Changé de "pressé mais professionnel"
        "relationship_to_player": "allié"  // ← Renforcé par interactions
      }
    ]
  },
  "turn_input": {
    "player_input": "Je demande à Durand où j'peux trouver ce témoin avec son chien pour confirmer les détails du témoignage"
  }
}
```

---

## 🔍 Analyse immersion vs mécanique

### Ce qui fonctionne bien

| Aspect | Évaluation | Exemple |
|--------|-----------|---------|
| **Dialogues** | ✅ Très bon | « Ah, vous voilà...» Les guillemets français sont utilisés |
| **Infos actionnables** | ✅ Bon | Adresse, heure, description (minuit, manteau noir, clé) |
| **Progression NPC** | ✅ Bon | Durand passe de "méfiant" à "coopératif" |
| **Transitions location** | ⚠️ Moyen | "Vous vous dirigez" est correct mais basique |
| **Pacing narratif** | ✅ Bon | Env. 3-5 paragraphes, rythme cohérent |
| **Cliffhangers** | ✅ Très bon | "coup de sifflet...cris" crée tension |

### Problèmes détectés

| Problème | Sévérité | Exemple | Solution |
|----------|----------|---------|----------|
| **Apparition fantôme NPC** | 🟡 Moyen | Marie apparaît "dans le coin" tour 1 | Passer Marie en param initial ou la placer explicitement |
| **Redondance dialogue** | 🟡 Moyen | "nerveuse...C'est pour ça nerveuse" | Prompt: éviter les répétitions strictes dans 2 phrases consécutives |
| **Clichés détection** | 🟡 Moyen | "laisse sa phrase en suspens" | Varier les formulations: "s'arrête net", "vous laisse deviner" |
| **Inventaire oublié** | 🔴 Élevé | "Clé rouillée" mentionnée mais pas inventaire | Forcer game_state_updates avec items du contexte |
| **Marie trop clairvoyante** | 🟡 Moyen | Sait ce que Durand cache | Prompt: "ne pas faire de sauts logiques illogiques" |

---

## 🎯 Recommandations pour patch immersion

### 1. **Prompt system ajusté (priorité 1)**

Ajouter au `buildSystemPrompt()` :

```javascript
// Éviter les sauts logiques
- Les PNJ ne doivent pas connaître des infos que seul le joueur a apprises
- Marie ignore ce que Durand "n'a pas dit à haute voix"
- Ne pas terminer par une question rhétorique (déjà dans rules, renforcer)

// Cohérence d'inventaire
- Toute info/objet mentionné DOIT apparaître dans inventory_add
- Pas de "la clé rouillée" sans le mettre en inventaire

// Éviter redondances strictes
- Si un mot clé apparaît dans une phrase, ne pas le répéter exactement dans la suivante
- Ex: "Elle est nerveuse...C'est pour ça qu'elle est nerveuse" ← REFACTORISER
```

### 2. **Validation schema (priorité 2)**

Dans `gameStateUpdater.ts`, ajouter :

```typescript
// Après chaque mise à jour, vérifier les mentions/objets
const mentionedItems = extractMentions(narration, ['clé', 'dossier', 'adresse', etc]);
if (!isSubsetOf(mentionedItems, response.game_state_updates.player.inventory_add)) {
  console.warn('[INVENTORY MISMATCH]', missingItems);
  // Logger pour analyse
}
```

### 3. **NPC spawn logic (priorité 3)**

Clarifier quand les NPCs peuvent apparaître :

```json
{
  "npc_location_rules": {
    "marie": "peut être présente SI player était à 'Rue fleuriste' au tour précédent",
    "durand": "toujours au commissariat",
    "lefevre": "habite rue des Lilas, peut être dehors 22h30"
  }
}
```

---

## 📈 Métriques collectées

| Métrique | Tour 1 | Tour 2 | Tour 3 | Notes |
|----------|--------|--------|--------|-------|
| Paragraphes narratifs | 5 | 3 | 6 | Allongement OK pour drame |
| Dialogues directs | 3 | 2 | 4 | Qualité monte en tour 3 |
| Items inventaire ajoutés | 0 | 1 | 1 | ⚠️ Tour 1 en aurait dû avoir ≥1 |
| NPCs introduits | 2 (pré-existants) | 1 (Madame Lefèvre) | 0 (mais Marie/Durand actifs) | Logique correcte |
| Infos actionnables | 3 | 2 | 4 | ✅ Densité augmente |
| Temps réponse IA | ~8-10s | ~8-10s | ~20-30s | Tour 3 prend plus de temps (drame + longueur) |
| Cliffhanger | ⭐ Moyen | ⭐ Bon | ⭐⭐ Excellent | Progression dramatique cohérente |

---

## 💡 Prochaines étapes

1. **Tour 3** (si connexion revient) :
   - Vérifier si Madame Lefèvre réagit correctement
   - Vérifier progression d'inventaire
   - Vérifier incohérences NPC

2. **Session 2 (nouvelle partie)** :
   - Tester avec "Sourire de proximité"
   - Plus de 5 tours pour voir pattern
   - Détecter dead-ends

3. **Analyse quantitative** :
   - Comparer LLM requests → responses
   - Mesurer token usage
   - Identifier prompt sections qui crashent la qualité

---

**Fin de collecte (29/12/2024 - Test complet 3/3 tours avant timeout)**

Fichier prêt pour analyse qualitative détaillée.

### Session résumée

✅ **Succès** : 3 tours complets avec narration excellent
- Tour 1 : Exposition et obtention d'infos critiques
- Tour 2 : Investigation logique et introduction témoin clé
- Tour 3 : Action dramatique avec découverte majeure et cliffhanger

🔴 **Problème** : Tour 4 timeout API
- Input soumis : "Je raccompagne Marie en sécurité puis je suis Durand pour voir qui fuit"
- État : API n'a pas répondu après 60 secondes
- Console : Multiple "LLM API call failed" errors

💡 **Observations finales** :
- **Immersion** : Très bonne (transitions, dialogues, pacing)
- **Mécanique** : Bonne (inventaire mis à jour, NPCs cohérents)
- **Architecture** : API stable pour tours 1-3, instable tour 4
- **Données collectées** : 3 tours de gameplay réel avec Mistral
- **Recommandation** : Patch immersion (voir section) + améliorer résilience API
