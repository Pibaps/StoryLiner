# 🐛 Mode Debug - StoryLiner

## Activation rapide

Ouvrez la **console du navigateur** (F12 → onglet "Console") et tapez :

```javascript
window.STORYLINER_DEBUG = true
```

## Que voir en mode debug ?

Une fois le mode activé, chaque réponse de l'IA affichera :

✅ **Réponse valide** :
```
[API] Calling endpoint: /api/turn
[API] Raw response received: { narration: "...", ... }
[API] ✅ Response validated: { narration: "...", ... }
```

❌ **Erreur de schéma** :
```
[API] Raw response received: { ... }
🔴 [LLM Validation Error] ZodError: [
  {
    code: "invalid_type",
    expected: "string",
    received: "undefined",
    path: ["game_state_updates", "npcs", "updates", 0, "npc_id"],
    message: "Required"
  }
]
Réponse IA invalide (schéma): game_state_updates.npcs.updates.0.npc_id: Required
```

## Erreurs courants et solutions

### Erreur : `game_state_updates.npcs.updates.0.npc_id: Required`

**Cause** : L'IA a généré un NPC update sans ID.

**Solution** (✅ v0.4.2+) : 
- Le schéma génère automatiquement un ID de secours
- Consultez la console en mode DEBUG pour voir l'ID généré

### Erreur : `narration: String.max` 

**Cause** : La narration est trop longue.

**Solution** :
- Attendez - le worker.js essaiera un modèle de fallback
- Ou contactez l'administrateur pour réduire `max_paragraphs`

## Désactiver le debug

```javascript
window.STORYLINER_DEBUG = false
```

## Où sont stockés les détails ?

- **Save File** → Accessible via `localStorage` ou `saveFile.debug`
- **Console** → Affichée via `console.log()` / `console.error()`
- **Network** → Tab Network du DevTools pour voir les requêtes HTTP brutes

## Développeurs : Utiliser le debug en code

```typescript
// Dans apiService.ts, le debug est automatiquement activé si :
const DEBUG = typeof window !== 'undefined' && window.STORYLINER_DEBUG;
```

Si vous développez et voulez forcer le debug :

```javascript
// Dans index.html ou main.tsx
if (import.meta.env.DEV) {
  window.STORYLINER_DEBUG = true;
}
```

---

**Version** : v0.4.2+  
**Dernière mise à jour** : 2024-12-22
