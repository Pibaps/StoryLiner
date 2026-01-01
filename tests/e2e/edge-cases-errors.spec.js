import { test, expect } from '@playwright/test';
import { GamePage } from './page-objects/GamePage.js';

/**
 * Tests de cas limites et gestion d'erreurs
 * Teste les scénarios extrêmes, les erreurs, et la robustesse de l'application
 */
test.describe('Edge Cases and Error Handling Tests', () => {
  let gamePage;

  test.beforeEach(async ({ page }) => {
    gamePage = new GamePage(page);
    await gamePage.goto();
    await gamePage.waitForLoad();
  });

  test.describe('Input Validation', () => {
    test('should handle empty input submission attempt', async () => {
      // Vider l'input
      await gamePage.playerInput.clear();
      
      // Le bouton devrait être désactivé
      await expect(gamePage.submitBtn).toBeDisabled();
    });

    test('should handle extremely long input text', async () => {
      const longText = 'A'.repeat(10000);
      await gamePage.typeInInput(longText);
      
      // Vérifier que l'input accepte le texte (peut être tronqué)
      const value = await gamePage.playerInput.inputValue();
      expect(value.length).toBeGreaterThan(0);
      
      // Le bouton devrait être activé
      await expect(gamePage.submitBtn).toBeEnabled();
    });

    test('should handle special characters and symbols', async () => {
      const specialChars = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/\\`~';
      await gamePage.typeInInput(specialChars);
      
      const value = await gamePage.playerInput.inputValue();
      expect(value.length).toBeGreaterThan(0);
      
      await expect(gamePage.submitBtn).toBeEnabled();
    });

    test('should handle unicode and emoji characters', async () => {
      const unicode = '你好 🎭 🔍 émojis café';
      await gamePage.typeInInput(unicode);
      
      const value = await gamePage.playerInput.inputValue();
      expect(value.length).toBeGreaterThan(0);
      
      await expect(gamePage.submitBtn).toBeEnabled();
    });

    test('should handle HTML injection attempts', async () => {
      const htmlInjection = '<script>alert("XSS")</script><b>Bold</b>';
      await gamePage.typeInInput(htmlInjection);
      
      await expect(gamePage.submitBtn).toBeEnabled();
      
      // Vérifier que le HTML n'est pas exécuté
      const alerts = [];
      gamePage.page.on('dialog', dialog => {
        alerts.push(dialog.type());
        dialog.dismiss();
      });
      
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(1000);
      
      // Aucune alerte ne devrait être déclenchée
      expect(alerts.length).toBe(0);
    });

    test('should handle SQL injection attempts', async () => {
      const sqlInjection = "'; DROP TABLE users; --";
      await gamePage.typeInInput(sqlInjection);
      
      await expect(gamePage.submitBtn).toBeEnabled();
      
      // Le jeu devrait toujours fonctionner après la soumission
      await gamePage.submitBtn.click();
      await gamePage.page.waitForTimeout(2000);
      
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle multiple rapid submissions', async () => {
      // Tenter de soumettre plusieurs fois rapidement
      await gamePage.typeInInput('Action rapide');
      
      // Cliquer plusieurs fois rapidement
      await gamePage.submitBtn.click();
      await gamePage.submitBtn.click();
      await gamePage.submitBtn.click();
      
      await gamePage.page.waitForTimeout(2000);
      
      // Le jeu devrait rester stable
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle whitespace-only input', async () => {
      const whitespace = '    \t\n\r    ';
      await gamePage.playerInput.fill(whitespace);
      
      // Vérifier le comportement (peut être désactivé ou accepté)
      const value = await gamePage.playerInput.inputValue();
      console.log('Whitespace input value:', JSON.stringify(value));
    });
  });

  test.describe('Network and API Error Handling', () => {
    test('should handle network offline state', async ({ page }) => {
      // Simuler le mode hors ligne
      await page.context().setOffline(true);
      
      // Tenter une action
      await gamePage.typeInInput('Action hors ligne');
      await gamePage.submitBtn.click();
      
      // Attendre un peu
      await page.waitForTimeout(3000);
      
      // Vérifier que l'application gère l'erreur gracieusement
      // (message d'erreur, état de chargement, etc.)
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
      
      // Remettre en ligne
      await page.context().setOffline(false);
    });

    test('should handle slow network conditions', async ({ page }) => {
      // Simuler une connexion lente
      await page.route('**/*', route => {
        setTimeout(() => route.continue(), 2000);
      });
      
      // Tenter une action
      await gamePage.typeInInput('Action lente');
      await gamePage.submitBtn.click();
      
      // Attendre que la requête se termine
      await page.waitForTimeout(5000);
      
      // L'application devrait gérer le délai
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle API 500 errors', async ({ page }) => {
      // Intercepter les requêtes API et renvoyer une erreur 500
      await page.route('**/api/**', route => {
        route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Internal Server Error' })
        });
      });
      
      // Tenter une action
      await gamePage.typeInInput('Action avec erreur 500');
      await gamePage.submitBtn.click();
      
      await page.waitForTimeout(2000);
      
      // Vérifier que l'erreur est gérée
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle API 404 errors', async ({ page }) => {
      // Intercepter les requêtes API et renvoyer une erreur 404
      await page.route('**/api/**', route => {
        route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Not Found' })
        });
      });
      
      // Tenter une action
      await gamePage.typeInInput('Action avec erreur 404');
      await gamePage.submitBtn.click();
      
      await page.waitForTimeout(2000);
      
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle API timeout', async ({ page }) => {
      // Intercepter et ne jamais répondre
      await page.route('**/api/**', route => {
        // Ne pas répondre pour simuler un timeout
      });
      
      // Tenter une action
      await gamePage.typeInInput('Action avec timeout');
      await gamePage.submitBtn.click();
      
      // Attendre un timeout raisonnable
      await page.waitForTimeout(10000);
      
      // L'application devrait avoir géré le timeout
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle malformed API responses', async ({ page }) => {
      // Intercepter et renvoyer du JSON invalide
      await page.route('**/api/**', route => {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: 'This is not valid JSON {'
        });
      });
      
      await gamePage.typeInInput('Action avec JSON invalide');
      await gamePage.submitBtn.click();
      
      await page.waitForTimeout(2000);
      
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });

  test.describe('Browser Compatibility and Edge Cases', () => {
    test('should handle page reload during gameplay', async ({ page }) => {
      // Jouer un peu
      await gamePage.typeInInput('Action avant reload');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      
      // Recharger la page
      await page.reload();
      await gamePage.waitForLoad();
      
      // Vérifier que le jeu s'est rechargé correctement
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle browser back button', async ({ page }) => {
      // Jouer un peu
      await gamePage.typeInInput('Action avant back');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      
      // Utiliser le bouton back du navigateur
      await page.goBack();
      await page.waitForTimeout(1000);
      
      // Vérifier l'état
      const url = page.url();
      console.log('URL after back:', url);
    });

    test('should handle browser forward button', async ({ page }) => {
      // Aller en arrière puis en avant
      await page.goBack();
      await page.waitForTimeout(500);
      await page.goForward();
      await page.waitForTimeout(1000);
      
      // Vérifier que le jeu fonctionne
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle window resize during gameplay', async ({ page }) => {
      // Redimensionner plusieurs fois
      const sizes = [
        { width: 1920, height: 1080 },
        { width: 768, height: 1024 },
        { width: 375, height: 667 },
        { width: 1366, height: 768 }
      ];
      
      for (const size of sizes) {
        await page.setViewportSize(size);
        await page.waitForTimeout(300);
        
        // Vérifier que les éléments sont toujours visibles
        await expect(gamePage.narrationText).toBeVisible();
        await expect(gamePage.playerInput).toBeVisible();
      }
    });

    test('should handle rapid viewport changes', async ({ page }) => {
      // Changer rapidement de taille
      for (let i = 0; i < 5; i++) {
        await page.setViewportSize({ width: 375 + i * 100, height: 667 + i * 50 });
        await page.waitForTimeout(100);
      }
      
      // Vérifier que l'interface est toujours fonctionnelle
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle focus loss and regain', async ({ page }) => {
      // Simuler la perte de focus
      await gamePage.playerInput.focus();
      await page.evaluate(() => document.activeElement?.blur());
      
      await page.waitForTimeout(200);
      
      // Regagner le focus
      await gamePage.playerInput.focus();
      
      // Vérifier que l'input fonctionne toujours
      await gamePage.typeInInput('Test après focus');
      await expect(gamePage.submitBtn).toBeEnabled();
    });
  });

  test.describe('Memory and Performance', () => {
    test('should handle many consecutive actions without memory leak', async () => {
      // Effectuer beaucoup d'actions
      for (let i = 0; i < 10; i++) {
        await gamePage.typeInInput(`Action numéro ${i}`);
        await gamePage.submitBtn.click();
        await gamePage.page.waitForTimeout(1500);
      }
      
      // Vérifier que le jeu fonctionne toujours
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
      
      // Vérifier que la timeline a bien tous les tours
      const turnCount = await gamePage.getTurnCount();
      expect(turnCount).toBeGreaterThan(5);
    });

    test('should handle opening and closing character sheet many times', async () => {
      // Ouvrir et fermer plusieurs fois
      for (let i = 0; i < 10; i++) {
        await gamePage.openCharacterSheet();
        await gamePage.page.waitForTimeout(200);
        await gamePage.closeCharacterSheet();
        await gamePage.page.waitForTimeout(200);
      }
      
      // Vérifier que tout fonctionne toujours
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle rapid theme toggling', async () => {
      // Toggler le thème plusieurs fois rapidement
      for (let i = 0; i < 20; i++) {
        await gamePage.toggleTheme();
        await gamePage.page.waitForTimeout(50);
      }
      
      // Vérifier que l'interface fonctionne toujours
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });

  test.describe('Data Integrity', () => {
    test('should maintain game state after error recovery', async ({ page }) => {
      // Soumettre une action valide
      await gamePage.typeInInput('Action valide 1');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      
      // Provoquer une erreur (mode hors ligne)
      await page.context().setOffline(true);
      await gamePage.typeInInput('Action en erreur');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      
      // Remettre en ligne
      await page.context().setOffline(false);
      
      // Soumettre une autre action valide
      await gamePage.typeInInput('Action valide 2');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      
      // Vérifier que le jeu fonctionne
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should preserve character sheet data across errors', async ({ page }) => {
      // Ouvrir la fiche
      await gamePage.openCharacterSheet();
      const initialData = await gamePage.getCharacterSheetData();
      await gamePage.closeCharacterSheet();
      
      // Provoquer une erreur
      await page.context().setOffline(true);
      await gamePage.typeInInput('Action erreur');
      await gamePage.submitBtn.click();
      await page.waitForTimeout(2000);
      await page.context().setOffline(false);
      
      // Vérifier la fiche
      await gamePage.openCharacterSheet();
      const dataAfterError = await gamePage.getCharacterSheetData();
      
      // Les données de base devraient être préservées
      expect(dataAfterError).toContain('FICHE PERSONNAGE');
    });
  });

  test.describe('Accessibility Edge Cases', () => {
    test('should handle keyboard-only navigation completely', async ({ page }) => {
      // Navigation complète au clavier
      
      // Tab jusqu'au premier élément
      await page.keyboard.press('Tab');
      await page.waitForTimeout(100);
      
      // Continuer la navigation
      for (let i = 0; i < 10; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(100);
      }
      
      // Arriver à l'input et taper
      await page.keyboard.type('Action au clavier');
      await page.waitForTimeout(200);
      
      // Appuyer sur Enter
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2000);
      
      // Vérifier que le jeu fonctionne
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle screen reader compatibility', async () => {
      // Vérifier que les éléments ont des attributs ARIA appropriés
      const hasAriaLabel = await gamePage.playerInput.getAttribute('aria-label');
      const hasPlaceholder = await gamePage.playerInput.getAttribute('placeholder');
      
      // Au moins un devrait être présent
      expect(hasAriaLabel || hasPlaceholder).toBeTruthy();
      
      // Vérifier que les boutons ont des textes ou labels
      const submitText = await gamePage.submitBtn.textContent();
      const submitAriaLabel = await gamePage.submitBtn.getAttribute('aria-label');
      
      expect(submitText || submitAriaLabel).toBeTruthy();
    });

    test('should handle high contrast mode', async ({ page }) => {
      // Activer le mode contraste élevé (simulation)
      await page.emulateMedia({ colorScheme: 'dark' });
      
      // Vérifier que tout est visible
      await expect(gamePage.narrationText).toBeVisible();
      await expect(gamePage.playerInput).toBeVisible();
      await expect(gamePage.submitBtn).toBeVisible();
      
      // Revenir au mode normal
      await page.emulateMedia({ colorScheme: 'light' });
      
      await expect(gamePage.narrationText).toBeVisible();
    });
  });

  test.describe('Concurrent Actions', () => {
    test('should handle opening modal while submitting action', async () => {
      // Commencer une soumission
      await gamePage.typeInInput('Action concurrente');
      const submitPromise = gamePage.submitBtn.click();
      
      // Ouvrir immédiatement le modal
      await gamePage.page.waitForTimeout(100);
      await gamePage.characterSheetBtn.click();
      
      // Attendre la soumission
      await submitPromise;
      await gamePage.page.waitForTimeout(2000);
      
      // Vérifier que tout fonctionne
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should handle theme toggle during action submission', async () => {
      await gamePage.typeInInput('Action avec toggle');
      const submitPromise = gamePage.submitBtn.click();
      
      // Toggler le thème immédiatement
      await gamePage.page.waitForTimeout(100);
      await gamePage.toggleTheme();
      
      await submitPromise;
      await gamePage.page.waitForTimeout(2000);
      
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });

  test.describe('Storage and State Management', () => {
    test('should handle localStorage quota exceeded', async ({ page }) => {
      // Tenter de remplir le localStorage
      await page.evaluate(() => {
        try {
          const largeData = 'x'.repeat(5 * 1024 * 1024); // 5MB
          for (let i = 0; i < 10; i++) {
            localStorage.setItem(`large_${i}`, largeData);
          }
        } catch (e) {
          console.log('Storage quota exceeded as expected');
        }
      });
      
      // Vérifier que le jeu fonctionne toujours
      await gamePage.typeInInput('Action après storage plein');
      await expect(gamePage.submitBtn).toBeEnabled();
    });

    test('should handle corrupted localStorage data', async ({ page }) => {
      // Corrompre les données de localStorage
      await page.evaluate(() => {
        localStorage.setItem('gameState', 'invalid json {{{');
        localStorage.setItem('characterSheet', '[]]]invalid');
      });
      
      // Recharger la page
      await page.reload();
      await gamePage.waitForLoad();
      
      // Le jeu devrait démarrer avec des valeurs par défaut
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });
});
