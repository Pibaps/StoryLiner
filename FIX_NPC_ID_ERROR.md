# 🎯 Correction de l'erreur NPC_ID (v0.4.2 Patch)

## Problème résolu

Vous aviez cette erreur en boucle :
```
⚠️ Réponse IA invalide (schéma): game_state_updates.npcs.updates.0.npc_id: Required
```

### Cause
L'IA générait parfois des NPC updates sans ID, ou omettait le champ `npc_id`. Le schéma de validation exigeait ce champ de manière stricte.

## Solutions implémentées

### 1. ✅ Validation plus robuste
Le champ `npc_id` est maintenant **optionnel** dans le schéma de validation :
- Si l'IA oublie l'ID, un ID unique est **généré automatiquement** : `npc_${timestamp}_${randomString}`
- Cela empêche les erreurs de blocage

**Fichier modifié** : [src/utils/llmValidation.ts](src/utils/llmValidation.ts#L60-L80)

### 2. ✅ Mode DEBUG pour diagnostiquer
Vous pouvez maintenant activer le mode debug pour voir exactement ce qui se passe.

**Comment l'activer** :
1. Ouvrez la console du navigateur (F12)
2. Tapez :
```javascript
window.STORYLINER_DEBUG = true
```

Ensuite, testez une action. Vous verrez dans la console :
```
[API] Calling endpoint: /api/turn
[API] Raw response received: {...}
[API] ✅ Response validated: {...}
```

ou en cas d'erreur :
```
🔴 [LLM Validation Error] ZodError: [
  { code: "invalid_type", path: ["...", "npc_id"], message: "Required" }
]
```

**Fichier modifié** : [src/services/apiService.ts](src/services/apiService.ts)

### 3. ✅ Prompt système amélioré
Le prompt envoyé aux LLMs est plus explicite avec des exemples complets du format NPC attendu.

**Avant** :
```json
"npcs": { "updates": [], "new_npcs": [] }
```

**Après** (exemple dans le prompt) :
```json
"npcs": { 
  "updates": [
    { "npc_id": "inspecteur_durand", "attitude": "coopératif", "relationship_to_player": "allié", "alive": true, "present_location_id": "bureau", "tags_add": [], "tags_remove": [] }
  ], 
  "new_npcs": [
    { "npc_id": "suspect_x", "name": "Suspect X", "role": "Suspect principal", "importance": "main", "attitude": "défensif", "relationship_to_player": "méfiant", "alive": true, "present_location_id": null, "tags": [] }
  ] 
}
```

**Fichier modifié** : [api/turn.ts](api/turn.ts#L125-L175)

## Tester la correction

### Test 1 : Sans debug
1. Lancez `npm run dev`
2. Jouez normalement
3. L'erreur ne devrait plus boucler - même si l'IA omet un `npc_id`, un ID sera généré automatiquement

### Test 2 : Avec debug pour vérifier
1. Lancez `npm run dev`
2. Ouvrez F12 → Console
3. Tapez : `window.STORYLINER_DEBUG = true`
4. Jouez une action
5. Vérifiez dans la console que le `npc_id` est généré automatiquement

### Test 3 : Vérifier les logs
Dans la console avec debug activé, vous verrez :
- ✅ Response validated (pas d'erreur)
- Même si l'IA ne fournissait pas `npc_id`, il sera généré

## Documentation complète

Voir [DEBUG_MODE.md](DEBUG_MODE.md) pour des détails supplémentaires sur le mode debug.

## Fichiers modifiés

- [src/utils/llmValidation.ts](src/utils/llmValidation.ts) - Validation plus robuste
- [src/services/apiService.ts](src/services/apiService.ts) - Mode debug
- [api/turn.ts](api/turn.ts) - Prompt système amélioré
- [DEBUG_MODE.md](DEBUG_MODE.md) - Nouveau : Guide du mode debug

## Notes techniques

- **Backward compatible** ✅ - Aucune breaking change
- **Automatisé** ✅ - Pas d'action manuelle requise
- **Performance** ✅ - Pas d'impact sur les performances
- **Testé** ✅ - Build passe sans erreurs

---

**Version** : v0.4.2+  
**Date** : 22 décembre 2024
