# Version 0.5.0 - Visual Rework

## 🎨 Changements majeurs

### Nouveau design minimaliste
- Fond blanc/noir avec particules animées réactives à la souris
- Suppression des bordures et encadrés visibles
- Boutons flottants en haut à droite (apparition au survol)
- Design épuré et centré

### Historique scrollable type "Star Wars"
- Affichage de tous les tours précédents en scrollant vers le haut
- Texte utilisateur aligné à droite, réponse IA à gauche
- Effet fade progressif en haut de la zone
- Léger angle perspective (2deg) pour l'effet Star Wars
- Le plus récent en bas, auto-scroll vers le dernier tour

### Timeline redesignée
- Utilisation de `turn_summary` (résumés courts générés par l'IA)
- Cartes minimalistes sans bordures, style bouton pill
- Clic sur une carte = scroll automatique vers le tour correspondant
- Suppression du système de preview popup

### Nouvelles fonctionnalités IA
- Ajout du champ `turn_summary` dans les réponses de l'IA
- Résumés courts (1-2 mots) pour identifier rapidement chaque tour
- Exemples: "Investigation", "Témoignage", "Découverte", "Révélation"
- Validation Zod mise à jour pour inclure ce champ

## 📦 Nouveaux composants

### `ParticleBackground.tsx`
- Canvas avec particules animées (density: 1 par 15000px²)
- Réaction à la position de la souris (force de répulsion)
- Couleurs adaptatives au thème (noir/blanc)
- Optimisé avec requestAnimationFrame

### `NarrationHistory.tsx`
- Composant scrollable pour afficher l'historique complet
- Séparation visuelle player/IA (droite/gauche)
- Auto-scroll programmable vers un tour spécifique
- Effet fade en haut avec gradient progressif

## 🔧 Modifications techniques

### Types et validation
- `AIOutput` : ajout de `turn_summary: string`
- `LLMResponse` : ajout de `turn_summary: string`
- Validation Zod : `turn_summary: z.string().min(1).max(100)`
- Migration des anciennes données avec fallback automatique

### API et Worker
- Prompt modifié pour demander des résumés courts à l'IA
- Fallback dans `parseAndCleanLLMResponse` si absent
- Mock API mis à jour avec des exemples de turn_summary

### CSS global
- Nouvelles variables avec transparence (rgba)
- Support thème clair préparé (`data-theme="light"`)
- Backgrounds simplifiés (primary uniquement)
- Ombres adoucies, transitions rallongées (300ms)

## 🎯 Expérience utilisateur

### Navigation améliorée
- Clic sur Timeline → Scroll smooth vers le tour
- Suppression du TurnModal (navigation directe dans l'historique)
- Messages d'erreur/loading en position fixe, non invasifs
- Boutons flottants apparaissent au survol du container

### Accessibilité
- Scrollbar personnalisée discrète
- Scroll localisé à la zone de narration uniquement
- Feedback visuel sur les interactions
- Transitions fluides entre états

## 📝 Compatibilité

- Rétrocompatible avec les anciennes sauvegardes
- Les tours sans `turn_summary` affichent un fallback
- Pas de breaking changes dans les types existants
- Tous les tests passent sans modification

## 🚀 Performance

- Particules optimisées avec friction et boundaries
- Utilisation de `useRef` pour éviter les re-renders
- Canvas indépendant du cycle React
- Scroll performant avec `scroll-behavior: smooth`

---

**Version précédente:** 0.4.2
**Date de release:** 2024-12-25
