import React, { useEffect, useRef } from 'react';
import type { GameState } from '../types/gameState';
import type { StoryConfig } from '../types/storyConfig';
import { useGenieEffect } from '../hooks/useGenieEffect';
import './SituationPanel.css';

interface SituationPanelProps {
  gameState: GameState;
  storyConfig?: StoryConfig | null;
  onClose: () => void;
  buttonRef?: React.RefObject<HTMLButtonElement>;
  isInitialBriefing?: boolean;
}

export const SituationPanel: React.FC<SituationPanelProps> = ({ 
  gameState, 
  storyConfig, 
  onClose, 
  buttonRef,
  isInitialBriefing = false 
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const { genieOpen, genieClose } = useGenieEffect();
  const npcs = Object.entries(gameState.npcs)
    .filter(([_, npc]) => npc.importance === 'main' || npc.importance === 'side')
    .map(([id, npc]) => ({ id, ...npc }));

  const inventory = gameState.player.inventory || [];
  const currentLocation = gameState.world.locations[gameState.world.current_location_id];
  const briefing = storyConfig?.player_briefing;
  const isClarkKent = storyConfig?.meta?.id === 'daily_planet_sourire_de_proximite';

  // Genie effect à l'ouverture
  useEffect(() => {
    const shouldAnimate = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    
    if (buttonRef?.current && cardRef.current && shouldAnimate) {
      const windowEl = cardRef.current;
      const targetEl = buttonRef.current;
      
      // Animation d'ouverture
      genieOpen({
        windowEl,
        targetEl,
        opts: { duration: 500, maxWarp: 45, easing: "cubic-bezier(.2,.9,.2,1)" }
      });
    }
  }, [buttonRef, genieOpen]);

  // Handler de fermeture avec genie effect
  const handleClose = async () => {
    const shouldAnimate = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    
    if (buttonRef?.current && cardRef.current && shouldAnimate) {
      await genieClose({
        windowEl: cardRef.current,
        targetEl: buttonRef.current,
        opts: { duration: 500, maxWarp: 45, easing: "cubic-bezier(.2,.9,.2,1)" }
      });
    }
    onClose();
  };

  return (
    <div className="situation-overlay" onClick={handleClose}>
      <div 
        ref={cardRef}
        className={`situation-card mac-window ${isInitialBriefing ? 'initial-briefing' : ''}`} 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mac-titlebar">
          <div className="traffic-lights">
            <button className="tl red" onClick={handleClose} aria-label="Fermer" />
            <button className="tl yellow" onClick={handleClose} aria-label="Réduire" />
            <button className="tl green" aria-label="Agrandir" />
          </div>
          <div className="mac-title">Fiche Personnage</div>
          <div className="spacer" />
        </div>
        <div className="mac-content">
        
        {/* Header adaptatif */}
        <header className="situation-header">
          <div>
            <p className="situation-label">
              {isInitialBriefing ? '🎭 Fiche Personnage — Tour 0' : 'Fiche Personnage'}
            </p>
            <h2>{gameState.player.name} — {gameState.player.role}</h2>
            {isClarkKent && briefing?.imperative && (
              <p className="situation-imperative">⚠️ {briefing.imperative}</p>
            )}
          </div>
          <div className="situation-badge">Tour {gameState.core.turn_index}</div>
        </header>

        {/* Version enrichie Clark Kent (Tour 0) */}
        {isInitialBriefing && isClarkKent && briefing && (
          <>
            {/* Identité & Couverture */}
            <section className="briefing-section identity-section">
              <h3>🎯 Identité & couverture</h3>
              <div className="briefing-grid">
                <div className="briefing-item">
                  <strong>Nom:</strong> {briefing.identity}
                </div>
                {briefing.function && (
                  <div className="briefing-item">
                    <strong>Fonction:</strong> {briefing.function}
                  </div>
                )}
                {briefing.cover && (
                  <div className="briefing-item">
                    <strong>Couverture officielle:</strong> {briefing.cover}
                  </div>
                )}
              </div>
            </section>

            {/* Traits */}
            {briefing.traits && briefing.traits.length > 0 && (
              <section className="briefing-section">
                <h3>⚡ Traits (jouabilité)</h3>
                <ul className="briefing-list compact">
                  {briefing.traits.map((trait, idx) => (
                    <li key={idx}>{trait}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Réputation */}
            {briefing.reputation && (
              <section className="briefing-section">
                <h3>👤 Réputation (comment on te perçoit)</h3>
                <div className="briefing-grid">
                  {briefing.reputation.newsroom && (
                    <div className="briefing-item">
                      <strong>En rédaction:</strong> {briefing.reputation.newsroom}
                    </div>
                  )}
                  {briefing.reputation.authorities && (
                    <div className="briefing-item">
                      <strong>Forces de l'ordre:</strong> {briefing.reputation.authorities}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Mission */}
            <section className="briefing-section mission-section">
              <h3>🎯 Mission (Briefing)</h3>
              {briefing.objective && (
                <div className="briefing-item">
                  <strong>Objectif principal:</strong>
                  <p className="objective-text">{briefing.objective}</p>
                </div>
              )}
              {briefing.stakes && briefing.stakes.length > 0 && (
                <div className="briefing-item">
                  <strong>Enjeux immédiats:</strong>
                  <ul className="briefing-list">
                    {briefing.stakes.map((stake, idx) => (
                      <li key={idx}>{stake}</li>
                    ))}
                  </ul>
                </div>
              )}
              {briefing.knowledge && briefing.knowledge.length > 0 && (
                <div className="briefing-item">
                  <strong>Ce que tu sais déjà (faits exploitables):</strong>
                  <ul className="briefing-list">
                    {briefing.knowledge.map((know, idx) => (
                      <li key={idx}>{know}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            {/* Situation actuelle */}
            <section className="briefing-section situation-section">
              <h3>🧭 Situation actuelle (point de départ)</h3>
              <div className="briefing-grid">
                <div className="briefing-item">
                  <strong>Horodatage:</strong> Aujourd'hui, (16 h 21)
                </div>
                <div className="briefing-item">
                  <strong>Lieu:</strong> {currentLocation?.label || 'Inconnu'}
                </div>
                <div className="briefing-item">
                  <strong>Pression:</strong> Édition spéciale à boucler avant (17 h 30) (Perry)
                </div>
                <div className="briefing-item full-width">
                  <strong>Objectif actif (tour en cours):</strong> Transformer les rumeurs en piste vérifiable (un lieu + une preuve + une source)
                </div>
              </div>
            </section>

            {/* Inventaire initial */}
            {briefing.initial_inventory && briefing.initial_inventory.length > 0 && (
              <section className="briefing-section">
                <h3>🧰 Inventaire initial (autorisé)</h3>
                <div className="inventory-grid">
                  {briefing.initial_inventory.map((item) => (
                    <div key={item.id} className="inventory-item-card">
                      <strong>{item.label}</strong>
                      <span className="item-desc">{item.desc}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Relations clés */}
            {briefing.npc_relations && (
              <section className="briefing-section">
                <h3>🤝 Relations clés (PNJ)</h3>
                <div className="relations-list">
                  {Object.entries(briefing.npc_relations).map(([npcId, desc]) => {
                    const npc = npcs.find(n => n.id === npcId);
                    return (
                      <div key={npcId} className="relation-item">
                        <strong>{npc?.name || npcId}:</strong> {desc}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Fils narratifs */}
            {briefing.active_threads && briefing.active_threads.length > 0 && (
              <section className="briefing-section">
                <h3>🧩 Fils narratifs ouverts (pistes actives)</h3>
                <ul className="briefing-list">
                  {briefing.active_threads.map((thread, idx) => (
                    <li key={idx}>{thread}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Règles de conduite */}
            <section className="briefing-section rules-section">
              <h3>🎬 Règles de ton & conduite</h3>
              <ul className="briefing-list compact">
                <li>Dialogues: toujours en « … » avec attribution</li>
                <li>Sorties: fournir des infos actionnables (qui/quoi/où/quand/pourquoi + détail vérifiable)</li>
                <li>Cohérence: ne jamais inventer d'objet hors inventaire</li>
                <li>Rythme: 8–12 tours recommandés</li>
                <li>Fin de tour: terminer sur une réaction PNJ ou un événement concret</li>
              </ul>
            </section>

            {/* Ressources */}
            <section className="briefing-section resources-section">
              <h3>🔋 Ressources (power-ups)</h3>
              <div className="powerups-grid">
                <div className="powerup-card">
                  <span className="powerup-icon">💡</span>
                  <strong>Indice</strong>
                  <span className="powerup-count">{gameState.meta.powerups_available.hint}</span>
                </div>
                <div className="powerup-card">
                  <span className="powerup-icon">⏮️</span>
                  <strong>Retour</strong>
                  <span className="powerup-count">{gameState.meta.powerups_available.rewind}</span>
                </div>
                <div className="powerup-card">
                  <span className="powerup-icon">✨</span>
                  <strong>Boost</strong>
                  <span className="powerup-count">{gameState.meta.powerups_available.boost_scene}</span>
                </div>
              </div>
            </section>

            {/* Suivi */}
            <section className="briefing-section tracking-section">
              <h3>🧾 Suivi (mis à jour chaque tour)</h3>
              <div className="tracking-grid">
                <div className="tracking-item">
                  <strong>Tour:</strong> {gameState.core.turn_index}
                </div>
                <div className="tracking-item">
                  <strong>Lieu courant:</strong> {currentLocation?.label || 'Inconnu'}
                </div>
                <div className="tracking-item">
                  <strong>Preuves collectées:</strong> {inventory.filter(i => i.important).length}
                </div>
                <div className="tracking-item">
                  <strong>Threads résolus:</strong> {gameState.story.resolved_threads.length}
                </div>
              </div>
            </section>
          </>
        )}

        {/* Version standard (autres histoires ou tours > 0) */}
        {(!isInitialBriefing || !isClarkKent) && (
          <>
            {gameState.player.traits.length > 0 && (
              <div className="situation-traits">
                <strong>Traits:</strong> {gameState.player.traits.join(', ')}
              </div>
            )}

            <section>
              <h3>Situation actuelle</h3>
              <p className="situation-highlight">
                {currentLocation ? `Lieu: ${currentLocation.label}` : 'Lieu: inconnu'}
              </p>
              <p className="situation-highlight">Objectif: {gameState.story.main_objective}</p>
              {storyConfig?.situation_hints?.reminders?.length ? (
                <ul className="situation-list">
                  {storyConfig.situation_hints.reminders.map((hint, idx) => (
                    <li key={idx}>{hint}</li>
                  ))}
                </ul>
              ) : null}
            </section>

            <section>
              <h3>Relations clés</h3>
              {npcs.length === 0 ? (
                <p className="situation-muted">Aucun PNJ prioritaire pour l'instant.</p>
              ) : (
                <ul className="situation-list">
                  {npcs.map((npc) => (
                    <li key={npc.id}>
                      <strong>{npc.name}</strong> — {npc.role} ({npc.relationship_to_player}, {npc.attitude})
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3>Fils ouverts</h3>
              {gameState.story.open_threads.length === 0 ? (
                <p className="situation-muted">Aucun fil prioritaire.</p>
              ) : (
                <ul className="situation-list">
                  {gameState.story.open_threads.map((thread, idx) => (
                    <li key={idx}>{thread}</li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3>Inventaire</h3>
              {inventory.length === 0 ? (
                <p className="situation-muted">Inventaire vide.</p>
              ) : (
                <ul className="situation-list">
                  {inventory.map((item) => (
                    <li key={item.id}>
                      {item.label}{item.important ? ' •' : ''} <span className="situation-tags">{item.tags.join(', ')}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
        </div>
      </div>
    </div>
  );
};
