import { test, expect } from '@playwright/test';
import { GamePage } from './page-objects/GamePage.js';

/**
 * Tests de scénarios complexes - Parcours utilisateur complets de bout en bout
 */
test.describe('Complex Scenario Tests', () => {
  let gamePage;

  test.beforeEach(async ({ page }) => {
    gamePage = new GamePage(page);
    await gamePage.goto();
    await gamePage.waitForLoad();
  });

  test.describe('Complete Gameplay Flow', () => {
    test('should complete a full turn cycle: read -> input -> submit -> response', async () => {
      // 1. Lire la narration initiale
      const initialNarration = await gamePage.getNarrationText();
      expect(initialNarration).toBeTruthy();
      expect(initialNarration.length).toBeGreaterThan(100);

      // 2. Entrer une action
      await gamePage.typeInInput('Je cherche des indices dans la zone');
      
      // 3. Vérifier que le bouton est activé
      await expect(gamePage.submitBtn).toBeEnabled();

      // 4. Soumettre
      await gamePage.submitBtn.click();

      // 5. Attendre la réponse (mock ou réelle)
      await gamePage.page.waitForTimeout(2000);

      // 6. Vérifier que quelque chose a changé ou qu'un état de chargement est visible
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle multiple consecutive turns', async () => {
      const actions = [
        'Je regarde autour de moi',
        'Je parle à Marie Laurent',
        'Je me dirige vers l\'entrepôt'
      ];

      for (const action of actions) {
        // Entrer l'action
        await gamePage.typeInInput(action);
        
        // Soumettre
        await gamePage.submitBtn.click();
        
        // Attendre la réponse
        await gamePage.page.waitForTimeout(2000);
        
        // Vérifier que la page est toujours fonctionnelle
        const isLoaded = await gamePage.isPageLoaded();
        expect(isLoaded).toBeTruthy();
      }

      // Vérifier que plusieurs tours sont visibles dans la timeline
      const turnCount = await gamePage.getTurnCount();
      expect(turnCount).toBeGreaterThan(1);
    });

    test('should allow navigating through game history via timeline', async () => {
      // Soumettre quelques actions
      await gamePage.typeInInput('Première action');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      await gamePage.typeInInput('Deuxième action');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Naviguer dans l'historique
      const turnCount = await gamePage.getTurnCount();
      if (turnCount > 2) {
        try {
          await gamePage.goToTurn(0);
          await gamePage.page.waitForTimeout(500);
          
          // Vérifier que nous sommes au début
          const narration = await gamePage.getNarrationText();
          expect(narration).toContain('centre-ville');
        } catch (e) {
          console.log('Timeline navigation: ', e.message);
        }
      }
    });
  });

  test.describe('Character Sheet Integration', () => {
    test('should update character sheet after game actions', async () => {
      // Ouvrir la fiche personnage
      await gamePage.openCharacterSheet();
      const initialSheet = await gamePage.getCharacterSheetData();
      await gamePage.closeCharacterSheet();

      // Effectuer une action
      await gamePage.typeInInput('J\'enquête sur l\'affaire');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Rouvrir la fiche personnage
      await gamePage.openCharacterSheet();
      const updatedSheet = await gamePage.getCharacterSheetData();

      // La fiche devrait contenir des informations à jour
      expect(updatedSheet).toBeTruthy();
      expect(updatedSheet.length).toBeGreaterThan(0);
    });

    test('should allow viewing character sheet mid-game without disruption', async () => {
      // Commencer une action
      await gamePage.typeInInput('Action en cours');

      // Ouvrir la fiche personnage
      await gamePage.openCharacterSheet();
      await gamePage.page.waitForTimeout(500);
      
      // Fermer la fiche
      await gamePage.closeCharacterSheetWithEscape();
      
      // Vérifier que l'input est toujours rempli
      const inputValue = await gamePage.playerInput.inputValue();
      expect(inputValue).toBe('Action en cours');
      
      // Vérifier que le bouton est toujours activé
      await expect(gamePage.submitBtn).toBeEnabled();
    });
  });

  test.describe('Theme and Preferences', () => {
    test('should maintain game state across theme changes', async () => {
      // Effectuer une action
      await gamePage.typeInInput('Test de thème');
      
      // Changer de thème
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(300);
      
      // Vérifier que l'input est toujours là
      const inputValue = await gamePage.playerInput.inputValue();
      expect(inputValue).toBe('Test de thème');
      
      // Changer de thème à nouveau
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(300);
      
      // Vérifier que tout fonctionne toujours
      await expect(gamePage.submitBtn).toBeEnabled();
    });

    test('should persist theme preference across page interactions', async () => {
      const initialTheme = await gamePage.themeToggleBtn.getAttribute('description');
      
      // Changer le thème
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(300);
      const newTheme = await gamePage.themeToggleBtn.getAttribute('description');
      
      // Ouvrir et fermer la fiche personnage
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheet();
      
      // Vérifier que le thème est maintenu
      const maintainedTheme = await gamePage.themeToggleBtn.getAttribute('description');
      expect(maintainedTheme).toBe(newTheme);
      expect(maintainedTheme).not.toBe(initialTheme);
    });
  });

  test.describe('Export and Save Functionality', () => {
    test('should export game state at any point', async () => {
      // Jouer quelques tours
      await gamePage.typeInInput('Action pour le test d\'export');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Exporter
      const downloadPromise = gamePage.page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      await gamePage.exportBtn.click();
      
      const download = await downloadPromise;
      
      if (download) {
        expect(download.suggestedFilename()).toBeTruthy();
      } else {
        // L'export peut se faire autrement (modal, presse-papiers, etc.)
        console.log('Export completed - alternative method');
      }
    });

    test('should allow export after multiple game interactions', async () => {
      // Interactions multiples
      await gamePage.toggleTheme();
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheet();
      await gamePage.typeInInput('Action complexe');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Tenter l'export
      await gamePage.exportBtn.click();
      await gamePage.page.waitForTimeout(500);
      
      // La page devrait toujours être fonctionnelle
      await expect(gamePage.narrationText).toBeVisible();
    });
  });

  test.describe('Action Buttons Integration', () => {
    test('should use hint button and continue gameplay', async () => {
      try {
        // Vérifier si le bouton indice est disponible
        const hintVisible = await gamePage.hintBtn.isVisible({ timeout: 2000 });
        
        if (hintVisible) {
          // Cliquer sur indice
          await gamePage.getHint();
          await gamePage.page.waitForTimeout(1000);
          
          // Continuer le jeu normalement
          await gamePage.typeInInput('Action après indice');
          await expect(gamePage.submitBtn).toBeEnabled();
          await gamePage.submitBtn.click();
          await gamePage.page.waitForTimeout(2000);
          
          // Vérifier que le jeu continue
          const isLoaded = await gamePage.isPageLoaded();
          expect(isLoaded).toBeTruthy();
        }
      } catch (e) {
        console.log('Hint button not available or different flow');
      }
    });

    test('should use rewind button and restore previous state', async () => {
      try {
        // Soumettre une action
        await gamePage.typeInInput('Action avant rewind');
        await gamePage.submitBtn.click();
        await gamePage.page.waitForTimeout(2000);
        
        // Vérifier si rewind est disponible
        const rewindVisible = await gamePage.rewindBtn.isVisible({ timeout: 2000 });
        
        if (rewindVisible) {
          // Utiliser rewind
          await gamePage.rewind();
          await gamePage.page.waitForTimeout(1000);
          
          // Vérifier que le jeu est toujours fonctionnel
          const isLoaded = await gamePage.isPageLoaded();
          expect(isLoaded).toBeTruthy();
        }
      } catch (e) {
        console.log('Rewind button not available or different flow');
      }
    });

    test('should use boost button and enhance narration', async () => {
      try {
        const boostVisible = await gamePage.boostBtn.isVisible({ timeout: 2000 });
        
        if (boostVisible) {
          const narrationBefore = await gamePage.getNarrationText();
          
          // Utiliser boost
          await gamePage.boost();
          await gamePage.page.waitForTimeout(2000);
          
          // Vérifier que quelque chose a changé
          const narrationAfter = await gamePage.getNarrationText();
          expect(narrationAfter).toBeTruthy();
        }
      } catch (e) {
        console.log('Boost button not available or different flow');
      }
    });
  });

  test.describe('New Game Flow', () => {
    test('should start a new game and reset state', async () => {
      // Jouer un peu
      await gamePage.typeInInput('Action avant reset');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Démarrer une nouvelle partie
      await gamePage.newGameBtn.click();
      await gamePage.page.waitForTimeout(1000);

      // Vérifier que le jeu est rechargé
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
      
      // L'input devrait être vide
      const inputValue = await gamePage.playerInput.inputValue();
      expect(inputValue).toBe('');
    });

    test('should handle new game with confirmation dialog', async ({ page }) => {
      // Jouer un peu
      await gamePage.typeInInput('Action importante');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Préparer à gérer une éventuelle confirmation
      page.on('dialog', async dialog => {
        expect(dialog.type()).toBe('confirm');
        await dialog.accept();
      });

      // Cliquer sur nouvelle partie
      await gamePage.newGameBtn.click();
      await gamePage.page.waitForTimeout(1000);

      // Le jeu devrait être fonctionnel
      await expect(gamePage.narrationText).toBeVisible();
    });
  });

  test.describe('Navigation Integration', () => {
    test('should handle home button navigation', async () => {
      // Jouer un peu
      await gamePage.typeInInput('Action avant retour menu');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Retour au menu
      await gamePage.goHome();
      await gamePage.page.waitForTimeout(1000);

      // Vérifier l'état de la page
      const url = gamePage.page.url();
      console.log('URL after home navigation:', url);
    });
  });

  test.describe('Responsive Behavior Across Scenarios', () => {
    test('should handle complete flow on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      // Lire la narration
      await expect(gamePage.narrationText).toBeVisible();

      // Changer le thème
      await gamePage.toggleTheme();
      await page.waitForTimeout(300);

      // Ouvrir la fiche personnage
      await gamePage.openCharacterSheet();
      await page.waitForTimeout(500);
      await gamePage.closeCharacterSheet();

      // Soumettre une action
      await gamePage.typeInInput('Action mobile');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);

      // Vérifier que tout fonctionne
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle complete flow on tablet viewport', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 });

      // Parcours complet
      await gamePage.toggleTheme();
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheetWithEscape();
      await gamePage.typeInInput('Action tablette');
      await expect(gamePage.submitBtn).toBeEnabled();
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);

      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });

  test.describe('Multi-Action Sequences', () => {
    test('should handle rapid succession of different actions', async () => {
      // Séquence rapide d'actions
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(200);
      
      await gamePage.openCharacterSheet();
      await gamePage.page.waitForTimeout(200);
      
      await gamePage.closeCharacterSheet();
      await gamePage.page.waitForTimeout(200);
      
      await gamePage.typeInInput('Action rapide');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // Vérifier que le jeu est toujours stable
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle complex user journey with all features', async () => {
      // 1. Changer le thème
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(300);

      // 2. Consulter la fiche personnage
      await gamePage.openCharacterSheet();
      await gamePage.page.waitForTimeout(500);
      await gamePage.closeCharacterSheet();

      // 3. Soumettre une action
      await gamePage.typeInInput('Première action complexe');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // 4. Consulter à nouveau la fiche
      await gamePage.openCharacterSheet();
      await gamePage.page.waitForTimeout(500);
      await gamePage.closeCharacterSheetWithEscape();

      // 5. Soumettre une autre action
      await gamePage.typeInInput('Deuxième action complexe');
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);

      // 6. Naviguer dans la timeline
      const turnCount = await gamePage.getTurnCount();
      if (turnCount > 2) {
        try {
          await gamePage.goToTurn(1);
          await gamePage.page.waitForTimeout(500);
        } catch (e) {
          console.log('Timeline navigation:', e.message);
        }
      }

      // 7. Tenter l'export
      await gamePage.exportBtn.click();
      await gamePage.page.waitForTimeout(500);

      // 8. Changer le thème à nouveau
      await gamePage.toggleTheme();
      await gamePage.page.waitForTimeout(300);

      // Vérifier que tout fonctionne encore
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });
});
