/**
 * Memory Manager
 * 
 * Implements hierarchical memory compression inspired by AI Dungeon's memory system.
 * Manages short-term (recent), mid-term (summarized), and long-term (critical) memories.
 * 
 * Key Features:
 * - Automatic summarization every 5 turns
 * - Importance-based pruning
 * - Pinned facts that never expire
 * - Dynamic memory context generation
 */

import type { 
  MemoryBank, 
  MemoryEntry, 
  Turn 
} from '../types/gameState';

// ============================================================================
// CONFIGURATION
// ============================================================================

const MEMORY_CONFIG = {
  SHORT_TERM_SIZE: 5,           // Keep last 5 turns in detail
  MID_TERM_CHUNK_SIZE: 5,       // Summarize every 5 turns
  MID_TERM_MAX_CHUNKS: 5,       // Keep max 5 mid-term summaries (25 turns)
  LONG_TERM_MAX_ENTRIES: 10,    // Keep max 10 critical events
  IMPORTANCE_THRESHOLD: 'high' as const,  // Only "high" goes to long-term
};

// ============================================================================
// MEMORY INITIALIZATION
// ============================================================================

/**
 * Create empty memory bank for new game
 */
export function createEmptyMemoryBank(): MemoryBank {
  return {
    short_term: [],
    mid_term: [],
    long_term: [],
    pinned_facts: [],
  };
}

/**
 * Initialize memory bank with pinned facts from story config
 */
export function initializeMemoryBank(pinnedFacts?: string[]): MemoryBank {
  return {
    short_term: [],
    mid_term: [],
    long_term: [],
    pinned_facts: pinnedFacts ?? [],
  };
}

// ============================================================================
// MEMORY UPDATE
// ============================================================================

/**
 * Update memory bank after a new turn
 * Manages compression, pruning, and importance escalation
 */
export function updateMemoryBank(
  currentMemory: MemoryBank,
  newTurn: Turn,
  _allTurns: Turn[]  // Reserved for future use (e.g., cross-turn analysis)
): MemoryBank {
  const turnIndex = newTurn.index;
  
  // Add new turn to short-term memory
  const newShortTermEntry: MemoryEntry = {
    id: `turn_${turnIndex}`,
    turn_range: { start: turnIndex, end: turnIndex },
    summary: createTurnSummary(newTurn),
    importance: assessTurnImportance(newTurn),
    created_at_turn: turnIndex,
  };

  let updatedShortTerm = [...currentMemory.short_term, newShortTermEntry];
  let updatedMidTerm = [...currentMemory.mid_term];
  let updatedLongTerm = [...currentMemory.long_term];

  // Compress short-term to mid-term when reaching chunk size
  if (updatedShortTerm.length >= MEMORY_CONFIG.SHORT_TERM_SIZE) {
    const toCompress = updatedShortTerm.slice(0, MEMORY_CONFIG.MID_TERM_CHUNK_SIZE);
    const compressed = compressToMidTerm(toCompress);
    
    updatedMidTerm = [...updatedMidTerm, compressed];
    updatedShortTerm = updatedShortTerm.slice(MEMORY_CONFIG.MID_TERM_CHUNK_SIZE);
    
    // Escalate high-importance entries to long-term
    const criticalEntries = toCompress.filter(
      entry => entry.importance === MEMORY_CONFIG.IMPORTANCE_THRESHOLD
    );
    updatedLongTerm = [...updatedLongTerm, ...criticalEntries];
  }

  // Prune mid-term to max size (keep most recent)
  if (updatedMidTerm.length > MEMORY_CONFIG.MID_TERM_MAX_CHUNKS) {
    updatedMidTerm = updatedMidTerm.slice(-MEMORY_CONFIG.MID_TERM_MAX_CHUNKS);
  }

  // Prune long-term to max size (keep highest importance)
  if (updatedLongTerm.length > MEMORY_CONFIG.LONG_TERM_MAX_ENTRIES) {
    updatedLongTerm = updatedLongTerm
      .sort((a, b) => {
        // Sort by importance, then by recency
        const importanceOrder = { high: 3, medium: 2, low: 1 };
        const diff = importanceOrder[b.importance] - importanceOrder[a.importance];
        return diff !== 0 ? diff : b.created_at_turn - a.created_at_turn;
      })
      .slice(0, MEMORY_CONFIG.LONG_TERM_MAX_ENTRIES);
  }

  return {
    short_term: updatedShortTerm,
    mid_term: updatedMidTerm,
    long_term: updatedLongTerm,
    pinned_facts: currentMemory.pinned_facts,
  };
}

// ============================================================================
// MEMORY COMPRESSION
// ============================================================================

/**
 * Compress multiple short-term entries into one mid-term summary
 */
