/**
 * Character Sheet Builder
 * 
 * Construit le ViewModel CharacterSheetVM à partir de GameState + StoryConfig.
 * Garantit une structure stable (mêmes sections) et un contenu 100% in-universe.
 */

import type { GameState } from '../types/gameState';
import type { StoryConfig } from '../types/storyConfig';
import type {
  CharacterSheetVM,
  SheetSection,
  SheetLine,
  SheetSectionKey,
} from '../types/characterSheet';
import { SHEET_SECTION_DEFAULTS } from '../types/characterSheet';

/**
 * Filtre anti-HRP : détecte et supprime les marqueurs hors-jeu
 */
function sanitizeInUniverse(text: string): string {
  const hrpMarkers = [
    /en tant que joueur/gi,
    /tu dois (faire|choisir|décider)/gi,
    /objectif du jeu/gi,
    /\bHRP\b/gi,
    /choisis (de|une)/gi,
  ];
  
  let sanitized = text;
  hrpMarkers.forEach(marker => {
    sanitized = sanitized.replace(marker, '');
  });
  
  return sanitized.trim();
}

/**
 * Construit la section Identité
 */
function buildIdentitySection(
  gameState: GameState,
  turnIndex: number,
  config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];
  const briefing = config?.player_briefing;

  // Nom & rôle (toujours présents)
  lines.push({
    label: 'Nom',
    value: gameState.player.name,
    tone: 'neutral',
  });

  lines.push({
    label: 'Fonction',
    value: gameState.player.role,
    tone: 'neutral',
  });

  // Couverture (si définie)
  if (briefing?.cover) {
    lines.push({
      label: 'Couverture',
      value: sanitizeInUniverse(briefing.cover),
      tone: 'neutral',
    });
  }

  return {
    key: 'identite',
    ...SHEET_SECTION_DEFAULTS.identite,
    lines,
    updatedAtTurn: turnIndex === 0 ? 0 : undefined,
  };
}

/**
 * Construit la section Profil & Réputation
 */
function buildProfilSection(
  gameState: GameState,
  turnIndex: number,
  config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];
  const briefing = config?.player_briefing;

  // Traits
  if (gameState.player.traits.length > 0) {
    lines.push({
      label: 'Capacités',
      value: gameState.player.traits.join(', '),
      tone: 'neutral',
    });
  }

  // Réputation (comment les autres te perçoivent)
  if (briefing?.reputation) {
    Object.entries(briefing.reputation).forEach(([group, perception]) => {
      if (perception) {
        lines.push({
          label: `Perçu par ${group}`,
          value: sanitizeInUniverse(perception),
          tone: 'muted',
        });
      }
    });
  }

  // Style de réputation (depuis gameState)
  if (gameState.player.reputation_profile?.style) {
    lines.push({
      label: 'Réputation générale',
      value: gameState.player.reputation_profile.style,
      tone: 'neutral',
    });
  }

  return {
    key: 'profil',
    ...SHEET_SECTION_DEFAULTS.profil,
    lines,
    updatedAtTurn: turnIndex === 0 ? 0 : undefined,
  };
}

/**
 * Construit la section Motivations & Tensions
 * (Remplace "imperative" et "stakes" par des formulations in-universe)
 */
