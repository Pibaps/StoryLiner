// Test pour vérifier que le fix NPC_ID fonctionne
// Exécutez ceci dans la console du navigateur

const testNPCValidation = async () => {
  // Importer la fonction de validation
  const { parseLLMResponse } = await import('/src/utils/llmValidation.ts');

  // Test 1: NPC update SANS npc_id (le problème original)
  const responseWithMissingNPCID = {
    narration: "Test narration",
    game_state_updates: {
      player: { inventory_add: [], inventory_remove_ids: [], traits_add: [], traits_remove: [], flags_set_true: [], flags_set_false: [], reputation_profile_updates: {} },
      world: { location_change_to: null, locations_visited_set_true: [], global_flags_set_true: [], global_flags_set_false: [] },
      npcs: {
        updates: [
          {
            // ❌ MANQUANT : npc_id
            attitude: "coopératif",
            relationship_to_player: "allié",
            alive: true,
            present_location_id: null,
            tags_add: [],
            tags_remove: []
          }
        ],
        new_npcs: []
      },
      story: { main_objective: null, progress_stage: null, open_threads_add: [], open_threads_resolve: [], ending: null },
      meta: { powerups_used_this_turn: [] }
    },
    updated_narrative_summary: "Test summary",
    flags: { is_game_over: false, is_climax: false, ending_type: null, out_of_game_violation: false }
  };

  try {
    const result = parseLLMResponse(responseWithMissingNPCID);
    console.log('✅ SUCCESS: NPC update sans npc_id a été accepté !');
    console.log('   npc_id généré automatiquement:', result.game_state_updates.npcs.updates[0].npc_id);
    return true;
  } catch (error) {
    console.error('❌ FAIL: Erreur de validation', error);
    return false;
  }
};

// Exécuter le test
console.log('🧪 Démarrage du test NPC validation...');
testNPCValidation().then(success => {
  if (success) {
    console.log('✅ Le fix fonctionne ! Les NPC updates sans npc_id sont maintenant acceptés.');
  } else {
    console.log('❌ Le fix ne fonctionne pas. Vérifiez llmValidation.ts');
  }
});
