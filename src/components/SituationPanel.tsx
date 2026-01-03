import React, { useEffect, useRef, useMemo, useState } from 'react';
import type { GameState } from '../types/gameState';
import type { StoryConfig } from '../types/storyConfig';
import { buildCharacterSheetVM } from '../utils/characterSheetBuilder';
import { SHEET_SECTION_ORDER } from '../types/characterSheet';
import type { SheetSection } from '../types/characterSheet';
import './SituationPanel.css';

interface SituationPanelProps {
  gameState: GameState;
  storyConfig?: StoryConfig | null;
  onClose: () => void;
  buttonRef?: React.RefObject<HTMLButtonElement>;
}

export const SituationPanel: React.FC<SituationPanelProps> = ({ 
  gameState, 
  storyConfig, 
  onClose, 
  buttonRef,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);

  // Construire le ViewModel stable
  const sheetVM = useMemo(
    () => buildCharacterSheetVM(gameState, storyConfig),
    [gameState, storyConfig]
  );

  // Animation d'ouverture élégante
  useEffect(() => {
    const shouldAnimate = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    
    if (shouldAnimate) {
      requestAnimationFrame(() => {
        setIsAnimating(true);
      });
    } else {
      setIsAnimating(true);
    }
  }, []);

  // Mobile detection
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handler de fermeture avec animation + focus trap
  const handleClose = async () => {
    const shouldAnimate = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
    
    if (shouldAnimate) {
      setIsClosing(true);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
    
    onClose();
    
    // Focus trap: retour au bouton d'ouverture
    if (buttonRef?.current) {
      buttonRef.current.focus();
    }
  };

  // Rendu d'une ligne
  const renderLine = (line: SheetSection['lines'][0], idx: number) => {
    const toneClass = line.tone ? `line-${line.tone}` : '';
    
    return (
      <div key={idx} className={`sheet-line ${toneClass}`}>
        {line.icon && <span className="line-icon">{line.icon}</span>}
        {line.label && <strong className="line-label">{line.label}:</strong>}
        <span className="line-value">{line.value}</span>
      </div>
    );
  };

  // Rendu d'une section
  const renderSection = (sectionKey: typeof SHEET_SECTION_ORDER[number]) => {
    const section = sheetVM.sections[sectionKey];
    const hasContent = section.lines.length > 0;
    const isEmpty = !hasContent;

    return (
      <section key={sectionKey} className={`sheet-section section-${sectionKey} ${isEmpty ? 'section-empty' : ''}`}>
        <h3 className="section-title">
          {section.icon && <span className="section-icon">{section.icon}</span>}
          {section.title}
          {section.updatedAtTurn === sheetVM.turnIndex && sheetVM.turnIndex > 0 && (
            <span className="update-badge">Mis à jour</span>
          )}
        </h3>
        
        <div className="section-content">
          {hasContent ? (
            section.lines.map((line, idx) => renderLine(line, idx))
          ) : (
            <p className="section-empty-state">{section.emptyState}</p>
          )}
        </div>
      </section>
    );
  };

  return (
    <div 
      className={`situation-overlay ${isAnimating ? 'animate-in' : ''} ${isClosing ? 'animate-out' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      <div 
        ref={cardRef}
        className={`situation-card mac-window theme-${sheetVM.theme || 'default'} ${isAnimating ? 'animate-in' : ''} ${isClosing ? 'animate-out' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mac-titlebar">
          <div className="traffic-lights">
            <button 
              className="tl red" 
              onClick={handleClose} 
              aria-label="Fermer la fiche personnage"
            />
            <button className="tl yellow" aria-label="Réduire" />
            <button className="tl green" aria-label="Agrandir" />
          </div>
          <div className="mac-title">Fiche Personnage</div>
          <div className="spacer" />
        </div>

        <div className="mac-content">
          {/* Header stable */}
          <header className="situation-header">
            <div>
              <p className="situation-label">🎭 Fiche Personnage</p>
              <h2 id="sheet-title">
                {sheetVM.title}
                {sheetVM.subtitle && <span className="subtitle"> — {sheetVM.subtitle}</span>}
              </h2>
              {sheetVM.hasUpdates && (
                <p className="situation-updates">✨ Mises à jour ce tour</p>
              )}
            </div>
            <div className="situation-badge">Tour {sheetVM.turnIndex}</div>
          </header>

          {/* Mobile Tabs */}
          {isMobile && (
            <nav className="mobile-tabs">
              <button 
                className={`tab-button ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                Vue d'ensemble
              </button>
              <button 
                className={`tab-button ${activeTab === 'details' ? 'active' : ''}`}
                onClick={() => setActiveTab('details')}
              >
                Détails
              </button>
              <button 
                className={`tab-button ${activeTab === 'inventory' ? 'active' : ''}`}
                onClick={() => setActiveTab('inventory')}
              >
                Inventaire
              </button>
            </nav>
          )}

          {/* Sections dans l'ordre stable (registre) */}
          <div className="sheet-sections">
            {isMobile ? (
              // Mobile: Show only sections for active tab
              SHEET_SECTION_ORDER
                .filter(sectionKey => {
                  if (activeTab === 'overview') {
                    return ['briefing', 'stats', 'tracking'].includes(sectionKey);
                  } else if (activeTab === 'details') {
                    return ['relationships', 'powerups', 'achievements'].includes(sectionKey);
                  } else if (activeTab === 'inventory') {
                    return ['inventory', 'abilities'].includes(sectionKey);
                  }
                  return true;
                })
                .map(renderSection)
            ) : (
              // Desktop: Show all sections
              SHEET_SECTION_ORDER.map(renderSection)
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