function buildMotivationsSection(
  _gameState: GameState,
  turnIndex: number,
  config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];
  const briefing = config?.player_briefing;

  // Au tour 0, afficher uniquement les axes principaux (pas les détails)
  if (turnIndex === 0) {
    if (briefing?.motivation_axes && briefing.motivation_axes.length > 0) {
      // Prendre seulement le premier axe au tour 0
      lines.push({
        value: `• ${sanitizeInUniverse(briefing.motivation_axes[0])}`,
        tone: 'neutral',
      });
    }
    
    // Une seule ligne rouge au tour 0
    if (briefing?.red_lines && briefing.red_lines.length > 0) {
      lines.push({
        icon: '⚠️',
        value: sanitizeInUniverse(briefing.red_lines[0]),
        tone: 'warning',
      });
    }
    
    return {
      key: 'motivations',
      ...SHEET_SECTION_DEFAULTS.motivations,
      lines,
      updatedAtTurn: 0,
    };
  }

  // À partir du tour 1, afficher tous les axes
  if (briefing?.motivation_axes && briefing.motivation_axes.length > 0) {
    briefing.motivation_axes.forEach((axis) => {
      lines.push({
        value: `• ${sanitizeInUniverse(axis)}`,
        tone: 'neutral',
      });
    });
  }

  // Lignes rouges (remplace "imperative")
  if (briefing?.red_lines && briefing.red_lines.length > 0) {
    briefing.red_lines.forEach((line) => {
      lines.push({
        icon: '⚠️',
        value: sanitizeInUniverse(line),
        tone: 'warning',
      });
    });
  }

  // Tensions (remplace "stakes")
  if (briefing?.tensions && briefing.tensions.length > 0) {
    briefing.tensions.forEach((tension) => {
      lines.push({
        value: `⚡ ${sanitizeInUniverse(tension)}`,
        tone: 'neutral',
      });
    });
  }

  return {
    key: 'motivations',
    ...SHEET_SECTION_DEFAULTS.motivations,
    lines,
    updatedAtTurn: turnIndex === 0 ? 0 : undefined,
  };
}

/**
 * Construit la section Relations
 */
function buildRelationsSection(
  gameState: GameState,
  _turnIndex: number,
  config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];
  const briefing = config?.player_briefing;

  // Au tour 0, ne montrer que les relations les plus importantes (2-3 max)
  // Relations depuis briefing (initial)
  if (briefing?.npc_relations) {
    const entries = Object.entries(briefing.npc_relations);
    const limitedEntries = entries.slice(0, 3); // Max 3 relations au départ
    
    limitedEntries.forEach(([npcId, description]) => {
      const npc = gameState.npcs[npcId];
      const npcName = npc?.name || npcId;
      lines.push({
        label: npcName,
        value: sanitizeInUniverse(description),
        tone: 'neutral',
      });
    });
  }

  // Relations évoluées (depuis gameState) - seulement si pas dans briefing
  Object.entries(gameState.npcs).forEach(([id, npc]) => {
    if (npc.importance === 'main' && !briefing?.npc_relations?.[id]) {
      lines.push({
        label: npc.name,
        value: `${npc.role} — ${npc.relationship_to_player} (${npc.attitude})`,
        tone: 'neutral',
      });
    }
  });

  return {
    key: 'relations',
    ...SHEET_SECTION_DEFAULTS.relations,
    lines,
    updatedAtTurn: undefined, // Peut être mis à jour chaque tour
  };
}

/**
 * Construit la section Situation actuelle
 */
function buildSituationSection(
  gameState: GameState,
  turnIndex: number,
  config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];
  const currentLocation = gameState.world.locations[gameState.world.current_location_id];

  // Lieu
  lines.push({
    label: 'Lieu',
    value: currentLocation?.label || 'Inconnu',
    tone: 'neutral',
  });

  // Pinned Facts (critical information that must never be forgotten)
  // Safely handle cases where gameState.memory might not exist (e.g., old saves v0.4)
  // Ultra-defensive: ensure both sources are arrays
  const configPinnedFacts = config && config.pinned_facts ? config.pinned_facts : [];
  const memoryPinnedFacts = gameState && gameState.memory && gameState.memory.pinned_facts ? gameState.memory.pinned_facts : [];
  const allPinnedFacts = [...configPinnedFacts, ...memoryPinnedFacts];
  
  if (allPinnedFacts.length > 0) {
    lines.push({
      label: '⚠️ Faits Critiques',
      value: '',
      tone: 'warning',
    });
    
    allPinnedFacts.forEach(fact => {
      lines.push({
        value: `• ${sanitizeInUniverse(fact)}`,
        tone: 'warning',
      });
    });
  }

  // Contexte (depuis briefing.situation_context si présent)
  const briefing = config?.player_briefing;
  if (briefing?.situation_context) {
    briefing.situation_context.forEach((context) => {
      lines.push({
        value: sanitizeInUniverse(context),
        tone: 'muted',
      });
    });
  }

  // Objectif actuel (story main_objective)
  if (gameState.story.main_objective) {
    lines.push({
      label: 'Direction principale',
      value: gameState.story.main_objective,
      tone: 'neutral',
    });
  }

  return {
    key: 'situation',
    ...SHEET_SECTION_DEFAULTS.situation,
    lines,
    updatedAtTurn: turnIndex,
  };
}