function compressToMidTerm(entries: MemoryEntry[]): MemoryEntry {
  if (entries.length === 0) {
    throw new Error('Cannot compress empty entries');
  }

  const startTurn = entries[0].turn_range.start;
  const endTurn = entries[entries.length - 1].turn_range.end;
  
  // Combine summaries intelligently
  const combinedSummary = entries
    .map(e => e.summary)
    .join(' → ');

  // Aggregate importance (use highest)
  const maxImportance = entries.reduce((max, e) => {
    const order = { high: 3, medium: 2, low: 1 };
    return order[e.importance] > order[max] ? e.importance : max;
  }, entries[0].importance);

  return {
    id: `chunk_${startTurn}_${endTurn}`,
    turn_range: { start: startTurn, end: endTurn },
    summary: combinedSummary,
    importance: maxImportance,
    created_at_turn: endTurn,
  };
}

// ============================================================================
// TURN ANALYSIS
// ============================================================================

/**
 * Create concise summary from turn data
 */
function createTurnSummary(turn: Turn): string {
  const summary = turn.ai_output.turn_summary;
  const input = turn.player_input ? `Joueur: ${turn.player_input.substring(0, 50)}` : '';
  
  return `${summary}${input ? ` (${input})` : ''}`;
}

/**
 * Assess turn importance based on flags and content
 */
function assessTurnImportance(turn: Turn): 'low' | 'medium' | 'high' {
  const flags = turn.ai_output.flags;
  
  // High importance: climax, ending, major events
  if (flags.is_ending || flags.is_climax) {
    return 'high';
  }
  
  // Medium importance: new NPCs, location changes, significant narration
  const narrationLength = turn.ai_output.narration.length;
  if (narrationLength > 800) {
    return 'medium';
  }
  
  // Check for important keywords in narration
  const importantKeywords = [
    'mort', 'découvre', 'révèle', 'secret', 'trahison',
    'victoire', 'défaite', 'danger', 'crucial', 'décisif'
  ];
  const narrationLower = turn.ai_output.narration.toLowerCase();
  const hasImportantKeyword = importantKeywords.some(kw => narrationLower.includes(kw));
  
  if (hasImportantKeyword) {
    return 'medium';
  }
  
  return 'low';
}

// ============================================================================
// MEMORY CONTEXT GENERATION
// ============================================================================

/**
 * Generate memory context for LLM prompt
 * Returns array of strings to be included in context
 */
export function generateMemoryContext(memory: MemoryBank): string[] {
  const context: string[] = [];
  
  // Always include pinned facts first
  if (memory.pinned_facts.length > 0) {
    context.push('=== FAITS CRITIQUES (NE JAMAIS OUBLIER) ===');
    context.push(...memory.pinned_facts.map((fact, i) => `${i + 1}. ${fact}`));
    context.push('');
  }
  
  // Include long-term memories (critical events)
  if (memory.long_term.length > 0) {
    context.push('=== ÉVÉNEMENTS MAJEURS PASSÉS ===');
    memory.long_term.forEach(entry => {
      context.push(`[Tours ${entry.turn_range.start}-${entry.turn_range.end}] ${entry.summary}`);
    });
    context.push('');
  }
  
  // Include mid-term summaries (recent history)
  if (memory.mid_term.length > 0) {
    context.push('=== HISTORIQUE RÉCENT ===');
    memory.mid_term.forEach(entry => {
      context.push(`[Tours ${entry.turn_range.start}-${entry.turn_range.end}] ${entry.summary}`);
    });
    context.push('');
  }
  
  // Include short-term (last few turns in detail)
  if (memory.short_term.length > 0) {
    context.push('=== DERNIERS TOURS (DÉTAILLÉS) ===');
    memory.short_term.forEach(entry => {
      context.push(`[Tour ${entry.turn_range.start}] ${entry.summary}`);
    });
  }
  
  return context;
}

/**
 * Add a pinned fact to memory
 */
export function addPinnedFact(memory: MemoryBank, fact: string): MemoryBank {
  if (memory.pinned_facts.includes(fact)) {
    return memory;
  }
  
  return {
    ...memory,
    pinned_facts: [...memory.pinned_facts, fact],
  };
}

/**
 * Remove a pinned fact from memory
 */
export function removePinnedFact(memory: MemoryBank, fact: string): MemoryBank {
  return {
    ...memory,
    pinned_facts: memory.pinned_facts.filter(f => f !== fact),
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export const MemoryManager = {
  createEmpty: createEmptyMemoryBank,
  initialize: initializeMemoryBank,
  update: updateMemoryBank,
  generateContext: generateMemoryContext,
  addPinnedFact,
  removePinnedFact,
};
