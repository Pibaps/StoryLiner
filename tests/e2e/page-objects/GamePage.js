/**
 * Page Object Model pour la page principale du jeu StoryLiner
 * Représente tous les éléments et actions disponibles dans l'interface du jeu
 */
export class GamePage {
  constructor(page) {
    this.page = page;
    
    // Header buttons
    this.themeToggleBtn = page.locator('button[description*="Mode"]').or(page.locator('button:has-text("☀️"), button:has-text("🌙")'));
    this.newGameBtn = page.locator('button[description*="Nouvelle partie"]').or(page.locator('button:has-text("🔄")'));
    this.exportBtn = page.locator('button[description*="Exporter"]').or(page.locator('button:has-text("💾")'));
    this.characterSheetBtn = page.locator('button[description*="Fiche personnage"]').or(page.locator('button:has-text("📋")'));
    this.homeBtn = page.locator('button[description*="Retour menu"]').or(page.locator('button:has-text("🏠")'));
    
    // Main content
    this.narrationText = page.locator('main');
    this.systemText = page.locator('text=📖 SYSTÈME');
    this.playerInput = page.locator('textarea[placeholder*="faites"]').or(page.getByRole('textbox'));
    this.submitBtn = page.getByRole('button', { name: 'Envoyer' });
    
    // Action buttons
    this.hintBtn = page.getByRole('button', { name: /Indice/ });
    this.rewindBtn = page.getByRole('button', { name: /Retour/ });
    this.boostBtn = page.getByRole('button', { name: /Boost/ });
    
    // Timeline buttons
    this.timelineButtons = page.locator('button[description*="Voir le tour"]');
    
    // Character sheet modal
    this.characterSheetModal = page.locator('text=🎭 FICHE PERSONNAGE').locator('..');
    this.closeCharacterSheetBtn = page.getByRole('button', { name: 'Fermer la fiche personnage' });
    this.minimizeCharacterSheetBtn = page.getByRole('button', { name: 'Réduire' });
    this.maximizeCharacterSheetBtn = page.getByRole('button', { name: 'Agrandir' });
  }

  /**
   * Navigate to the game page
   */
  async goto() {
    await this.page.goto('http://localhost:5173/');
  }

  /**
   * Wait for the page to be loaded and start a game if needed
   */
  async waitForLoad() {
    await this.page.waitForLoadState('networkidle');
    
    // Check if we're on the story selection screen
    const startButton = this.page.getByRole('button', { name: 'Commencer' }).first();
    const isStoryMenu = await startButton.isVisible().catch(() => false);
    
    if (isStoryMenu) {
      // Click the first "Commencer" button to start a story
      await startButton.click();
      await this.page.waitForTimeout(1000);
    }
    
    await this.narrationText.waitFor({ state: 'visible', timeout: 10000 });
    
    // Check if there's a situation panel overlay that needs to be closed
    const situationOverlay = this.page.locator('.situation-overlay').first();
    const isOverlayVisible = await situationOverlay.isVisible().catch(() => false);
    
    if (isOverlayVisible) {
      // Press Escape to close the overlay
      await this.page.keyboard.press('Escape');
      await this.page.waitForTimeout(500);
    }
  }

  /**
   * Toggle theme (light/dark mode)
   */
  async toggleTheme() {
    // Use force: true to bypass modal overlays
    await this.themeToggleBtn.click({ force: true });
  }

  /**
   * Start a new game
   */
  async startNewGame() {
    await this.newGameBtn.click();
  }

  /**
   * Export the game state
   */
  async exportGame() {
    await this.exportBtn.click();
  }

  /**
   * Open character sheet
   */
  async openCharacterSheet() {
    // Use force: true to bypass modal overlays
    await this.characterSheetBtn.click({ force: true });
    await this.characterSheetModal.waitFor({ state: 'visible', timeout: 5000 });
  }

  /**
   * Close character sheet
   */
  async closeCharacterSheet() {
    // Use Escape key instead of click which has stability issues
    await this.page.keyboard.press('Escape');
    await this.page.waitForTimeout(300);
  }

  /**
   * Close character sheet with Escape key
   */
  async closeCharacterSheetWithEscape() {
    await this.page.keyboard.press('Escape');
  }

  /**
   * Go back to home/menu
   */
  async goHome() {
    await this.homeBtn.click();
  }

  /**
   * Submit a player action
   * @param {string} action - The action text to submit
   */
  async submitAction(action) {
    await this.playerInput.fill(action);
    await this.submitBtn.click();
  }

  /**
   * Type text into the input field without submitting
   * @param {string} text - The text to type
   */
  async typeInInput(text) {
    await this.playerInput.fill(text);
  }

  /**
   * Get the current narration text
   */
  async getNarrationText() {
    return await this.narrationText.textContent();
  }

  /**
   * Check if submit button is enabled
   */
  async isSubmitButtonEnabled() {
    return await this.submitBtn.isEnabled();
  }

  /**
   * Check if submit button is disabled
   */
  async isSubmitButtonDisabled() {
    return await this.submitBtn.isDisabled();
  }

  /**
   * Get hint
   */
  async getHint() {
    await this.hintBtn.click();
  }

  /**
   * Use rewind/go back action
   */
  async rewind() {
    await this.rewindBtn.click();
  }

  /**
   * Use boost action
   */
  async boost() {
    await this.boostBtn.click();
  }

  /**
   * Check if a specific element is visible
   * @param {string} text - Text to find
   */
  async hasText(text) {
    return await this.page.locator(`text=${text}`).isVisible();
  }

  /**
   * Get the number of timeline buttons (turns)
   */
  async getTurnCount() {
    return await this.timelineButtons.count();
  }

  /**
   * Click on a specific turn in the timeline
   * @param {number} turnNumber - The turn number to click
   */
  async goToTurn(turnNumber) {
    await this.page.getByRole('button', { name: `Voir le tour ${turnNumber}` }).click();
  }

  /**
   * Wait for narration to update
   */
  async waitForNarrationUpdate() {
    // Wait a bit for the narration to change
    await this.page.waitForTimeout(1000);
  }

  /**
   * Check if character sheet is visible
   */
  async isCharacterSheetVisible() {
    try {
      await this.characterSheetModal.waitFor({ state: 'visible', timeout: 2000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get character sheet data
   */
  async getCharacterSheetData() {
    if (!await this.isCharacterSheetVisible()) {
      await this.openCharacterSheet();
    }
    
    const text = await this.characterSheetModal.textContent();
    return text;
  }

  /**
   * Check if the page has loaded correctly
   */
  async isPageLoaded() {
    return await this.narrationText.isVisible() && 
           await this.playerInput.isVisible() &&
           await this.submitBtn.isVisible();
  }
}
