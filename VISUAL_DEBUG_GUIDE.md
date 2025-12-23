# 🎯 Guide visuel - Activer le mode DEBUG

## Étape 1️⃣ : Ouvrir la console du navigateur

### Chrome / Edge / Firefox

Appuyez sur **F12** ou **Ctrl+Shift+I** (Windows/Linux) / **Cmd+Shift+I** (Mac)

```
┌─────────────────────────────────────────┐
│  🔍 Elements │ Console │ Network │ ...   │  ← Cliquez sur "Console"
├─────────────────────────────────────────┤
│                                          │
│  Welcome to StoryLiner v0.4.2            │
│  Type: window.STORYLINER_DEBUG = true    │
│                                          │
│  >                                       │  ← Tapez ici
└─────────────────────────────────────────┘
```

---

## Étape 2️⃣ : Activer le debug

Dans le champ de texte de la console, tapez exactement :

```javascript
window.STORYLINER_DEBUG = true
```

Puis appuyez sur **Entrée** ↵

```
> window.STORYLINER_DEBUG = true
true
```

---

## Étape 3️⃣ : Tester

Jouez une action dans le jeu. Vous verrez des logs dans la console :

### ✅ Cas de succès
```
[API] Calling endpoint: /api/turn
[API] Raw response received: {
  "narration": "Vous examinez les lieux...",
  "game_state_updates": {...},
  ...
}
[API] ✅ Response validated: {...}
```

### ❌ Cas d'erreur (désormais géré)
```
[API] Raw response received: {...}
🔴 [LLM Validation Error] ZodError: [
  {
    "code": "invalid_type",
    "path": ["game_state_updates", "npcs", "updates", 0, "npc_id"],
    "message": "Required"
  }
]
```

Mais cette erreur **ne bloquera plus le jeu** car le `npc_id` sera généré automatiquement !

---

## Étape 4️⃣ : Désactiver le debug

Quand vous avez fini, tapez :

```javascript
window.STORYLINER_DEBUG = false
```

Puis appuyez sur **Entrée** ↵

```
> window.STORYLINER_DEBUG = false
false
```

---

## 📊 Comparaison avant / après

### ❌ AVANT
```
⚠️ Réponse IA invalide (schéma): 
game_state_updates.npcs.updates.0.npc_id: Required
[JEU BLOQUÉ] ← Impossible de continuer
```

### ✅ APRÈS
```
[API] Raw response received: {...}
🔴 [LLM Validation Error] ZodError: ...
[GAME CONTINUES] ← npc_id généré automatiquement ✅
```

---

## 🎮 Raccourcis clavier

| Touche | Navigateur | Action |
|--------|-----------|--------|
| **F12** | Chrome/Edge/Firefox | Ouvre DevTools |
| **Ctrl+Shift+I** | Windows/Linux | Ouvre DevTools |
| **Cmd+Shift+I** | Mac | Ouvre DevTools |
| **Ctrl+Shift+J** | Chrome/Edge | Ouvre directement Console |
| **Cmd+Shift+J** | Mac | Ouvre directement Console |

---

## 💡 Tips

1. **Gardez le debug activé** pendant que vous testez
2. **Cherchez les logs** pour comprendre ce qui se passe
3. **Copiez-collez les erreurs** dans les logs si vous avez besoin d'aide

---

## 🔗 Fichiers associés

- [DEBUG_MODE.md](DEBUG_MODE.md) - Documentation complète
- [FIX_NPC_ID_ERROR.md](FIX_NPC_ID_ERROR.md) - Détails techniques
- [SOLUTION_RAPIDE.md](SOLUTION_RAPIDE.md) - Réponse rapide

---

**Besoin d'aide ?** Vérifiez que vous tapez exactement :

```javascript
window.STORYLINER_DEBUG = true
```

Pas d'espace supplémentaire, pas de majuscules ailleurs. C'est sensible à la casse ! 🎯
