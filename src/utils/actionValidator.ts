/**
 * Action Validator
 * 
 * Pre-validates player actions against game state to prevent impossible actions.
 * Inspired by Story2Game's approach to maintaining world coherence.
 * 
 * Prevents:
 * - Using items not in inventory
 * - Interacting with NPCs not present
 * - Moving to locations that don't exist
 * - Actions that violate physical constraints
 */

import type { GameState } from '../types/gameState';

// ============================================================================
// VALIDATION RESULT
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  suggestion?: string;
}

// ============================================================================
// ACTION PATTERNS
// ============================================================================

// Articles et mots vides français qui ne sont pas des noms
const EMPTY_WORDS = /^(un|une|des|le|la|les|l'|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|votre|leur|celui|celle|ceux|celles|ce|cette|cet|ces|et|ou|mais|donc|car|où|qui|que|qu'|quoi|dont|lequel|auquel|duquel)$/i;

const ACTION_PATTERNS = {
  // Item usage: "utiliser X", "prendre X", "montrer X", etc.
  // More defensive: capture the word after articles
  ITEM_USE: /\b(utilis|prend|prendr|montr|donn|pos|rang|cherch|inspect|examin)\w*\s+(?:le|la|l'|les|mon|ma|mes|un|une|des)?\s*(\w+)/i,
  
  // NPC interaction: "parler à X", "demander à X", "attaquer X", etc.
  // More defensive: capture what comes after articles and ignore common verbs
  NPC_INTERACT: /\b(parl|demand|interrog|attaqu|frappe|aid|suiv|rejoin|contact|appel)\w*\s+(?:à|avec|le|la|les?)?\s+(\w+)/i,
  
  // Movement: "aller à X", "se rendre à X", "partir vers X", etc.
  MOVEMENT: /\b(all|retourn|part|rend|dirig|courn?)\w*\s+(?:à|vers|au|en|dans|chez)?\s*(?:le|la|l')?\s*(\w+)/i,
  
  // Physical impossibility: "voler", "téléporter", "devenir invisible", etc.
  IMPOSSIBLE: /\b(vol(?:er|e)|téléport|invisible|invincible|omniscient|traverse\s+le\s+mur)/i,
};

// ============================================================================
// VALIDATORS
// ============================================================================

/**
 * Validate if player can use/reference an item
 */
function validateItemUsage(action: string, state: GameState): ValidationResult {
  const match = ACTION_PATTERNS.ITEM_USE.exec(action);
  if (!match) {
    return { valid: true }; // No item reference detected
  }
  
  const itemName = match[2].toLowerCase();
  const inventory = state.player.inventory;
  
  // Check if item exists in inventory
  const hasItem = inventory.some(item => 
    item.label.toLowerCase().includes(itemName) || 
    item.id.toLowerCase().includes(itemName)
  );
  
  if (!hasItem) {
    return {
      valid: false,
      reason: `L'objet "${itemName}" n'est pas dans votre inventaire.`,
      suggestion: `Objets disponibles : ${inventory.map(i => i.label).join(', ') || 'aucun'}`,
    };
  }
  
  return { valid: true };
}

/**
 * Validate if player can interact with an NPC
 */
function validateNPCInteraction(action: string, state: GameState): ValidationResult {
  const match = ACTION_PATTERNS.NPC_INTERACT.exec(action);
  if (!match) {
    return { valid: true }; // No NPC interaction detected
  }
  
  let npcName = match[2].toLowerCase();
  
  // Skip validation if it's just an article or empty word (e.g., "une" in "appelle une source")
  if (EMPTY_WORDS.test(npcName)) {
    return { valid: true }; // Not an actual NPC reference
  }
  
  const npcs = Object.values(state.npcs);
  
  // Find NPC by name
  const targetNPC = npcs.find(npc => 
    npc.name.toLowerCase().includes(npcName)
  );
  
  if (!targetNPC) {
    return {
      valid: false,
      reason: `Le personnage "${npcName}" n'existe pas dans ce contexte.`,
      suggestion: `Personnages présents : ${npcs
        .filter(n => n.present_location_id === state.world.current_location_id && n.alive)
        .map(n => n.name)
        .join(', ') || 'aucun'}`,
    };
  }
  
  // Check if NPC is alive
  if (!targetNPC.alive) {
    return {
      valid: false,
      reason: `${targetNPC.name} n'est plus en vie.`,
      suggestion: `Impossible d'interagir avec un personnage mort.`,
    };
  }
  
  // Check if NPC is present at current location
  if (targetNPC.present_location_id !== state.world.current_location_id) {
    const npcLocation = targetNPC.present_location_id 
      ? state.world.locations[targetNPC.present_location_id]?.label 
      : 'lieu inconnu';
    
    return {
      valid: false,
      reason: `${targetNPC.name} n'est pas ici (actuellement à : ${npcLocation}).`,
      suggestion: `Vous devez vous trouver au même endroit pour interagir.`,
    };
  }
  
  return { valid: true };
}

/**
 * Validate movement to a location
 */
function validateMovement(action: string, state: GameState): ValidationResult {
  const match = ACTION_PATTERNS.MOVEMENT.exec(action);
  if (!match) {
    return { valid: true }; // No movement detected
  }
  
  const locationName = match[2].toLowerCase();
  const locations = state.world.locations;
  
  // Find location by label or ID
  const targetLocation = Object.entries(locations).find(([id, loc]) => 
    loc.label.toLowerCase().includes(locationName) || 
    id.toLowerCase().includes(locationName)
  );
  
  if (!targetLocation) {
    const knownLocations = Object.values(locations)
      .filter(loc => loc.visited)
      .map(loc => loc.label)
      .join(', ');
    
    return {
      valid: false,
      reason: `Le lieu "${locationName}" n'est pas accessible ou inconnu.`,
      suggestion: `Lieux connus : ${knownLocations || 'aucun'}`,
    };
  }
  
  return { valid: true };
}

/**
 * Validate that action doesn't contain physically impossible elements
 */
function validatePhysicalConstraints(action: string): ValidationResult {
  const match = ACTION_PATTERNS.IMPOSSIBLE.exec(action);
  if (!match) {
    return { valid: true };
  }
  
  return {
    valid: false,
    reason: `Action impossible : "${match[0]}" viole les lois physiques du monde.`,
    suggestion: `Restez dans les limites des capacités humaines normales.`,
  };
}

// ============================================================================
// MAIN VALIDATION
// ============================================================================

/**
 * Validate player action against current game state
 * Returns validation result with reason and suggestion if invalid
 */
export function validatePlayerAction(
  action: string, 
  state: GameState
): ValidationResult {
  if (!action || action.trim().length === 0) {
    return {
      valid: false,
      reason: 'Action vide',
      suggestion: 'Veuillez entrer une action.',
    };
  }
  
  // Run all validators
  const validators = [
    validatePhysicalConstraints(action),
    validateItemUsage(action, state),
    validateNPCInteraction(action, state),
    validateMovement(action, state),
  ];
  
  // Return first invalid result
  const invalidResult = validators.find(result => !result.valid);
  if (invalidResult) {
    return invalidResult;
  }
  
  return { valid: true };
}

/**
 * Check if action is out-of-game (meta requests)
 */
export function isOutOfGameAction(action: string): boolean {
  const metaKeywords = [
    'sauvegarde', 'save', 'load', 'quitte', 'exit', 'restart',
    'aide', 'help', 'status', 'inventaire', 'stats',
    'skip', 'passe', 'next', 'précédent', 'previous',
  ];
  
  const actionLower = action.toLowerCase().trim();
  return metaKeywords.some(kw => actionLower === kw || actionLower.startsWith(kw + ' '));
}

/**
 * Suggest correction for invalid action
 */
export function suggestActionCorrection(
  invalidAction: string,
  validationResult: ValidationResult
): string {
  if (validationResult.valid) {
    return invalidAction; // Already valid
  }
  
  let corrected = invalidAction;
  
  // Simple heuristics for common mistakes
  if (validationResult.reason?.includes('inventaire')) {
    corrected = `Je vérifie mon inventaire avant de ${invalidAction}`;
  } else if (validationResult.reason?.includes('pas ici')) {
    corrected = `Je cherche d'abord où se trouve la personne avant de ${invalidAction}`;
  }
  
  return corrected;
}

// ============================================================================
// EXPORTS
// ============================================================================

export const ActionValidator = {
  validate: validatePlayerAction,
  isOutOfGame: isOutOfGameAction,
  suggestCorrection: suggestActionCorrection,
};
