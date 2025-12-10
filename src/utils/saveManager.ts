import type { SaveFile } from '../types/gameState';

const STORAGE_KEY = 'storygame_autosave';

/**
 * Save game to localStorage
 */
export function saveToLocalStorage(saveFile: SaveFile): void {
  try {
    const serialized = JSON.stringify(saveFile);
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (error) {
    console.error('Failed to save game:', error);
    throw new Error('Impossible de sauvegarder la partie');
  }
}

/**
 * Load game from localStorage
 */
export function loadFromLocalStorage(): SaveFile | null {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) return null;
    
    const saveFile = JSON.parse(serialized) as SaveFile;
    return saveFile;
  } catch (error) {
    console.error('Failed to load game:', error);
    return null;
  }
}

/**
 * Delete save from localStorage
 */
export function deleteSave(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Export save file as downloadable JSON
 */
export function exportSaveFile(saveFile: SaveFile): void {
  try {
    const serialized = JSON.stringify(saveFile, null, 2);
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `storyliner_save_${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Failed to export save:', error);
    throw new Error('Impossible d\'exporter la sauvegarde');
  }
}

/**
 * Import save file from JSON
 */
export function importSaveFile(file: File): Promise<SaveFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const saveFile = JSON.parse(content) as SaveFile;
        
        // Basic validation
        if (!saveFile.metadata || !saveFile.game_state_current || !saveFile.timeline) {
          throw new Error('Format de sauvegarde invalide');
        }
        
        resolve(saveFile);
      } catch (error) {
        reject(new Error('Impossible de lire le fichier de sauvegarde'));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Erreur de lecture du fichier'));
    };
    
    reader.readAsText(file);
  });
}

/**
 * Check if a save exists
 */
export function hasSavedGame(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== null;
}
