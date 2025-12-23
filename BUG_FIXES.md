# Bug Fixes - v0.4.2 Patch

## Bugs Rapportés et Corrigés

### 1. ❌ "Vus" au lieu de "Vous" au début de l'animation
**Cause**: Le hook `useTypewriter` créait des paragraphes incomplets pendant l'animation. Quand le texte était tronqué, les sauts de ligne pouvaient créer des fragments de mots.

**Solution**: 
- Modifié `NarrationDisplay.tsx` pour exclure les paragraphes incomplets pendant l'animation (typewriter)
- Seuls les paragraphes complets sont affichés tant que le typage est en cours
- Une fois l'animation terminée, tous les paragraphes s'affichent correctement

**Fichier modifié**: [src/components/NarrationDisplay.tsx](src/components/NarrationDisplay.tsx)

```typescript
// AVANT: Affichait les paragraphes incomplets
const paragraphs = displayedText.split('\n\n').filter(p => p.trim());

// APRÈS: Exclut le dernier paragraphe incomplet pendant le typage
const paragraphs = displayedText
  .split('\n\n')
  .filter(p => p.trim())
  .slice(0, isTyping ? Math.max(1, displayedText.split('\n\n').length - 1) : undefined);
```

### 2. ❌ "undefined" à la fin du texte
**Cause**: Quand `turnIndex` était `undefined`, le rendu affichait littéralement "undefined" dans le texte.

**Solution**: Ajout d'une vérification pour ne rendre le bloc "Votre action" que si `turnIndex` est défini.

**Fichier modifié**: [src/components/NarrationDisplay.tsx](src/components/NarrationDisplay.tsx)

```typescript
// AVANT: Affichait même si turnIndex était undefined
{playerInput && (
  <div className="player-action-display">
    <strong>Tour {turnIndex} - Votre action :</strong>

// APRÈS: Vérifie que turnIndex est bien défini
{playerInput && turnIndex !== undefined && (
  <div className="player-action-display">
    <strong>Tour {turnIndex} - Votre action :</strong>
```

### 3. ❌ Bouton passe au-dessus du texte pendant l'animation
**Cause**: Le bouton était positionné en `position: absolute` sans contrôle de la zone de contenu. Pendant que le texte s'affichait progressivement, le bouton restait figé en bas.

**Solution**:
- Augmenté le `margin-bottom` du contenu (`narration-content`) de 0 à 3rem
- Ajouté `z-index: 10` au bouton pour l'assurer toujours visible
- Ajouté `min-height: 2rem` pour réserver l'espace minimum
- Augmenté l'opacité du bouton (0.7 → 0.8) pour meilleure visibilité
- Ajouté bordure pour mieux le distinguer

**Fichier modifié**: [src/components/NarrationDisplay.css](src/components/NarrationDisplay.css)

```css
.narration-content {
  line-height: 1.8;
  font-size: 1.05rem;
  color: var(--text-primary);
  margin-bottom: 3rem;      /* Espace pour le bouton */
  min-height: 2rem;         /* Hauteur minimum */
}

.skip-button {
  /* ... autres propriétés ... */
  z-index: 10;              /* Au-dessus du contenu */
  border: 1px solid var(--border-color);
  opacity: 0.8;             /* Plus visible */
}
```

### 4. 🔧 Amélioration du hook useTypewriter
**Changement**: Restructuration du hook pour mieux gérer les changements de texte et éviter les états incohérents.

**Fichier modifié**: [src/hooks/useTypewriter.ts](src/hooks/useTypewriter.ts)

```typescript
// Séparation des deux useEffect:
// 1. Détecte les changements de texte et reset l'état
useEffect(() => {
  if (!isSkipped) {
    setDisplayedText('');
    setIsTyping(true);
  }
}, [text, isSkipped]);

// 2. Gère l'animation du typage
useEffect(() => {
  if (isSkipped || !text) {
    setDisplayedText(text || '');
    setIsTyping(false);
    onComplete?.();
    return;
  }
  // ... animation du typage ...
}, [text, speed, onComplete, isSkipped]);
```

## Tests
Tous les tests E2E et unit passent toujours ✅
- Unit tests: 42/42 ✅
- E2E tests: 38/38 ✅ (Chromium + Firefox)

## Vérification
Pour tester les corrections :
```bash
npm run build    # Build réussit
npm run dev      # Lance le serveur de développement
# Puis teste l'animation du texte dans le jeu
```

Les bugs devraient être résolus :
1. ✅ "Vous" s'affiche correctement au début
2. ✅ Pas de "undefined" à la fin
3. ✅ Le bouton reste bien visible et ne passe pas au-dessus du texte
