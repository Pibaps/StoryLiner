# Guide d'utilisation des logs de debug

Est
## 📋 Vue d'ensemble

Le système de logs de debug capture **automatiquement** tous les échanges avec l'API (requêtes et réponses JSON) et les sauvegarde dans le **localStorage** du navigateur.

## ✨ Fonctionnalités

### 🔄 Sauvegarde automatique
- ✅ Tous les logs sont sauvegardés automatiquement en localStorage
- ✅ Persiste entre les sessions de jeu
- ✅ Limite de 1000 logs pour éviter la saturation
- ✅ Fonctionne en mode normal ET en mode debug

### 📊 Accès aux logs

**En mode normal (`/`)** : Les logs sont capturés en arrière-plan

**En mode debug (`/debug`)** : Console complète avec visualisation en temps réel

### 📥 Export des données

#### Export simple
Bouton **"Export JSON"** : Télécharge tous les logs bruts dans un fichier JSON

#### Export groupé par tour
Bouton **"📦 Download All Turns"** : Télécharge un JSON structuré par tour avec :
```json
{
  "turn-1": {
    "metadata": {
      "turnId": "turn-1",
      "logCount": 4,
      "timeRange": {
        "start": "2026-01-03T22:15:30.123Z",
        "end": "2026-01-03T22:15:32.456Z"
      }
    },
    "logs": [
      { "type": "request", "data": {...} },
      { "type": "response", "data": {...} }
    ]
  },
  "turn-2": { ... }
}
```

### 🗑️ Gestion des logs

- **Clear** : Vide l'affichage en mémoire (logs sauvegardés restent)
- **🗑️ Clear Storage** : Supprime TOUS les logs du localStorage (irréversible)

## 🔄 Workflow d'itération

### Étape 1 : Session de jeu (5-10 tours)
1. Jouer en mode normal (`/`) ou debug (`/debug`)
2. Les logs sont automatiquement sauvegardés
3. Continuer même en cas de bug (téléportation PNJ, incohérence...)

### Étape 2 : Analyse
1. Aller sur `/debug` après la session
2. Tous les JSON des tours précédents sont disponibles
3. Utiliser les filtres pour analyser :
   - **Main Turn** : Tours de jeu principaux
   - **Dead-End** : Détections de fins passives
   - **Errors** : Erreurs API
4. Cliquer sur un log pour voir les détails JSON complets

### Étape 3 : Export et correction
1. Cliquer sur **📦 Download All Turns**
2. Analyser les patterns de bugs dans les JSON
3. Ajuster le prompt système (`api/worker.js` - fonction `buildSystemPrompt`)
4. Tester avec une nouvelle session

### Étape 4 : Répéter
1. **Clear Storage** pour partir sur une base propre
2. Nouvelle session de 5-10 tours
3. Comparer les résultats

## 📂 Structure des logs

### Types de logs
- `request` : Requête envoyée à l'API (bleu)
- `response` : Réponse de l'API (vert)
- `error` : Erreur API (rouge)
- `info` : Information système (violet)

### Catégories
- `main-turn` : Tours de jeu principaux
- `summary` : Génération de résumés
- `dead-end` : Extensions de narration
- `other` : Autres appels

## 🛠️ Développement

### Format des logs en localStorage
Clé : `storyliner_debug_logs`

Format :
```json
[
  {
    "id": "turn-5-request",
    "timestamp": "2026-01-03T22:15:30.123Z",
    "type": "request",
    "category": "main-turn",
    "title": "Main Turn Request",
    "data": { "narrative_summary": "...", "turn_input": {...} },
    "duration": 1234
  }
]
```

### Limites
- **1000 logs maximum** en localStorage
- Les logs plus anciens sont automatiquement supprimés
- Si localStorage est plein, les logs continuent en mémoire uniquement

## 💡 Conseils

1. **Avant chaque session d'analyse** : Vérifier que le debug logger est actif (console : `[App] Debug logger enabled globally`)

2. **Pour les longues sessions** : Exporter régulièrement pour éviter de perdre des données

3. **Analyse de bugs** : Chercher dans les JSON :
   - Duplications de NPCs (IDs différents, même nom)
   - Threads open_threads dupliqués
   - Changements de location incohérents
   - Narrations trop vagues ou passives

4. **Comparaison avant/après** : Garder les exports de chaque itération pour mesurer les améliorations

---

**Version** : 0.6.1  
**Dernière mise à jour** : Janvier 2026