/**
 * Construit la section Pistes & Opportunités
 */
function buildPistesSection(
  gameState: GameState,
  turnIndex: number,
  _config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];

  // Au tour 0, ne pas afficher les pistes (à découvrir en jouant)
  if (turnIndex === 0) {
    return {
      key: 'pistes',
      ...SHEET_SECTION_DEFAULTS.pistes,
      lines: [],
      updatedAtTurn: 0,
    };
  }

  // Fils ouverts (open_threads) - à partir du tour 1
  if (gameState.story.open_threads.length > 0) {
    gameState.story.open_threads.forEach((thread) => {
      lines.push({
        icon: '🔍',
        value: thread,
        tone: 'neutral',
      });
    });
  }

  return {
    key: 'pistes',
    ...SHEET_SECTION_DEFAULTS.pistes,
    lines,
    updatedAtTurn: turnIndex,
  };
}

/**
 * Construit la section Inventaire
 */
function buildInventaireSection(
  gameState: GameState,
  _turnIndex: number,
  _config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];

  // Items possédés
  if (gameState.player.inventory.length > 0) {
    gameState.player.inventory.forEach((item) => {
      lines.push({
        label: item.label,
        value: item.tags.join(', '),
        tone: item.important ? 'success' : 'neutral',
        icon: item.important ? '⭐' : undefined,
      });
    });
  }

  return {
    key: 'inventaire',
    ...SHEET_SECTION_DEFAULTS.inventaire,
    lines,
    updatedAtTurn: undefined, // Mis à jour quand inventaire change
  };
}

/**
 * Construit la section État & Progression
 */
function buildEtatSection(
  gameState: GameState,
  turnIndex: number,
  _config?: StoryConfig | null
): SheetSection {
  const lines: SheetLine[] = [];

  // Tour actuel
  lines.push({
    label: 'Tour',
    value: `${turnIndex}`,
    tone: 'neutral',
  });

  // Preuves collectées
  const importantItems = gameState.player.inventory.filter(i => i.important).length;
  lines.push({
    label: 'Preuves collectées',
    value: `${importantItems}`,
    tone: importantItems > 0 ? 'success' : 'muted',
  });

  // Threads résolus
  lines.push({
    label: 'Pistes résolues',
    value: `${gameState.story.resolved_threads.length}`,
    tone: gameState.story.resolved_threads.length > 0 ? 'success' : 'muted',
  });

  // Stade de progression
  lines.push({
    label: 'Stade narratif',
    value: gameState.story.progress_stage,
    tone: 'neutral',
  });

  return {
    key: 'etat',
    ...SHEET_SECTION_DEFAULTS.etat,
    lines,
    updatedAtTurn: turnIndex,
  };
}

/**
 * Builder principal : construit le ViewModel complet
 */
export function buildCharacterSheetVM(
  gameState: GameState,
  config?: StoryConfig | null
): CharacterSheetVM {
  const turnIndex = gameState.core.turn_index;

  // Construction de toutes les sections (ordre stable)
  const sections: Record<SheetSectionKey, SheetSection> = {
    identite: buildIdentitySection(gameState, turnIndex, config),
    profil: buildProfilSection(gameState, turnIndex, config),
    motivations: buildMotivationsSection(gameState, turnIndex, config),
    relations: buildRelationsSection(gameState, turnIndex, config),
    situation: buildSituationSection(gameState, turnIndex, config),
    pistes: buildPistesSection(gameState, turnIndex, config),
    inventaire: buildInventaireSection(gameState, turnIndex, config),
    etat: buildEtatSection(gameState, turnIndex, config),
  };

  // Détection de mises à jour récentes
  const hasUpdates = Object.values(sections).some(
    (section) => section.updatedAtTurn === turnIndex && turnIndex > 0
  );

  return {
    title: gameState.player.name,
    subtitle: gameState.player.role,
    turnIndex,
    sections,
    hasUpdates,
    theme: config?.meta?.id?.includes('daily_planet') ? 'journalist' : 'detective',
  };
}
