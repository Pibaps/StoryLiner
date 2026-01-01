import type { SaveFile } from '../types/gameState';
import { MemoryManager } from './memoryManager';

const STORAGE_KEY_LEGACY = 'storygame_autosave';
const STORAGE_PREFIX = 'storyliner_save_';
const STORAGE_CURRENT = 'storyliner_current_story';

/**
 * Migrate old save files to new format
 * Adds memory system for old saves that don't have it
 */
function migrateSaveFile(save: SaveFile): SaveFile {
  // Initialize memory if it doesn't exist (backward compatibility for v0.4 and earlier)
  if (!save.game_state_current.memory) {
    save.game_state_current.memory = MemoryManager.createEmpty();
  }

  // Also migrate all historical game states in timeline
  save.timeline.forEach(turn => {
    if (!turn.game_state_after.memory) {
      turn.game_state_after.memory = MemoryManager.createEmpty();
    }
  });

  return save;
}

function storyKey(storyId: string): string {
  return `${STORAGE_PREFIX}${storyId}`;
}

export function getCurrentStoryId(): string | null {
  return localStorage.getItem(STORAGE_CURRENT);
}

export function setCurrentStoryId(storyId: string | null): void {
  if (storyId) localStorage.setItem(STORAGE_CURRENT, storyId);
  else localStorage.removeItem(STORAGE_CURRENT);
}

/**
 * Save game to localStorage
 */
export function saveToLocalStorage(saveFile: SaveFile): void {
  try {
    const serialized = JSON.stringify(saveFile);
    const storyId = saveFile.game_state_current.core.theme;
    localStorage.setItem(storyKey(storyId), serialized);
    setCurrentStoryId(storyId);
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
    // Prefer multi-save current story
    const current = getCurrentStoryId();
    if (current) {
      const s = localStorage.getItem(storyKey(current));
      if (s) {
        const save = JSON.parse(s) as SaveFile;
        return migrateSaveFile(save);
      }
    }
    // Fallback to legacy single-save key
    const legacy = localStorage.getItem(STORAGE_KEY_LEGACY);
    if (legacy) {
      const save = JSON.parse(legacy) as SaveFile;
      // Migrate to multi-save storage
      const storyId = save.game_state_current.core.theme || 'default_story';
      localStorage.setItem(storyKey(storyId), legacy);
      setCurrentStoryId(storyId);
      localStorage.removeItem(STORAGE_KEY_LEGACY);
      return migrateSaveFile(save);
    }
    return null;
  } catch (error) {
    console.error('Failed to load game:', error);
    return null;
  }
}

/**
 * Delete save from localStorage
 */
export function deleteSave(): void {
  const current = getCurrentStoryId();
  if (current) {
    localStorage.removeItem(storyKey(current));
    setCurrentStoryId(null);
  }
}

export function deleteSaveForStory(storyId: string): void {
  localStorage.removeItem(storyKey(storyId));
  const current = getCurrentStoryId();
  if (current === storyId) setCurrentStoryId(null);
}

export function hasSavedGameForStory(storyId: string): boolean {
  return localStorage.getItem(storyKey(storyId)) !== null;
}

export function loadSaveForStory(storyId: string): SaveFile | null {
  const s = localStorage.getItem(storyKey(storyId));
  return s ? migrateSaveFile(JSON.parse(s) as SaveFile) : null;
}

export function listSavedStoryIds(): string[] {
  const ids: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i) || '';
    if (key.startsWith(STORAGE_PREFIX)) {
      ids.push(key.substring(STORAGE_PREFIX.length));
    }
  }
  return ids;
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

export function exportAllSaves(): void {
  const ids = listSavedStoryIds();
  const payload: Record<string, SaveFile> = {};
  ids.forEach((id) => {
    const s = loadSaveForStory(id);
    if (s) payload[id] = s;
  });
  const data = {
    current: getCurrentStoryId(),
    saves: payload,
    exported_at: new Date().toISOString(),
  };
  const serialized = JSON.stringify(data, null, 2);
  const blob = new Blob([serialized], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `storyliner_saves_${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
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

export function importAllSaves(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content) as { current?: string; saves?: Record<string, SaveFile> };
        if (!data || typeof data !== 'object' || !data.saves) throw new Error('Format invalide');
        const ids = Object.keys(data.saves);
        ids.forEach((id) => {
          const s = data.saves![id];
          localStorage.setItem(storyKey(id), JSON.stringify(s));
        });
        if (data.current && ids.includes(data.current)) {
          setCurrentStoryId(data.current);
        }
        resolve();
      } catch (err) {
        reject(new Error('Impossible d\'importer les sauvegardes'));
      }
    };
    reader.onerror = () => reject(new Error('Erreur de lecture du fichier'));
    reader.readAsText(file);
  });
}

/**
 * Check if a save exists
 */
export function hasSavedGame(): boolean {
  if (getCurrentStoryId() && loadFromLocalStorage()) return true;
  return listSavedStoryIds().length > 0;
}
