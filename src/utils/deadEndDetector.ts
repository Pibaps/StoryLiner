/**
 * Dead-end detector utility
 * 
 * A "dead-end" is a narration that ends without a reaction, consequence, or event
 * that pushes the player to act. This typically happens when the narration only
 * describes the player's action without showing any world or NPC response.
 * 
 * This utility consolidates the detection logic for both client and worker.
 */

/**
 * Detects if a narration is a "dead-end" (ends with player action only, no reaction)
 * 
 * @param narration - The narration text to analyze
 * @param playerInput - The player's input text
 * @param npcNames - Optional array of NPC names to check for in the narration
 * @returns true if the narration is likely a dead-end, false otherwise
 */
export function isDeadEnd(
  narration: string,
  playerInput: string,
  npcNames?: string[]
): boolean {
  // Empty or nearly empty narration is not a dead-end
  if (!narration || narration.trim().length === 0) {
    return false;
  }

  // Normalize text for comparison
  const normalize = (s: string) => 
    s.toLowerCase().replace(/[\s\n\r]+/g, ' ').trim();

  const narrationNorm = normalize(narration);
  const playerNorm = normalize(playerInput);

  // Dead-end if narration ends exactly with the player's input
  if (playerNorm && narrationNorm.endsWith(playerNorm)) {
    return true;
  }

  // Extract last sentence for analysis
  const sentences = narration
    .split(/[\.\?\!]+/)
    .map(s => s.trim())
    .filter(Boolean);
  
  const lastSentence = sentences.length > 0 
    ? normalize(sentences[sentences.length - 1]) 
    : narrationNorm;

  // Reaction keywords that indicate NPC or world response
  const reactionKeywords = [
    'dit', 'répond', 'réplique', 'réagit', 'soupire', 'regarde', 
    'hausse', 'hoche', 'observe', 'semble', 'lui montre', 'lui tend',
    'arrive', 'apparaît', 'prend', 'déclare', 'offre', 'donne',
    'confesse', 'révèle', 'soupir', 'hume', 'sourit', 'grimace',
    'fronce', 'se tourne', 's\'approche', 's\'éloigne'
  ];

  // Not a dead-end if last sentence contains a reaction keyword
  for (const keyword of reactionKeywords) {
    if (lastSentence.includes(keyword)) {
      return false;
    }
  }

  // Not a dead-end if last sentence explicitly mentions an NPC
  if (npcNames && npcNames.length > 0) {
    for (const name of npcNames) {
      if (name && lastSentence.includes(name.toLowerCase())) {
        return false;
      }
    }
  }

  // Likely a dead-end if last sentence starts with player-focused pronouns
  // or is very short without reaction indicators
  if (
    lastSentence.startsWith('tu ') || 
    lastSentence.startsWith('vous ') || 
    lastSentence.startsWith('je ')
  ) {
    return true;
  }

  // Fallback: if last sentence is short (<30 chars) and no reaction keyword
  if (lastSentence.length < 30) {
    return true;
  }

  return false;
}
