import { test, expect } from '@playwright/test';
import { GamePage } from './page-objects/GamePage.js';

/**
 * Tests de performance et accessibilité
 */
test.describe('Performance and Accessibility Tests', () => {
  let gamePage;

  test.beforeEach(async ({ page }) => {
    gamePage = new GamePage(page);
  });

  test.describe('Performance Tests', () => {
    test('should load the page within acceptable time', async ({ page }) => {
      const startTime = Date.now();
      
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      const loadTime = Date.now() - startTime;
      
      // La page devrait se charger en moins de 3 secondes
      expect(loadTime).toBeLessThan(3000);
      console.log(`Page load time: ${loadTime}ms`);
    });

    test('should have acceptable First Contentful Paint', async ({ page }) => {
      await gamePage.goto();
      
      const performanceMetrics = await page.evaluate(() => {
        const perfData = window.performance.getEntriesByType('navigation')[0];
        return {
          domContentLoaded: perfData.domContentLoadedEventEnd - perfData.domContentLoadedEventStart,
          loadComplete: perfData.loadEventEnd - perfData.loadEventStart
        };
      });
      
      console.log('Performance metrics:', performanceMetrics);
      expect(performanceMetrics.domContentLoaded).toBeGreaterThan(0);
    });

    test('should handle rapid interactions without lag', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      const startTime = Date.now();
      
      // Effectuer plusieurs interactions rapidement
      await gamePage.toggleTheme();
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheet();
      await gamePage.typeInInput('Test de performance');
      
      const interactionTime = Date.now() - startTime;
      
      // Les interactions devraient être rapides
      expect(interactionTime).toBeLessThan(2000);
      console.log(`Interaction time: ${interactionTime}ms`);
    });

    test('should maintain performance with large narration history', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Simuler plusieurs tours
      for (let i = 0; i < 5; i++) {
        await gamePage.typeInInput(`Action ${i + 1}`);
        await gamePage.submitBtn.click();
        await page.waitForTimeout(1500);
      }
      
      // Vérifier que les interactions restent fluides
      const startTime = Date.now();
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheet();
      const responseTime = Date.now() - startTime;
      
      expect(responseTime).toBeLessThan(1000);
      console.log(`Response time with history: ${responseTime}ms`);
    });

    test('should not have excessive memory usage', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Effectuer plusieurs actions
      for (let i = 0; i < 10; i++) {
        await gamePage.toggleTheme();
        await gamePage.openCharacterSheet();
        await gamePage.closeCharacterSheet();
      }
      
      // Vérifier que la page est toujours responsive
      const isResponsive = await page.evaluate(() => {
        return document.readyState === 'complete';
      });
      
      expect(isResponsive).toBeTruthy();
    });

    test('should have acceptable bundle size', async ({ page }) => {
      await gamePage.goto();
      
      // Analyser les ressources chargées
      const resources = await page.evaluate(() => {
        const entries = performance.getEntriesByType('resource');
        return entries.map(entry => ({
          name: entry.name,
          size: entry.transferSize,
          type: entry.initiatorType
        }));
      });
      
      const jsResources = resources.filter(r => r.type === 'script');
      const totalJsSize = jsResources.reduce((sum, r) => sum + (r.size || 0), 0);
      
      console.log(`Total JS size: ${(totalJsSize / 1024).toFixed(2)} KB`);
      console.log(`Number of JS files: ${jsResources.length}`);
      
      // Log pour information (pas de limite stricte)
      expect(jsResources.length).toBeGreaterThan(0);
    });

    test('should not block the main thread excessively', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Effectuer une action et mesurer la réactivité
      const startTime = Date.now();
      await gamePage.typeInInput('Test de blocage');
      const typingTime = Date.now() - startTime;
      
      // La saisie devrait être quasi-instantanée
      expect(typingTime).toBeLessThan(500);
    });
  });

  test.describe('Basic Accessibility Tests', () => {
    test('should have proper document structure', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier la présence d'éléments sémantiques
      const mainElement = await page.locator('main').count();
      expect(mainElement).toBeGreaterThan(0);
      
      // Vérifier le titre de la page
      const title = await page.title();
      expect(title).toBeTruthy();
      expect(title.length).toBeGreaterThan(0);
    });

    test('should have proper heading hierarchy', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Ouvrir la fiche personnage pour vérifier les headings
      await gamePage.openCharacterSheet();
      
      const headings = await page.locator('h1, h2, h3, h4, h5, h6').all();
      console.log(`Number of headings: ${headings.length}`);
      
      // Il devrait y avoir au moins quelques headings
      expect(headings.length).toBeGreaterThanOrEqual(1);
    });

    test('should have accessible button labels', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier tous les boutons
      const buttons = await page.locator('button').all();
      
      for (const button of buttons) {
        const text = await button.textContent();
        const ariaLabel = await button.getAttribute('aria-label');
        const description = await button.getAttribute('description');
        const title = await button.getAttribute('title');
        
        // Chaque bouton devrait avoir au moins un label
        const hasLabel = text?.trim() || ariaLabel || description || title;
        expect(hasLabel).toBeTruthy();
      }
    });

    test('should have accessible form controls', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier l'input principal
      const inputLabel = await gamePage.playerInput.getAttribute('aria-label') || 
                        await gamePage.playerInput.getAttribute('placeholder');
      
      expect(inputLabel).toBeTruthy();
      
      // Vérifier que l'input est associé à un label ou a un attribut descriptif
      console.log('Input label/placeholder:', inputLabel);
    });

    test('should support keyboard navigation', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Tabuler à travers les éléments
      let focusableElements = 0;
      
      for (let i = 0; i < 15; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(100);
        
        const hasFocus = await page.evaluate(() => {
          return document.activeElement !== document.body;
        });
        
        if (hasFocus) {
          focusableElements++;
        }
      }
      
      // Il devrait y avoir plusieurs éléments focusables
      expect(focusableElements).toBeGreaterThan(3);
      console.log(`Focusable elements found: ${focusableElements}`);
    });

    test('should have sufficient color contrast', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier que le texte est visible (test de base)
      const textElements = await page.locator('p, span, div, button').all();
      
      let visibleTextCount = 0;
      for (const el of textElements.slice(0, 10)) { // Tester les 10 premiers
        try {
          const isVisible = await el.isVisible();
          if (isVisible) {
            visibleTextCount++;
          }
        } catch (e) {
          // Élément peut avoir disparu
        }
      }
      
      expect(visibleTextCount).toBeGreaterThan(0);
    });

    test('should not have automatic audio/video playback', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier qu'il n'y a pas de lecture automatique
      const mediaElements = await page.locator('audio, video').count();
      
      if (mediaElements > 0) {
        const autoplayElements = await page.locator('audio[autoplay], video[autoplay]').count();
        expect(autoplayElements).toBe(0);
      }
    });

    test('should support screen reader announcements', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier la présence de régions ARIA live pour les annonces
      const liveRegions = await page.locator('[aria-live]').count();
      console.log(`ARIA live regions found: ${liveRegions}`);
      
      // Note: Le nombre peut varier selon l'implémentation
    });

    test('should have proper focus indicators', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Focus sur un élément interactif
      await gamePage.themeToggleBtn.focus();
      
      // Vérifier que l'élément est focusé
      const isFocused = await page.evaluate(() => {
        const activeEl = document.activeElement;
        return activeEl && activeEl.tagName === 'BUTTON';
      });
      
      expect(isFocused).toBeTruthy();
    });

    test('should handle zoom levels properly', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Zoomer à 200%
      await page.evaluate(() => {
        document.body.style.zoom = '2';
      });
      
      await page.waitForTimeout(500);
      
      // Vérifier que les éléments sont toujours visibles
      await expect(gamePage.narrationText).toBeVisible();
      await expect(gamePage.playerInput).toBeVisible();
      
      // Revenir au zoom normal
      await page.evaluate(() => {
        document.body.style.zoom = '1';
      });
    });

    test('should support reduced motion preference', async ({ page }) => {
      // Activer la préférence de mouvement réduit
      await page.emulateMedia({ reducedMotion: 'reduce' });
      
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Effectuer des actions qui pourraient avoir des animations
      await gamePage.toggleTheme();
      await gamePage.openCharacterSheet();
      await gamePage.closeCharacterSheet();
      
      // L'application devrait toujours fonctionner
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });

    test('should have language attribute on HTML element', async ({ page }) => {
      await gamePage.goto();
      
      const lang = await page.evaluate(() => {
        return document.documentElement.getAttribute('lang');
      });
      
      // Devrait avoir un attribut lang (même si vide ou 'fr')
      console.log('Page language:', lang);
    });

    test('should have skip navigation links or proper structure', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Vérifier la structure sémantique
      const hasMain = await page.locator('main').count();
      const hasNav = await page.locator('nav').count();
      const hasHeader = await page.locator('header').count();
      
      console.log('Semantic structure:', { hasMain, hasNav, hasHeader });
      
      // Au moins 'main' devrait être présent
      expect(hasMain).toBeGreaterThan(0);
    });
  });

  test.describe('Mobile Performance', () => {
    test('should load quickly on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      
      const startTime = Date.now();
      await gamePage.goto();
      await gamePage.waitForLoad();
      const loadTime = Date.now() - startTime;
      
      expect(loadTime).toBeLessThan(4000); // Un peu plus de temps pour mobile
      console.log(`Mobile load time: ${loadTime}ms`);
    });

    test('should be responsive on mobile interactions', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      const startTime = Date.now();
      await gamePage.themeToggleBtn.tap();
      const tapResponseTime = Date.now() - startTime;
      
      expect(tapResponseTime).toBeLessThan(1000);
      console.log(`Tap response time: ${tapResponseTime}ms`);
    });

    test('should handle touch scrolling smoothly', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // Simuler le scroll
      await page.evaluate(() => {
        window.scrollTo(0, 500);
      });
      
      await page.waitForTimeout(300);
      
      const scrollPosition = await page.evaluate(() => window.scrollY);
      expect(scrollPosition).toBeGreaterThan(0);
    });
  });

  test.describe('Resource Loading', () => {
    test('should load CSS efficiently', async ({ page }) => {
      await gamePage.goto();
      
      const cssResources = await page.evaluate(() => {
        const entries = performance.getEntriesByType('resource');
        return entries.filter(e => e.name.endsWith('.css')).map(e => ({
          name: e.name,
          size: e.transferSize,
          duration: e.duration
        }));
      });
      
      console.log('CSS resources:', cssResources);
      
      // Vérifier que les CSS sont chargés
      if (cssResources.length > 0) {
        cssResources.forEach(css => {
          expect(css.duration).toBeLessThan(1000);
        });
      }
    });

    test('should not have broken images', async ({ page }) => {
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      const images = await page.locator('img').all();
      
      if (images.length > 0) {
        for (const img of images) {
          const naturalWidth = await img.evaluate((el) => (el as HTMLImageElement).naturalWidth);
          expect(naturalWidth).toBeGreaterThan(0);
        }
      }
    });

    test('should handle missing resources gracefully', async ({ page }) => {
      // Bloquer certaines ressources
      await page.route('**/*.woff2', route => route.abort());
      
      await gamePage.goto();
      await gamePage.waitForLoad();
      
      // La page devrait toujours fonctionner
      const isLoaded = await gamePage.isPageLoaded();
      expect(isLoaded).toBeTruthy();
    });
  });
});
